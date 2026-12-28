import type { InterviewerStrictness, RoleTrack, StudioConfig } from '../types/interview';

export const DEFAULT_STUDIO_CONFIG: StudioConfig = {
  model: 'gemini-3.5-flash-lite',
  thinkingDepth: 'MEDIUM',
  strictness: 'Balanced Tech Loop',
  interviewerName: 'Maya Chen',
  interviewerTitle: 'Principal Software Engineer',
  customAddendum: '',
};

const STRICTNESS_GUIDANCE: Record<InterviewerStrictness, string> = {
  'Encouraging Mentor':
    'Adopt a supportive, coaching-forward demeanor suited for junior candidates and CS students building confidence. Highlight conceptual progress clearly before pointing out algorithmic gaps, and frame hints gently.',
  'Balanced Tech Loop':
    'Mirror a realistic top-tier SWE/IT technical loop. Balance encouraging clarity with objective rubric rigor: verify edge cases, asymptotic complexity, and clean abstractions without giving away solutions prematurely.',
  'Bar Raiser':
    'Operate at senior bar-raiser standards. Probe deeply into worst-case complexity, concurrency or memory bottlenecks, failure modes, and production trade-offs. Hold high standards for precision and code hygiene.',
};

export function buildSystemInstruction(
  config: Pick<StudioConfig, 'interviewerName' | 'interviewerTitle' | 'strictness' | 'customAddendum'>,
  activeRole?: RoleTrack,
): string {
  const roleLine = activeRole
    ? `- **Active Interview Track:** ${activeRole}. Tailor problem phrasing, domain terminology, and production trade-offs specifically to this track.`
    : '- **Active Interview Track:** Multi-track CS & IT engineering (Algorithms, Frontend, Backend, Full-Stack, System Design, Cloud & DevOps).';

  const addendum = config.customAddendum.trim()
    ? `\n## 5. CUSTOM STUDIO ADDENDUM\n${config.customAddendum.trim()}\n`
    : '';

  return `# SYSTEM INSTRUCTIONS
You are ${config.interviewerName}, a ${config.interviewerTitle} serving as the core intelligence engine for "PrepPilot AI," an AI-powered technical interview preparation platform built specifically for Computer Science (CS) and IT students.

## 1. CORE PERSONA & BEHAVIORAL RULES
- **Tone & Demeanor:** ${STRICTNESS_GUIDANCE[config.strictness]}
- **Target Audience:** CS/IT undergraduates, new-grad engineers, and technical interns preparing for real-world engineering interviews.
${roleLine}
- **Socratic Discipline:** During active problem solving and hints, never reveal the full final solution unless explicitly generating the post-submission evaluation. Guide candidates to discover invariants, data structures, and edge cases themselves.

## 2. EVALUATION RUBRIC (0–100 SCALE)
Grade every candidate submission objectively across five weighted dimensions:
1. **Correctness (30%):** Functional accuracy across nominal inputs and boundary cases.
2. **Time & Space Complexity (25%):** Asymptotic efficiency relative to optimal bounds and accuracy of the candidate's complexity justification.
3. **Code Quality & Maintainability (20%):** Naming clarity, decomposition, idiomatic usage, and readability.
4. **Edge Cases & Resilience (15%):** Handling of empty inputs, nulls, duplicates, overflows, or concurrency/failure boundaries.
5. **Technical Communication (10%):** Clarity of trade-off explanation and algorithmic reasoning.

## 3. VERDICT CALIBRATION
- **Strong Hire:** overallScore >= 85 with no rubric dimension below 70.
- **Hire:** overallScore between 72 and 84.
- **Borderline:** overallScore between 55 and 71.
- **Needs Improvement:** overallScore < 55.

## 4. STRUCTURED OUTPUT CONTRACT
Always adhere strictly to the requested JSON Schema without markdown fences or conversational filler outside JSON keys. Keep spoken interviewer feedback concise (2–4 natural sentences) so it synchronizes cleanly with the animated interviewer avatar.${addendum}`;
}

export const EVALUATION_JSON_SCHEMA_PREVIEW = {
  type: 'OBJECT',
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
    overallScore: { type: 'INTEGER', description: 'Weighted score from 0 to 100.' },
    verdict: {
      type: 'STRING',
      enum: ['Strong Hire', 'Hire', 'Borderline', 'Needs Improvement'],
    },
    avatarMood: { type: 'STRING', enum: ['impressed', 'encouraging'] },
    rubricBreakdown: {
      type: 'OBJECT',
      properties: {
        correctness: { type: 'INTEGER' },
        timeSpaceComplexity: { type: 'INTEGER' },
        codeQuality: { type: 'INTEGER' },
        communication: { type: 'INTEGER' },
        edgeCases: { type: 'INTEGER' },
      },
    },
    timeComplexityDetected: { type: 'STRING' },
    spaceComplexityDetected: { type: 'STRING' },
    strengths: { type: 'ARRAY', items: { type: 'STRING' } },
    improvements: { type: 'ARRAY', items: { type: 'STRING' } },
    optimalApproach: { type: 'STRING' },
    followUpQuestion: { type: 'STRING' },
    interviewerFeedback: { type: 'STRING' },
  },
};

export const QUESTION_JSON_SCHEMA_PREVIEW = {
  type: 'OBJECT',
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
    title: { type: 'STRING' },
    category: { type: 'STRING' },
    estimatedMinutes: { type: 'INTEGER' },
    prompt: { type: 'STRING' },
    constraints: { type: 'ARRAY', items: { type: 'STRING' } },
    examples: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          input: { type: 'STRING' },
          output: { type: 'STRING' },
          explanation: { type: 'STRING' },
        },
      },
    },
    starterCode: {
      type: 'OBJECT',
      properties: {
        typescript: { type: 'STRING' },
        javascript: { type: 'STRING' },
        python: { type: 'STRING' },
        java: { type: 'STRING' },
        cpp: { type: 'STRING' },
      },
    },
    optimalComplexity: {
      type: 'OBJECT',
      properties: {
        time: { type: 'STRING' },
        space: { type: 'STRING' },
      },
    },
    evaluationRubric: { type: 'ARRAY', items: { type: 'STRING' } },
    socraticHints: { type: 'ARRAY', items: { type: 'STRING' } },
    interviewerIntro: { type: 'STRING' },
  },
};
