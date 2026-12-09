/**
 * Sign in with Slack (OpenID Connect) — ฝั่ง server เท่านั้น
 * เปิดใช้เมื่อมีครบ: AUTH_SLACK_ID · AUTH_SLACK_SECRET · AUTH_SECRET · SLACK_TEAM_ID (ไม่ครบ = โหมดเดโม ไม่ต้อง login เหมือนเดิม)
 * session = คุกกี้ที่เซ็นด้วย HMAC (AUTH_SECRET) ไม่เก็บอะไรใน memory ของ server
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export type AuthUser = { sub: string; name: string; email: string; picture: string };
export const AUTH_COOKIE = 'pc_auth';
export const OAUTH_COOKIE = 'pc_oauth';
export const SESSION_SEC = 12 * 60 * 60;

export const authEnabled = () =>
  !!(process.env.AUTH_SLACK_ID && process.env.AUTH_SLACK_SECRET && process.env.AUTH_SECRET && process.env.SLACK_TEAM_ID);

const mac = (body: string) => createHmac('sha256', process.env.AUTH_SECRET ?? '').update(body).digest('base64url');

/** เซ็นข้อมูล + วันหมดอายุ → "payload.signature" */
export function seal(data: unknown, maxAgeSec: number): string {
  const body = Buffer.from(JSON.stringify({ d: data, exp: Math.floor(Date.now() / 1000) + maxAgeSec })).toString('base64url');
  return `${body}.${mac(body)}`;
}
export function unseal<T>(token: string | null | undefined): T | null {
  if (!token || !process.env.AUTH_SECRET) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const { d, exp } = JSON.parse(Buffer.from(body, 'base64url').toString()) as { d: T; exp: number };
    return exp > Date.now() / 1000 ? d : null;
  } catch { return null; }
}

export function cookieOf(req: Request, name: string): string | null {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) { try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return null; } }
  }
  return null;
}
export const userOf = (req: Request): AuthUser | null => (authEnabled() ? unseal<AuthUser>(cookieOf(req, AUTH_COOKIE)) : null);

/** ที่อยู่เว็บจริง (หลัง proxy ของ Cloud Run) — ตั้ง AUTH_URL ไว้ถ้าใช้โดเมนของบริษัท */
export function baseUrl(req: Request): string {
  if (process.env.AUTH_URL) return process.env.AUTH_URL.replace(/\/+$/, '');
  const h = req.headers;
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? new URL(req.url).host;
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}
export const secureCookie = (req: Request) => baseUrl(req).startsWith('https');
export function setCookie(name: string, value: string, maxAge: number, secure: boolean) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
/** กลับไปหน้าเดิมได้เฉพาะ path ในเว็บนี้ (กัน open redirect) */
export const safeNext = (n: string | null) => (n && /^\/[A-Za-z0-9\-._~/?=&%]*$/.test(n) && !n.startsWith('//') ? n : '/checkin');
