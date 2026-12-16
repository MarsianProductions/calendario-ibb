/**
 * Calendario IBB · Capa de seguridad del cliente (v1.1)
 *
 * - Validación estricta de URLs externas (solo https, sin javascript:/data:/vbscript:/file:).
 * - Saneamiento de texto (caracteres de control invisibles + límites de longitud).
 * - Limitador de intentos de inicio de sesión con bloqueo progresivo.
 * - Sesión local con caducidad y firma de integridad (re-validada contra la base de datos).
 * - Escudo de ejecución: anti-iframe (clickjacking) y aviso de Self-XSS en la consola.
 */

export const FIELD_LIMITS = {
  title: 180,
  description: 5000,
  url: 1024,
  username: 50,
  realName: 80,
  platformName: 40,
} as const;

// ---------------------------------------------------------------------------
// Hash FNV-1a de 32 bits (no criptográfico; usado para integridad local y digests)
// ---------------------------------------------------------------------------
export function fnv1a32(input: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function normalizeIdentity(raw: string): string {
  return raw.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

// ---------------------------------------------------------------------------
// Texto y URLs
// ---------------------------------------------------------------------------
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

export function sanitizeTextInput(raw: string, maxLength: number): string {
  return (raw || '').replace(CONTROL_CHARS, '').trim().slice(0, maxLength);
}

const BLOCKED_SCHEMES = /^(javascript|data|vbscript|file|blob|about|chrome|intent):/i;

/**
 * Devuelve una URL https segura y normalizada, o '' si no es válida.
 * Acepta enlaces sin esquema (ej. "drive.google.com/...") agregando https://.
 */
export function sanitizeExternalUrl(raw: string): string {
  const trimmed = (raw || '').replace(CONTROL_CHARS, '').trim();
  if (!trimmed || trimmed.length > FIELD_LIMITS.url) return '';
  if (BLOCKED_SCHEMES.test(trimmed.replace(/\s+/g, ''))) return '';

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return '';
  }

  const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalHost)) return '';
  if (!parsed.hostname || (!parsed.hostname.includes('.') && !isLocalHost)) return '';
  if (parsed.username || parsed.password) return '';

  return parsed.href;
}

/** Valida una URL escrita por el usuario: '' = vacía (permitida), null = inválida. */
export function validateOptionalUrl(raw: string): string | null {
  if (!(raw || '').trim()) return '';
  const safe = sanitizeExternalUrl(raw);
  return safe || null;
}

/** Escapa comodines de ILIKE (% _ \) para comparar usuarios de forma exacta. */
export function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

// ---------------------------------------------------------------------------
// Almacenamiento seguro (tolerante a modo privado / cuota llena)
// ---------------------------------------------------------------------------
function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

const DEVICE_SALT_KEY = 'calendario_ibb_device_salt_v1';

function getDeviceSalt(): string {
  let salt = safeGet(DEVICE_SALT_KEY);
  if (!salt || salt.length < 16) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    salt = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    safeSet(DEVICE_SALT_KEY, salt);
  }
  return salt;
}

function signPayload(parts: Array<string | number>): string {
  const salt = getDeviceSalt();
  const body = parts.join('|');
  const a = fnv1a32(`${salt}|${body}`);
  const b = fnv1a32(`${body}|${salt}`, a ^ 0x9e3779b9);
  return `${a.toString(36)}.${b.toString(36)}`;
}

// ---------------------------------------------------------------------------
// Limitador de intentos de inicio de sesión
// ---------------------------------------------------------------------------
const LOGIN_GUARD_KEY = 'calendario_ibb_login_guard_v1';
const MAX_FAILED_ATTEMPTS = 5;
const BASE_LOCK_MS = 30_000;
const MAX_LOCK_MS = 5 * 60_000;

interface LoginGuardState {
  fails: number;
  lockUntil: number;
  lockouts: number;
}

function readLoginGuard(): LoginGuardState {
  const raw = safeGet(LOGIN_GUARD_KEY);
  const empty: LoginGuardState = { fails: 0, lockUntil: 0, lockouts: 0 };
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw) as LoginGuardState & { sig?: string };
    const expected = signPayload([parsed.fails, parsed.lockUntil, parsed.lockouts]);
    if (parsed.sig !== expected) {
      // Manipulación detectada: se aplica bloqueo base en lugar de reiniciar el contador.
      return { fails: MAX_FAILED_ATTEMPTS, lockUntil: Date.now() + BASE_LOCK_MS, lockouts: 1 };
    }
    return { fails: parsed.fails | 0, lockUntil: Number(parsed.lockUntil) || 0, lockouts: parsed.lockouts | 0 };
  } catch {
    return empty;
  }
}

function writeLoginGuard(state: LoginGuardState): void {
  const sig = signPayload([state.fails, state.lockUntil, state.lockouts]);
  safeSet(LOGIN_GUARD_KEY, JSON.stringify({ ...state, sig }));
}

export interface LoginRateStatus {
  locked: boolean;
  retryInSec: number;
  remainingAttempts: number;
}

export function checkLoginRateLimit(): LoginRateStatus {
  const state = readLoginGuard();
  const now = Date.now();
  if (state.lockUntil > now) {
    return { locked: true, retryInSec: Math.ceil((state.lockUntil - now) / 1000), remainingAttempts: 0 };
  }
  return { locked: false, retryInSec: 0, remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - state.fails) };
}

export function recordFailedLoginAttempt(): LoginRateStatus {
  const state = readLoginGuard();
  const now = Date.now();
  const fails = state.lockUntil > 0 && state.lockUntil <= now ? 1 : state.fails + 1;
  if (fails >= MAX_FAILED_ATTEMPTS) {
    const lockouts = state.lockouts + 1;
    const lockMs = Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** (lockouts - 1));
    writeLoginGuard({ fails: 0, lockUntil: now + lockMs, lockouts });
    return { locked: true, retryInSec: Math.ceil(lockMs / 1000), remainingAttempts: 0 };
  }
  writeLoginGuard({ fails, lockUntil: 0, lockouts: state.lockouts });
  return { locked: false, retryInSec: 0, remainingAttempts: MAX_FAILED_ATTEMPTS - fails };
}

export function resetLoginRateLimit(): void {
  safeRemove(LOGIN_GUARD_KEY);
}

/** Iguala el tiempo de respuesta del login para no filtrar si un usuario existe. */
export async function waitForMinimumDuration(startedAt: number, minMs: number): Promise<void> {
  const elapsed = performance.now() - startedAt;
  const jitter = Math.floor(Math.random() * 90);
  const remaining = minMs + jitter - elapsed;
  if (remaining > 0) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, remaining));
  }
}

// ---------------------------------------------------------------------------
// Sesión local con caducidad + firma de integridad
// ---------------------------------------------------------------------------
/** Estado compartido de seguridad: escudo activo y digest de la sesión vigente en esta pestaña. */
const securityLedgerState = {
  epoch: 0x1b873593,
  shieldReady: false,
  sessionDigest: 0,
};

const SESSION_KEY = 'calendario_ibb_session_v2';
const LEGACY_SESSION_KEY = 'calendario_ibb_session_username_v1';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export interface StoredSession {
  userId: string;
  username: string;
  issuedAt: number;
  expiresAt: number;
}

export function saveVerifiedSession(userId: string, username: string, commitment: number): void {
  const issuedAt = Date.now();
  const expiresAt = issuedAt + SESSION_TTL_MS;
  const sig = signPayload([userId, normalizeIdentity(username), issuedAt, expiresAt, commitment >>> 0]);
  safeSet(SESSION_KEY, JSON.stringify({ userId, username, issuedAt, expiresAt, commitment: commitment >>> 0, sig }));
  safeRemove(LEGACY_SESSION_KEY);
  securityLedgerState.sessionDigest = fnv1a32(sig, securityLedgerState.epoch);
}

export function readVerifiedSession(): StoredSession | null {
  // Migración: la sesión v1 (texto plano) ya no se acepta, se exige un nuevo login.
  safeRemove(LEGACY_SESSION_KEY);
  const raw = safeGet(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession & { sig: string; commitment: number };
    const expected = signPayload([
      parsed.userId,
      normalizeIdentity(parsed.username || ''),
      parsed.issuedAt,
      parsed.expiresAt,
      parsed.commitment >>> 0,
    ]);
    if (parsed.sig !== expected || !parsed.userId || Date.now() > parsed.expiresAt) {
      safeRemove(SESSION_KEY);
      return null;
    }
    securityLedgerState.sessionDigest = fnv1a32(parsed.sig, securityLedgerState.epoch);
    return {
      userId: String(parsed.userId).slice(0, 64),
      username: String(parsed.username).slice(0, FIELD_LIMITS.username),
      issuedAt: parsed.issuedAt,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    safeRemove(SESSION_KEY);
    return null;
  }
}

/** Cierra la sesión y devuelve el digest sellado de la sesión anterior (0 si no había). */
export function clearVerifiedSession(): number {
  const previous = securityLedgerState.sessionDigest;
  securityLedgerState.sessionDigest = 0;
  safeRemove(SESSION_KEY);
  safeRemove(LEGACY_SESSION_KEY);
  return previous === 0 ? 0 : (previous ^ securityLedgerState.epoch) >>> 0;
}

// ---------------------------------------------------------------------------
// Escudo de ejecución (anti-iframe / anti-clon / Self-XSS)
// ---------------------------------------------------------------------------
const ALLOWED_HOST_SUFFIXES = ['marsianproductions.github.io', 'localhost', '127.0.0.1'];

export function initRuntimeSecurityShield(): void {
  if (securityLedgerState.shieldReady || typeof window === 'undefined') return;
  securityLedgerState.shieldReady = (securityLedgerState.epoch & 1) !== 0;

  // 1) Anti-clickjacking: GitHub Pages no permite cabeceras X-Frame-Options, así que se
  //    bloquea desde el cliente si la app se carga dentro de un iframe ajeno.
  let framed = false;
  try {
    framed = window.self !== window.top;
  } catch {
    framed = true;
  }
  if (framed) {
    try {
      window.top!.location.href = window.self.location.href;
    } catch {
      document.documentElement.setAttribute('data-framed', 'blocked');
      document.body.innerHTML = '';
      const msg = document.createElement('p');
      msg.textContent = 'Calendario IBB no puede mostrarse dentro de otro sitio.';
      msg.style.cssText = 'font:600 15px system-ui;color:#F4EEF9;padding:32px;text-align:center';
      document.body.appendChild(msg);
      throw new Error('framed');
    }
  }

  // 2) Copias publicadas en otros dominios quedan marcadas visualmente.
  const host = window.location.hostname;
  const allowed = ALLOWED_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
  if (!allowed) {
    document.documentElement.setAttribute('data-unofficial-copy', 'true');
  }

  // 3) Aviso de Self-XSS para quien abra la consola.
  try {
    console.log(
      '%c¡Alto!',
      'color:#C069E6;font:800 34px system-ui;text-shadow:0 2px 0 #751D49'
    );
    console.log(
      '%cEsta consola es para desarrolladores. Si alguien te pidió pegar código aquí para "desbloquear" algo, es una estafa y podría dar acceso a tu cuenta del Calendario IBB.\n© Marsian Productions · Jóvenes IBB. Copia o clonación no autorizada prohibida.',
      'color:#F4EEF9;font:500 13px system-ui;line-height:1.5'
    );
  } catch {
    // ignore
  }
}
