'use client';
/**
 * งานกิจกรรม ฝั่งเบราว์เซอร์ — ตัวตนเดียวใช้ทุกเกม
 *   meSession   = "ฉันคือคนที่ลงทะเบียนคนไหน" (จำในเครื่อง: ปิดแท็บแล้วสแกนใหม่ยังเป็นคนเดิม)
 *   hostSession = PIN ของงาน (host คุมได้ทุกเกม: ลงทะเบียน · กาชาปอง · วงล้อ · โหวต)
 * Phase 4: แทนด้วย Sign in with Slack + สิทธิ์ host จาก Slack
 */
import { createSessionValue } from '@/lib/mock/create-store';
import { createRemoteStore } from '@/lib/shared/remote-store';
import type { Out, Result } from '@/lib/shared/result';
import type { EventState } from './types';

export const meSession = createSessionValue<{ eventId: string; attendeeId: string }>('pc_me');
export const hostSession = createSessionValue<{ eventId: string; pin: string }>('pc_host');
/** เครื่องที่เข้ามาจากการสแกน QR (?from=qr) = มุมมองพนักงาน · เข้าด้วยลิงก์เว็บตรงๆ = มุมมองทีมหลังบ้าน (เห็นทุกอย่าง) */
export const guestSession = createSessionValue<boolean>('pc_guest');
export const eventStore = createRemoteStore<EventState>('event', { ctx: () => ({ host: hostSession.get() }) });

export function useEvent() {
  const state = eventStore.useStore();
  const conn = eventStore.useConn();
  const me = meSession.use();
  const host = hostSession.use();
  const guest = guestSession.use() === true;
  const attendee = state && me && me.eventId === state.id ? state.attendees.find((a) => a.id === me.attendeeId) ?? null : null;
  const isHost = !!state && !!host && host.eventId === state.id;
  /** เห็นเมนูครบ (จอเวที/หลังบ้าน/วงล้อ) = ใส่ PIN แล้ว หรือไม่ได้เข้ามาจาก QR */
  const showAll = isHost || !guest;
  const guestView = guest && !isHost;
  return {
    ready: !!state, state, conn, attendee, isHost, showAll, guestView,
    hostPin: isHost ? host!.pin : null,
    /** เคยลงทะเบียนในเครื่องนี้ แต่ host ลบออก/เริ่มงานใหม่แล้ว */
    removed: !!(state && me && me.eventId === state.id && !attendee),
  };
}

const call = (action: string, ...args: unknown[]) => eventStore.call(action, ...args);
/** คำสั่ง host: ได้ PIN ใหม่ → จำไว้ · PIN ผิด/งานเปลี่ยน → ล้าง ให้ใส่ใหม่ */
export const withHost = async (p: Promise<Out>): Promise<Result> => {
  const r = await p;
  if (r.ok && r.data?.eventId && r.data.pin) { hostSession.set({ eventId: r.data.eventId, pin: r.data.pin }); guestSession.set(null); }
  if (!r.ok && /เฉพาะ host/.test(r.error)) hostSession.set(null);
  return r;
};

export const eventApi = {
  startEvent: () => withHost(call('startEvent')),
  claimHost: (pin: string) => withHost(call('claimHost', pin)),
  setRoster: (text: string) => withHost(call('setRoster', text)),
  useSampleRoster: () => withHost(call('useSampleRoster')),
  clearRoster: () => withHost(call('clearRoster')),
  hostCheckIn: (personId: string | null, typed: string, lucky: number | null) => withHost(call('hostCheckIn', personId, typed, lucky)),
  hostRemove: (id: string) => withHost(call('hostRemove', id)),
  demoFill: (count = 12) => withHost(call('demoFill', count)),
  hostEdit: (id: string, personId: string | null, typed: string, lucky: number) => withHost(call('hostEdit', id, personId, typed, lucky)),
  hostMoveCode: (id: string) => withHost(call('hostMoveCode', id)) as Promise<Out>,
  async claimMove(code: string): Promise<Result> {
    const r = await call('claimMove', code);
    if (r.ok && r.data?.attendeeId) meSession.set({ eventId: r.data.eventId, attendeeId: r.data.attendeeId });
    return r;
  },
  hostSetWalk: (id: string, on: boolean) => withHost(call('hostSetWalk', id, on)),
  async checkIn(personId: string | null, typed: string, lucky: number, walk = false, team: string[] = []): Promise<Result> {
    const r = await call('checkIn', personId, typed, lucky, walk, team);
    if (r.ok && r.data?.attendeeId) meSession.set({ eventId: r.data.eventId, attendeeId: r.data.attendeeId });
    return r;
  },
  forgetMe: () => meSession.set(null),
  async factoryReset() { meSession.set(null); hostSession.set(null); return call('factoryReset'); },
};
