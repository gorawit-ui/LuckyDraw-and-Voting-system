/** Slack ส่งกลับมาที่นี่: แลก code → ข้อมูลผู้ใช้ (ผ่าน HTTPS โดยตรงจาก Slack) → เช็กว่าเป็น workspace บริษัท → ตั้งคุกกี้ session */
import { NextResponse } from 'next/server';
import { AUTH_COOKIE, authEnabled, baseUrl, cookieOf, OAUTH_COOKIE, SESSION_SEC, seal, secureCookie, setCookie, unseal, type AuthUser } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const back = (req: Request, path: string, err?: string) => {
  const u = new URL(path, baseUrl(req));
  if (err) u.searchParams.set('login_error', err);
  const res = NextResponse.redirect(u);
  res.headers.append('Set-Cookie', setCookie(OAUTH_COOKIE, '', 0, secureCookie(req)));
  return res;
};

export async function GET(req: Request) {
  if (!authEnabled()) return NextResponse.json({ error: 'slack-login-disabled' }, { status: 404 });
  const q = new URL(req.url).searchParams;
  const saved = unseal<{ state: string; next: string }>(cookieOf(req, OAUTH_COOKIE));
  const next = saved?.next ?? '/checkin';
  if (q.get('error')) return back(req, next, 'cancelled');
  if (!saved || !q.get('code') || q.get('state') !== saved.state) return back(req, next, 'state');
  try {
    const tok = await fetch('https://slack.com/api/openid.connect.token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.AUTH_SLACK_ID!, client_secret: process.env.AUTH_SLACK_SECRET!,
        code: q.get('code')!, grant_type: 'authorization_code', redirect_uri: `${baseUrl(req)}/api/auth/callback/slack`,
      }),
    }).then((r) => r.json() as Promise<{ ok?: boolean; access_token?: string }>);
    if (!tok.ok || !tok.access_token) return back(req, next, 'token');
    const info = await fetch('https://slack.com/api/openid.connect.userInfo', { headers: { Authorization: `Bearer ${tok.access_token}` } })
      .then((r) => r.json() as Promise<Record<string, unknown>>);
    if (!info.ok || typeof info.sub !== 'string') return back(req, next, 'userinfo');
    if (info['https://slack.com/team_id'] !== process.env.SLACK_TEAM_ID) return back(req, next, 'team');
    const user: AuthUser = {
      sub: info.sub,
      name: String(info.name ?? info.given_name ?? '').slice(0, 80),
      email: String(info.email ?? '').toLowerCase().slice(0, 120),
      picture: typeof info.picture === 'string' && info.picture.startsWith('https://') ? info.picture : '',
    };
    const res = back(req, next);
    res.headers.append('Set-Cookie', setCookie(AUTH_COOKIE, seal(user, SESSION_SEC), SESSION_SEC, secureCookie(req)));
    return res;
  } catch (e) {
    console.error('[auth] slack callback', e);
    return back(req, next, 'error');
  }
}
