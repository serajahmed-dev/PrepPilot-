import 'dotenv/config';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildSystemInstruction,
  DEFAULT_STUDIO_CONFIG,
  EVALUATION_JSON_SCHEMA_PREVIEW,
  QUESTION_JSON_SCHEMA_PREVIEW,
} from './src/utils/studioPrompt.ts';
import type {
  Difficulty,
  InterviewMode,
  InterviewerStrictness,
  RoleTrack,
  ThinkingDepth,
} from './src/types/interview.ts';
import {
  authenticateLocalUser,
  registerLocalUser,
  revokeLocalToken,
  verifyBearerHeader,
} from './src/server/localAuth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-3.5-pro',
  'gemini-3-flash',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];

function getGeminiClient(req?: express.Request): GoogleGenAI {
  const headerKey =
    req && typeof req.headers['x-gemini-api-key'] === 'string'
      ? req.headers['x-gemini-api-key'].trim()
      : '';
  const apiKey = headerKey || process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({ apiKey });
}

function resolveModelName(requested?: string): string {
  const candidate = (requested || '').trim();
  if (/^[a-zA-Z0-9._-]+$/.test(candidate) && candidate.startsWith('gemini-')) {
    return candidate;
  }
  return MODEL_NAME;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`REQUEST_TIMEOUT: ${label} timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function isModelUnavailableError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message || '').toLowerCase();
  const status = (err as { status?: number })?.status;
  return (
    status === 404 ||
    msg.includes('not found') ||
    msg.includes('not_found') ||
    msg.includes('no longer available') ||
    msg.includes('not supported') ||
    msg.includes('is not available') ||
    msg.includes('unknown model') ||
    msg.includes('invalid model')
  );
}

function isThinkingConfigError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message || '').toLowerCase();
  return (
    msg.includes('thinking') ||
    msg.includes('thinkinglevel') ||
    msg.includes('thinking_config') ||
    msg.includes('unknown name')
  );
}

function isAuthError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message || '');
  const status = (err as { status?: number })?.status;
  return (
    status === 401 ||
    status === 403 ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API key not valid')
  );
}

function extractSuggestedModel(err: unknown): string | null {
  const msg = String((err as { message?: string })?.message || '');
  const match = msg.match(/use\s+models\/(gemini-[a-zA-Z0-9._-]+)/i);
  return match ? match[1] : null;
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    model: string;
    contents: string;
    config?: Record<string, unknown>;
    timeoutMs?: number;
    label?: string;
  },
) {
  const queue = Array.from(new Set([params.model, ...FALLBACK_MODELS]));
  const tried = new Set<string>();
  const timeoutMs = params.timeoutMs ?? 30000;
  const label = params.label ?? 'Gemini API request';
  let lastError: unknown;

  while (queue.length > 0) {
    const model = queue.shift()!;
    if (tried.has(model)) continue;
    tried.add(model);

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents,
          ...(params.config ? { config: params.config } : {}),
        }),
        timeoutMs,
        label,
      );
      return { response, usedModel: model };
    } catch (err) {
      lastError = err;
      // Fail immediately on invalid API key — retrying other models won't help
      if (isAuthError(err)) {
        throw err;
      }
      // If thinkingConfig isn't supported on this model, retry same model without thinkingConfig
      if (params.config && 'thinkingConfig' in params.config && isThinkingConfigError(err)) {
        const cleanConfig = { ...params.config };
        delete cleanConfig.thinkingConfig;
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model,
              contents: params.contents,
              config: cleanConfig,
            }),
            timeoutMs,
            label,
          );
          return { response, usedModel: model };
        } catch (retryErr) {
          lastError = retryErr;
          if (isAuthError(retryErr) || !isModelUnavailableError(retryErr)) {
            throw retryErr;
          }
          const suggested = extractSuggestedModel(retryErr);
          if (suggested && !tried.has(suggested)) queue.unshift(suggested);
          continue;
        }
      }
      // Try suggested model (from Gemini error) or next fallback if this model is unavailable
      if (isModelUnavailableError(err)) {
        const suggested = extractSuggestedModel(err);
        if (suggested && !tried.has(suggested)) {
          queue.unshift(suggested);
        }
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function toThinkingLevel(depth?: ThinkingDepth): ThinkingLevel {
  switch (depth) {
    case 'LOW':
      return ThinkingLevel.LOW;
    case 'HIGH':
      return ThinkingLevel.HIGH;
    case 'MEDIUM':
    default:
      return ThinkingLevel.MEDIUM;
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 450 * attempt));
      }
    }
  }
  throw lastError;
}

function extractCleanMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string }; message?: string };
      if (parsed.error?.message) return parsed.error.message;
      if (parsed.message) return parsed.message;
    } catch {
      // Fall back to raw message
    }
  }
  return raw;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; message?: string };
  const rawMessage = errorObj?.message || 'Unexpected Gemini API error.';
  const cleanMessage = extractCleanMessage(rawMessage);
  const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;

  if (rawMessage.includes('REQUEST_TIMEOUT')) {
    return {
      status: 504,
      message:
        'Gemini took too long to respond. Please check your internet connection and verify your API key.',
    };
  }
  if (rawMessage.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message:
        'Gemini API key is not configured yet. Open AI Tutor Settings to enter your key or add GEMINI_API_KEY to your .env file.',
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('API key not valid')
  ) {
    return {
      status: 403,
      message:
        'Invalid Gemini API key. Double-check the key you copied from Google AI Studio and try again.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit reached. Please wait a moment and retry, or check your quota.',
    };
  }
  if (rawMessage.toLowerCase().includes('fetch failed') || rawMessage.toLowerCase().includes('enotfound')) {
    return {
      status: 502,
      message:
        'Could not reach Google Gemini servers. Check your internet connection, VPN, or firewall and retry.',
    };
  }
  return { status, message: cleanMessage };
}

function resolveStudioConfig(bodyConfig?: Partial<typeof DEFAULT_STUDIO_CONFIG>) {
  return {
    model: resolveModelName(bodyConfig?.model),
    interviewerName: bodyConfig?.interviewerName || DEFAULT_STUDIO_CONFIG.interviewerName,
    interviewerTitle: bodyConfig?.interviewerTitle || DEFAULT_STUDIO_CONFIG.interviewerTitle,
    strictness: (bodyConfig?.strictness || DEFAULT_STUDIO_CONFIG.strictness) as InterviewerStrictness,
    thinkingDepth: (bodyConfig?.thinkingDepth || DEFAULT_STUDIO_CONFIG.thinkingDepth) as ThinkingDepth,
    customAddendum: bodyConfig?.customAddendum || '',
  };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    model: MODEL_NAME,
    hasServerApiKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
  });
});

// --- Authentication Routes (Local scrypt + Signed Bearer Token) ---
app.post('/api/auth/register', (req, res) => {
  try {
    const { displayName, email, password } = req.body ?? {};
    const result = registerLocalUser({
      displayName: String(displayName ?? ''),
      email: String(email ?? ''),
      password: String(password ?? ''),
    });
    return res.status(201).json(result);
  } catch (err) {
    return res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    const result = authenticateLocalUser({
      email: String(email ?? ''),
      password: String(password ?? ''),
    });
    return res.json(result);
  } catch (err) {
    return res.status(401).json({ error: (err as Error).message });
  }
});

app.get('/api/auth/me', async (req, res) => {
  const principal = await verifyBearerHeader(req.headers.authorization);
  if (!principal) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  return res.json({ user: principal });
});

app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    revokeLocalToken(authHeader.slice(7).trim());
  }
  return res.json({ ok: true });
});

// Require authenticated Bearer token (Google Firebase ID token or Local session token) on all interview endpoints
app.use('/api/interview', async (req, res, next) => {
  const principal = await verifyBearerHeader(req.headers.authorization);
  if (!principal) {
    return res.status(401).json({ error: 'Please sign in to access live Gemini interview features.' });
  }
  next();
});

// Return active Google AI Studio configuration & structured JSON schemas
app.get('/api/studio/config', (_req, res) => {
  res.json({
    defaultConfig: DEFAULT_STUDIO_CONFIG,
    systemInstructionTemplate: buildSystemInstruction(DEFAULT_STUDIO_CONFIG),
    schemas: {
      questionGeneration: QUESTION_JSON_SCHEMA_PREVIEW,
      answerEvaluation: EVALUATION_JSON_SCHEMA_PREVIEW,
    },
  });
});

// Verify a user-supplied or server-configured Gemini API key
app.post('/api/interview/test-key', async (req, res) => {
  const startedAt = Date.now();
  try {
    const requestedModel = resolveModelName(req.body?.model);
    const ai = getGeminiClient(req);
    const { response, usedModel } = await generateWithFallback(ai, {
      model: requestedModel,
      contents: 'Reply with the single word: READY',
      timeoutMs: 12000,
      label: 'Gemini API key verification',
    });
    const text = (response.text ?? '').trim();
    return res.json({
      ok: true,
      model: usedModel,
      latencyMs: Date.now() - startedAt,
      reply: text || 'READY',
    });
  } catch (err) {
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ ok: false, error: formatted.message });
  }
});

// Generate a dynamic, role-specific technical interview question
app.post('/api/interview/generate-question', async (req, res) => {
  try {
    const role = (req.body?.role || 'Algorithms & Data Structures') as RoleTrack;
    const difficulty = (req.body?.difficulty || 'Medium') as Difficulty;
    const mode = (req.body?.mode || 'Live Coding') as InterviewMode;
    const topicFocus = typeof req.body?.topicFocus === 'string' ? req.body.topicFocus.trim() : '';
    const studioConfig = resolveStudioConfig(req.body?.studioConfig);

    const ai = getGeminiClient(req);
    const systemInstruction = buildSystemInstruction(studioConfig, role);

    const promptText = [
      `Generate a fresh, high-craft technical interview question for a Computer Science / IT student.`,
      `Role Track: ${role}`,
      `Difficulty: ${difficulty}`,
      `Interview Mode: ${mode}`,
      topicFocus ? `Optional Topic Focus: ${topicFocus}` : '',
      `Provide clear constraints, 1-2 concrete input/output examples, idiomatic starter code stubs in typescript, javascript, python, java, and cpp, 3 progressive Socratic hints (conceptual -> data structure/pattern -> step sketch without full code), optimal time/space complexity, 4 concise evaluation rubric items, and a natural 2-sentence interviewerIntro spoken by ${studioConfig.interviewerName}.`,
    ]
      .filter(Boolean)
      .join('\n');

    const { response } = await generateWithFallback(ai, {
      model: studioConfig.model,
      contents: promptText,
      timeoutMs: 45000,
      label: 'Question generation',
      config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: toThinkingLevel(studioConfig.thinkingDepth),
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            required: [
              'title',
              'category',
              'estimatedMinutes',
              'prompt',
              'constraints',
              'examples',
              'starterCode',
              'optimalComplexity',
              'evaluationRubric',
              'socraticHints',
              'interviewerIntro',
            ],
            properties: {
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              estimatedMinutes: { type: Type.INTEGER },
              prompt: { type: Type.STRING },
              constraints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              examples: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ['input', 'output'],
                  properties: {
                    input: { type: Type.STRING },
                    output: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                },
              },
              starterCode: {
                type: Type.OBJECT,
                required: ['typescript', 'javascript', 'python', 'java', 'cpp'],
                properties: {
                  typescript: { type: Type.STRING },
                  javascript: { type: Type.STRING },
                  python: { type: Type.STRING },
                  java: { type: Type.STRING },
                  cpp: { type: Type.STRING },
                },
              },
              optimalComplexity: {
                type: Type.OBJECT,
                required: ['time', 'space'],
                properties: {
                  time: { type: Type.STRING },
                  space: { type: Type.STRING },
                },
              },
              evaluationRubric: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              socraticHints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              interviewerIntro: { type: Type.STRING },
            },
          },
        },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({ error: 'Gemini returned an empty question payload.' });
    }

    const parsed = JSON.parse(rawText);
    const question = {
      id: `ai-${Date.now()}`,
      role,
      difficulty,
      mode,
      isAiGenerated: true,
      ...parsed,
    };

    return res.json({ question });
  } catch (err) {
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// Evaluate candidate's code + technical explanation with structured JSON rubric output
app.post('/api/interview/evaluate', async (req, res) => {
  try {
    const { question, code, language, explanation, hintsUsed, durationMinutes } = req.body ?? {};
    const studioConfig = resolveStudioConfig(req.body?.studioConfig);

    if (!question || !question.title) {
      return res.status(400).json({ error: 'Question context is required for evaluation.' });
    }
    if ((!code || !String(code).trim()) && (!explanation || !String(explanation).trim())) {
      return res.status(400).json({ error: 'Please write code or an explanation before submitting.' });
    }

    const ai = getGeminiClient(req);
    const systemInstruction = buildSystemInstruction(studioConfig, question.role);

    const evaluationPrompt = `Evaluate the following technical interview submission rigorously and fairly.

Question Title: ${question.title}
Role Track: ${question.role}
Difficulty: ${question.difficulty}
Mode: ${question.mode}
Problem Statement: ${question.prompt}
Optimal Complexity Target: Time ${question.optimalComplexity?.time || 'N/A'}, Space ${question.optimalComplexity?.space || 'N/A'}
Rubric Criteria: ${(question.evaluationRubric || []).join(' | ')}

Candidate Programming Language: ${language || 'typescript'}
Hints Used: ${Number(hintsUsed || 0)}
Elapsed Time: ${Number(durationMinutes || 0)} minutes

Candidate Code Submission:
\`\`\`${language || 'typescript'}
${String(code || '')}
\`\`\`

Candidate Explanation & Complexity Notes:
${String(explanation || '(No additional written explanation provided.)')}

Return the structured JSON evaluation. Ensure rubricBreakdown scores are integers 0-100, overallScore aligns with the weighted rubric, avatarMood is "impressed" if overallScore >= 75 else "encouraging", and interviewerFeedback is 2-3 clear spoken sentences directly addressing the candidate.`;

    const { response } = await generateWithFallback(ai, {
      model: studioConfig.model,
      contents: evaluationPrompt,
      timeoutMs: 45000,
      label: 'Solution evaluation',
      config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: toThinkingLevel(studioConfig.thinkingDepth),
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            required: [
              'overallScore',
              'verdict',
              'avatarMood',
              'rubricBreakdown',
              'timeComplexityDetected',
              'spaceComplexityDetected',
              'strengths',
              'improvements',
              'optimalApproach',
              'followUpQuestion',
              'interviewerFeedback',
            ],
            properties: {
              overallScore: { type: Type.INTEGER },
              verdict: {
                type: Type.STRING,
                enum: ['Strong Hire', 'Hire', 'Borderline', 'Needs Improvement'],
              },
              avatarMood: {
                type: Type.STRING,
                enum: ['impressed', 'encouraging'],
              },
              rubricBreakdown: {
                type: Type.OBJECT,
                required: [
                  'correctness',
                  'timeSpaceComplexity',
                  'codeQuality',
                  'communication',
                  'edgeCases',
                ],
                properties: {
                  correctness: { type: Type.INTEGER },
                  timeSpaceComplexity: { type: Type.INTEGER },
                  codeQuality: { type: Type.INTEGER },
                  communication: { type: Type.INTEGER },
                  edgeCases: { type: Type.INTEGER },
                },
              },
              timeComplexityDetected: { type: Type.STRING },
              spaceComplexityDetected: { type: Type.STRING },
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              improvements: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              optimalApproach: { type: Type.STRING },
              followUpQuestion: { type: Type.STRING },
              interviewerFeedback: { type: Type.STRING },
            },
          },
        },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({ error: 'Gemini returned an empty evaluation response.' });
    }

    const evaluation = JSON.parse(rawText);
    return res.json({ evaluation });
  } catch (err) {
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// Contextual Socratic hint generator based on current code
app.post('/api/interview/hint', async (req, res) => {
  try {
    const { question, code, language, hintLevel } = req.body ?? {};
    const studioConfig = resolveStudioConfig(req.body?.studioConfig);

    if (!question?.title) {
      return res.status(400).json({ error: 'Question context is required for a hint.' });
    }

    const ai = getGeminiClient(req);
    const systemInstruction = buildSystemInstruction(studioConfig, question.role);

    const { response } = await generateWithFallback(ai, {
      model: studioConfig.model,
      timeoutMs: 30000,
      label: 'Hint generation',
      contents: `The candidate is working on "${question.title}" (${question.difficulty}, ${question.role}) in ${language || 'typescript'}.
Problem: ${question.prompt}
Current code draft:
\`\`\`
${String(code || '')}
\`\`\`
Provide a Level ${Number(hintLevel || 1)} of 3 Socratic hint tailored to what they currently have written. Do NOT write the full solution code. Keep it to 2-3 sharp, helpful sentences.`,
      config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            required: ['hint', 'focusArea'],
            properties: {
              hint: { type: Type.STRING },
              focusArea: { type: Type.STRING },
            },
          },
        },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText);
    return res.json(parsed);
  } catch (err) {
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// Interactive clarifying Q&A / follow-up discussion with the interviewer
app.post('/api/interview/chat', async (req, res) => {
  try {
    const { question, code, language, history, message } = req.body ?? {};
    const studioConfig = resolveStudioConfig(req.body?.studioConfig);

    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const ai = getGeminiClient(req);
    const systemInstruction = buildSystemInstruction(studioConfig, question?.role);

    const transcript = Array.isArray(history)
      ? history
          .slice(-6)
          .map((m: { sender: string; text: string }) => `${m.sender === 'candidate' ? 'Candidate' : studioConfig.interviewerName}: ${m.text}`)
          .join('\n')
      : '';

    const { response } = await generateWithFallback(ai, {
      model: studioConfig.model,
      timeoutMs: 30000,
      label: 'Tutor chat reply',
      contents: `Active Interview Question: ${question?.title || 'Technical Interview'}
Problem Summary: ${question?.prompt || ''}
Candidate Current Code (${language || 'typescript'}):
\`\`\`
${String(code || '').slice(0, 2000)}
\`\`\`

Recent Conversation:
${transcript}

Candidate says: "${String(message).trim()}"

Respond concisely (2-4 natural spoken sentences) as ${studioConfig.interviewerName}. Answer clarifying questions, probe trade-offs, or respond to follow-ups without spoiling the complete algorithm.`,
      config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            required: ['reply', 'mood'],
            properties: {
              reply: { type: Type.STRING },
              mood: { type: Type.STRING, enum: ['speaking', 'impressed', 'encouraging'] },
            },
          },
        },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText);
    return res.json(parsed);
  } catch (err) {
    const formatted = formatApiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  // Pick a free port starting from PORT (avoids EADDRINUSE crashes)
  const listenOnAvailablePort = (startPort: number, maxTries = 10): Promise<number> =>
    new Promise((resolve, reject) => {
      let attempt = 0;
      const tryListen = (port: number) => {
        const onError = (err: NodeJS.ErrnoException) => {
          httpServer.off('listening', onListening);
          if (err.code === 'EADDRINUSE' && attempt < maxTries) {
            attempt += 1;
            console.warn(`Port ${port} is already in use, trying ${port + 1}...`);
            tryListen(port + 1);
          } else {
            reject(err);
          }
        };
        const onListening = () => {
          httpServer.off('error', onError);
          resolve(port);
        };
        httpServer.once('error', onError);
        httpServer.once('listening', onListening);
        httpServer.listen(port, '0.0.0.0');
      };
      tryListen(startPort);
    });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        // Share Express's HTTP server so Vite never collides on port 24678
        ws: hmrEnabled ? { server: httpServer } : false,
        hmr: hmrEnabled,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const activePort = await listenOnAvailablePort(PORT);
  console.log(`PrepPilot AI server running on http://localhost:${activePort}`);
}

startServer();
