/** เริ่ม Sign in with Slack: GET /api/auth/slack?next=/checkin → ไปหน้าอนุญาตของ Slack (จำกัด workspace บริษัทด้วย team ID) */
import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { authEnabled, baseUrl, OAUTH_COOKIE, safeNext, seal, secureCookie, setCookie } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  if (!authEnabled()) return NextResponse.json({ error: 'slack-login-disabled' }, { status: 404 });
  const next = safeNext(new URL(req.url).searchParams.get('next'));
  const state = randomBytes(16).toString('base64url');
  const url = new URL('https://slack.com/openid/connect/authorize');
  url.search = new URLSearchParams({
    response_type: 'code',
    scope: 'openid profile email',
    client_id: process.env.AUTH_SLACK_ID!,
    redirect_uri: `${baseUrl(req)}/api/auth/callback/slack`,
    state,
    team: process.env.SLACK_TEAM_ID!,
  }).toString();
  const res = NextResponse.redirect(url);
  res.headers.append('Set-Cookie', setCookie(OAUTH_COOKIE, seal({ state, next }, 600), 600, secureCookie(req)));
  return res;
}
