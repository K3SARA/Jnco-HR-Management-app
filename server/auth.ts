import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { AdminRecord, getSetting, pool } from './db';
import { AuthSession, LoginMode } from '../src/types';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) {
  console.warn('[auth] JWT_SECRET not set — using a random secret; everyone is signed out on each restart.');
}
const TOKEN_TTL = process.env.TOKEN_TTL || '12h';

interface TokenPayload {
  role: 'admin' | 'staff';
  sub: string; // employee id for staff, 'admin' for admin
  u: string; // username at sign-in
  pv: string; // password fingerprint: changing the password invalidates old tokens
}

/** Short fingerprint of a password hash (not reversible, changes when the password changes). */
function fingerprint(passwordHash: string): string {
  return crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
}

function sign(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL } as jwt.SignOptions);
}

/* --------------------------- Brute-force throttle -------------------------- */

const failures = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

function throttleKey(req: Request, username: string) {
  return `${req.ip}|${username}`;
}

function isThrottled(key: string): boolean {
  const f = failures.get(key);
  if (!f) return false;
  if (Date.now() - f.first > WINDOW_MS) {
    failures.delete(key);
    return false;
  }
  return f.count >= MAX_FAILURES;
}

function recordFailure(key: string) {
  const f = failures.get(key);
  if (!f || Date.now() - f.first > WINDOW_MS) failures.set(key, { count: 1, first: Date.now() });
  else f.count += 1;
}

/* --------------------------------- Login ---------------------------------- */

export async function login(
  req: Request,
  mode: LoginMode,
  rawUsername: string,
  password: string
): Promise<{ token: string; session: AuthSession } | { error: string; status: number }> {
  const username = rawUsername.trim().toLowerCase();
  if (!username || !password) return { error: 'Enter your username and password.', status: 400 };

  const key = throttleKey(req, username);
  if (isThrottled(key)) {
    return { error: 'Too many failed attempts. Try again in 15 minutes.', status: 429 };
  }

  if (mode === 'admin') {
    const admin = await getSetting<AdminRecord>(pool, 'admin');
    if (admin && admin.username === username && (await bcrypt.compare(password, admin.passwordHash))) {
      failures.delete(key);
      return {
        token: sign({ role: 'admin', sub: 'admin', u: username, pv: fingerprint(admin.passwordHash) }),
        session: { role: 'admin', username },
      };
    }
    recordFailure(key);
    return { error: 'Invalid HR admin username or password.', status: 401 };
  }

  const { rows } = await pool.query(
    'SELECT id, username, password_hash FROM employees WHERE username = $1 AND password_hash IS NOT NULL',
    [username]
  );
  const emp = rows[0];
  if (emp && (await bcrypt.compare(password, emp.password_hash))) {
    failures.delete(key);
    return {
      token: sign({ role: 'staff', sub: emp.id, u: username, pv: fingerprint(emp.password_hash) }),
      session: { role: 'staff', employeeId: emp.id, username },
    };
  }
  recordFailure(key);
  return { error: 'Invalid username or password. Contact HR if you need portal access.', status: 401 };
}

/* ------------------------------ Verification ------------------------------ */

/** Verify a token against the current database state. Returns null when invalid or revoked. */
export async function verifyToken(token: string | undefined): Promise<AuthSession | null> {
  if (!token) return null;
  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }

  if (payload.role === 'admin') {
    const admin = await getSetting<AdminRecord>(pool, 'admin');
    if (!admin || admin.username !== payload.u || fingerprint(admin.passwordHash) !== payload.pv) return null;
    return { role: 'admin', username: admin.username };
  }

  const { rows } = await pool.query('SELECT id, username, password_hash FROM employees WHERE id = $1', [
    payload.sub,
  ]);
  const emp = rows[0];
  if (!emp || !emp.password_hash || emp.username !== payload.u || fingerprint(emp.password_hash) !== payload.pv) {
    return null;
  }
  return { role: 'staff', employeeId: emp.id, username: emp.username };
}

function tokenFrom(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  // EventSource can't send headers, so the SSE endpoint takes ?token=
  if (typeof req.query.token === 'string') return req.query.token;
  return undefined;
}

export function getSession(res: Response): AuthSession {
  return res.locals.session as AuthSession;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const session = await verifyToken(tokenFrom(req));
    if (!session) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }
    res.locals.session = session;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (getSession(res)?.role !== 'admin') {
    res.status(403).json({ error: 'HR admin access required.' });
    return;
  }
  next();
  void req;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function checkPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
