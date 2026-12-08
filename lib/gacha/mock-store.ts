'use client';
/**
 * ตู้กาชาปอง ฝั่งเบราว์เซอร์ — state อยู่ที่ server (/api/store/gacha) ทุกเครื่องเห็นรอบเดียวกัน
 * สมาชิก = คนที่ลงทะเบียนเข้างาน (lib/event) · host = PIN ของงาน
 */
import { hostSession, useEvent } from '@/lib/event/store';
import { withHost } from '@/lib/event/store';
import { createRemoteStore } from '@/lib/shared/remote-store';
import { ok, type Result } from '@/lib/shared/result';
import type { GachaState } from './types';

const store = createRemoteStore<GachaState>('gacha', { ctx: () => ({ host: hostSession.get() }) });

export function useGacha() {
  const ev = useEvent();
  const state = store.useStore();
  const conn = store.useConn();
  const room = state?.room ?? null;
  const me = ev.attendee;
  const member = room && me ? room.members.find((m) => m.id === me.id) ?? null : null;
  return {
    ready: !!state && ev.ready, room, timer: state?.timer ?? null, roster: ev.state?.roster ?? [], member, me, isHost: ev.isHost, hostPin: ev.hostPin, conn,
    /** ลงทะเบียนแล้วแต่ไม่อยู่ในรอบที่ล็อก (มาหลังล็อก) */
    lateForRound: !!(room && me && room.status !== 'open' && !member),
  };
}

const call = (action: string, ...args: unknown[]) => withHost(store.call(action, ...args));

export const gachaApi = {
  lock: () => call('lock'),
  unlock: () => call('unlock'),
  draw: () => call('draw'),
  newRound: () => call('newRound'),
  timer: (op: 'start' | 'pause' | 'resume' | 'clear', minutes?: number) => call('timer', op, minutes),
  /** ส่งผลทั้งชุดเข้าชีทครั้งเดียว (Phase 4 ย้ายไปทำที่ server ตอนสุ่ม) */
  async sendSheet(): Promise<Result> {
    const room = store.peek()?.room;
    if (!room?.pairs) return ok();
    let state: 'sent' | 'local' | 'failed' = 'failed';
    try {
      const r = await fetch('/api/sheet', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'gacha', room: room.id, pairs: room.pairs.map(([from, to]) => ({ from, to })) }) }); // from = ผู้ให้, to = ผู้ได้รับ (จับได้ชื่อ from)
      const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      state = j?.ok ? 'sent' : j?.error === 'not-configured' ? 'local' : 'failed';
    } catch { state = 'failed'; }
    await call('setSheet', state);
    return state === 'failed' ? { ok: false, error: 'ส่งเข้าชีทไม่สำเร็จ — กดส่งซ้ำได้' } : ok(state === 'sent' ? 'ส่งผลเข้าชีทแล้ว' : 'ยังไม่ได้ตั้งค่าชีท (เก็บผลเป็น CSV)');
  },
};
