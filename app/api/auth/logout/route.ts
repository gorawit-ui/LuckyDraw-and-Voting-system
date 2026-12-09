import { NextResponse } from 'next/server';
import { AUTH_COOKIE, secureCookie, setCookie } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  const res = NextResponse.json({ ok: true });
  res.headers.append('Set-Cookie', setCookie(AUTH_COOKIE, '', 0, secureCookie(req)));
  return res;
}
