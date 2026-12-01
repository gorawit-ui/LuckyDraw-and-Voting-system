'use client';
/** วงล้อคู่ ฝั่งเบราว์เซอร์ — iPad (host) สั่ง · จอเวทีตามดู · state อยู่ที่ server (/api/store/wheel) */
import { hostSession, useEvent, withHost } from '@/lib/event/store';
import { createRemoteStore } from '@/lib/shared/remote-store';
import type { Result } from '@/lib/shared/result';
import type { GiftMode, Win, WheelState } from './types';

const store = createRemoteStore<WheelState>('wheel', { ctx: () => ({ host: hostSession.get() }) });

export function useWheel() {
  const ev = useEvent();
  const state = store.useStore();
  const conn = store.useConn();
  return { ready: !!state && ev.ready, state, event: ev.state, isHost: ev.isHost, conn };
}

const call = (action: string, ...args: unknown[]) => withHost(store.call(action, ...args));

export const wheelApi = {
  spin: () => call('spin'),
  pick: (giftId: string) => call('pick', giftId),
  stopGift: () => call('stopGift'),
  skip: () => call('skip'),
  next: () => call('next'),
  undoLast: () => call('undoLast'),
  setMode: (m: GiftMode) => call('setMode', m),
  setGifts: (text: string) => call('setGifts', text),
  setManualNames: (text: string) => call('setManualNames', text),
  unskipAll: () => call('unskipAll'),
  resetResults: () => call('resetResults'),
  /** ส่งผลเข้า Google Sheet ผ่าน server (secret อยู่ฝั่ง server) */
  async sendSheet(w: Win): Promise<Result> {
    let state: 'sent' | 'local' | 'failed' = 'failed';
    try {
      const r = await fetch('/api/sheet', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: w.name, gift: w.giftName, round: w.round }) });
      const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      state = j?.ok ? 'sent' : j?.error === 'not-configured' ? 'local' : 'failed';
    } catch { state = 'failed'; }
    await call('setSheet', w.id, state);
    return state === 'failed' ? { ok: false, error: 'ส่งเข้าชีทไม่สำเร็จ เก็บผลไว้แล้ว กดส่งซ้ำได้' } : { ok: true };
  },
};
