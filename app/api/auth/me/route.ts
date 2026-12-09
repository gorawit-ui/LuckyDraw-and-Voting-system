/**
 * GET /api/auth/me → ใครล็อกอินอยู่ + (เทียบอีเมลกับรายชื่อ/การลงทะเบียนของงานนี้ที่ server — ไม่ส่งอีเมลของคนอื่นออกไป)
 *   personId   = ชื่อในรายชื่อพนักงานที่อีเมลตรงกับบัญชี Slack นี้
 *   attendeeId = ลงทะเบียนในงานนี้แล้ว (เปิดจากเครื่องใหม่ก็เป็นคนเดิมทันที)
 */
import { NextResponse } from 'next/server';
import { authEnabled, userOf } from '@/lib/auth/session';
import type { EventState } from '@/lib/event/types';
import { kv } from '@/lib/shared/kv';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(req: Request) {
  if (!authEnabled()) return NextResponse.json({ enabled: false, user: null }, { headers: NO_STORE });
  const user = userOf(req);
  if (!user) return NextResponse.json({ enabled: true, user: null }, { headers: NO_STORE });
  let personId: string | null = null;
  let attendeeId: string | null = null;
  let eventId: string | null = null;
  try {
    const snap = await kv().get('event');
    const ev = snap ? (JSON.parse(snap.json) as EventState) : null;
    if (ev) {
      eventId = ev.id;
      personId = (user.email && ev.roster.find((p) => p.email && p.email.toLowerCase() === user.email)?.id) || null;
      attendeeId = ev.attendees.find((a) => a.slackId === user.sub)?.id ?? null;
    }
  } catch (e) { console.error('[auth] me', e); }
  return NextResponse.json({ enabled: true, user: { name: user.name, picture: user.picture }, personId, attendeeId, eventId }, { headers: NO_STORE });
}
