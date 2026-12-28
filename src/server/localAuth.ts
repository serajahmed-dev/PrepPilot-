import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AuthenticatedPrincipal {
  uid: string;
  email: string;
  displayName: string;
  authProvider: 'local' | 'google';
  photoURL?: string;
}

interface StoredLocalUser {
  uid: string;
  email: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface SignedTokenPayload {
  sub: string;
  email: string;
  name: string;
  jti: string;
  iat: number;
  exp: number;
}

// Signing key: read from process.env with a cryptographically random in-memory fallback
const SESSION_SECRET =
  process.env.AUTH_SESSION_SECRET && process.env.AUTH_SESSION_SECRET.length >= 16
    ? process.env.AUTH_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours

// In-memory local account store (keyed by lowercase email) & revoked token IDs
const localUsers = new Map<string, StoredLocalUser>();
const revokedTokens = new Set<string>();

// Load Firebase projectId from firebase-applet-config.json for RS256 ID token verification
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(__dirname, '../../firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    firebaseProjectId = parsed.projectId || '';
  }
} catch {
  firebaseProjectId = '';
}

let cachedGoogleCerts: Record<string, string> = {};
let googleCertsExpireAt = 0;

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signLocalToken(user: StoredLocalUser): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payloadObj: SignedTokenPayload = {
    sub: user.uid,
    email: user.email,
    name: user.displayName,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', SESSION_SECRET).update(`${header}.${payload}`).digest(),
  );
  return `${header}.${payload}.${signature}`;
}

export function registerLocalUser(params: {
  displayName: string;
  email: string;
  password: string;
}): { user: AuthenticatedPrincipal; token: string } {
  const normalizedEmail = params.email.trim().toLowerCase();
  const displayName = params.displayName.trim();

  if (displayName.length < 2 || displayName.length > 80) {
    throw new Error('Display name must be between 2 and 80 characters.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail) || normalizedEmail.length > 160) {
    throw new Error('Please enter a valid email address.');
  }
  if (params.password.length < 8 || params.password.length > 128) {
    throw new Error('Password must be between 8 and 128 characters.');
  }
  if (localUsers.has(normalizedEmail)) {
    throw new Error('An account with this email already exists. Try signing in instead.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(params.password, salt);
  const uid = `local_${crypto.randomBytes(12).toString('hex')}`;

  const stored: StoredLocalUser = {
    uid,
    email: normalizedEmail,
    displayName,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  localUsers.set(normalizedEmail, stored);
  const token = signLocalToken(stored);

  return {
    user: {
      uid: stored.uid,
      email: stored.email,
      displayName: stored.displayName,
      authProvider: 'local',
    },
    token,
  };
}

export function authenticateLocalUser(params: {
  email: string;
  password: string;
}): { user: AuthenticatedPrincipal; token: string } {
  const normalizedEmail = params.email.trim().toLowerCase();
  const stored = localUsers.get(normalizedEmail);

  // Perform a constant-time hash comparison even if user doesn't exist to prevent timing enumeration
  if (!stored) {
    hashPassword(params.password || 'placeholder', '0000000000000000');
    throw new Error('Invalid email or password.');
  }

  if (!verifyPassword(params.password, stored.salt, stored.passwordHash)) {
    throw new Error('Invalid email or password.');
  }

  const token = signLocalToken(stored);
  return {
    user: {
      uid: stored.uid,
      email: stored.email,
      displayName: stored.displayName,
      authProvider: 'local',
    },
    token,
  };
}

export function verifyLocalToken(token: string): AuthenticatedPrincipal | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', SESSION_SECRET).update(`${header}.${payload}`).digest(),
  );

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(payload).toString('utf8')) as SignedTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.sub || !parsed.exp || parsed.exp <= now) return null;
    if (revokedTokens.has(parsed.jti)) return null;

    return {
      uid: parsed.sub,
      email: parsed.email,
      displayName: parsed.name,
      authProvider: 'local',
    };
  } catch {
    return null;
  }
}

export function revokeLocalToken(token: string): void {
  const parts = token.split('.');
  if (parts.length !== 3) return;
  try {
    const parsed = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as SignedTokenPayload;
    if (parsed.jti) revokedTokens.add(parsed.jti);
  } catch {
    // Ignore malformed token on logout
  }
}

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < googleCertsExpireAt && Object.keys(cachedGoogleCerts).length > 0) {
    return cachedGoogleCerts;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  let res: Response;
  try {
    res = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      { signal: controller.signal },
    );
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase public verification certificates.');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;

  cachedGoogleCerts = (await res.json()) as Record<string, string>;
  googleCertsExpireAt = now + ttlMs;
  return cachedGoogleCerts;
}

export async function verifyFirebaseIdToken(token: string): Promise<AuthenticatedPrincipal | null> {
  if (!firebaseProjectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const valid = verifier.verify(cert, base64UrlDecode(sigB64));
    if (!valid) return null;

    const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      name?: string;
      picture?: string;
    };

    const now = Math.floor(Date.now() / 1000);
    if (payload.aud !== firebaseProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) return null;
    if (!payload.sub || !payload.exp || payload.exp <= now) return null;

    return {
      uid: payload.sub,
      email: payload.email || '',
      displayName: payload.name || payload.email?.split('@')[0] || 'Candidate',
      authProvider: 'google',
      photoURL: payload.picture,
    };
  } catch {
    return null;
  }
}

export async function verifyBearerHeader(
  authHeader: string | undefined,
): Promise<AuthenticatedPrincipal | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const localUser = verifyLocalToken(token);
  if (localUser) return localUser;

  return verifyFirebaseIdToken(token);
}
