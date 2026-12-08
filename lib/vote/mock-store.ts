'use client';
/**
 * Fashion Vote ฝั่งเบราว์เซอร์ — state อยู่ที่ server (/api/store/vote) ทุกเครื่องเห็นงานเดียวกัน
 * กติกาและสิทธิ์อยู่ที่ lib/vote/reducer.ts (รันที่ server)
 * ตัวตน = การลงทะเบียนเข้างาน (lib/event) · host = PIN ของงาน · Phase 4 ใช้ Slack
 */
import { userIdOf } from '@/lib/event/logic';
import { eventStore, hostSession, meSession as eventMe, useEvent, withHost } from '@/lib/event/store';
import { createRemoteStore } from '@/lib/shared/remote-store';
import type { Result } from '@/lib/shared/result';
import { weightOf } from './logic';
import type { Contestant, VoteState } from './types';

export type { Result };
/** ตัวตนที่ส่งไปกับคำขอ = รหัสในรายชื่อของคนที่ลงทะเบียนบนเครื่องนี้ */
const myUserId = () => {
  const ev = eventStore.peek(), me = eventMe.get();
  const a = ev && me && me.eventId === ev.id ? ev.attendees.find((x) => x.id === me.attendeeId) : null;
  return a ? userIdOf(a) : null;
};
const store = createRemoteStore<VoteState>('vote', { ctx: () => ({ me: myUserId(), host: hostSession.get() }) });

export function useVote() {
  const ev = useEvent();
  const state = store.useStore();
  const conn = store.useConn();
  const event = state ? state.events.find((e) => e.id === state.activeEventId) ?? state.events[0] : null;
  const meId = ev.attendee ? userIdOf(ev.attendee) : null;
  const user = state?.users.find((u) => u.id === meId) ?? null;
  return { state, event, user, isHost: ev.isHost, ready: !!state && ev.ready, conn };
}

const call = (action: string, ...args: unknown[]): Promise<Result> => withHost(store.call(action, ...args));
let closing: Promise<Result> | null = null;

export const voteApi = {
  register: (input: { name: string; team: string; title: string; photo: string | null; kind?: 'solo' | 'team'; members?: string[] }) => call('register', input),
  withdraw: () => call('withdraw'),
  vote: (contestantId: string) => call('vote', contestantId),
  /** ทุกเครื่องที่เปิดหน้า host/จอเวทีเรียกได้ — กันยิงซ้ำระหว่างรอคำตอบ */
  autoCloseIfExpired: () => (closing ??= call('autoCloseIfExpired').finally(() => { closing = null; })),

  setDuration: (min: number) => call('setDuration', min),
  openVoting: (min?: number) => call('openVoting', min),
  addMinute: () => call('addMinute'),
  closeVoting: () => call('closeVoting'),
  setRegistration: (open: boolean) => call('setRegistration', open),
  startRunoff: (ids: string[], minutes: number) => call('startRunoff', ids, minutes),
  reopen: () => call('reopen'),
  revealNext: () => call('revealNext'),
  revealPrev: () => call('revealPrev'),
  resetReveal: () => call('resetReveal'),
  resetRound: () => call('resetRound'),
  resetAll: () => call('resetAll'),
  simulate: () => call('simulate'),

  approve: (id: string) => call('approve', id),
  removeContestant: (id: string) => call('removeContestant', id),
  addContestant: (input: Pick<Contestant, 'name' | 'team' | 'title' | 'photo' | 'slackId' | 'kind' | 'members'>) => call('addContestant', input),

  createEvent: (name: string) => call('createEvent', name),
  setActive: (id: string) => call('setActive', id),
  deleteEvent: (id: string) => call('deleteEvent', id),

  /** ล้างข้อมูล demo ทั้งหมดกลับเป็นตัวอย่าง */
  factoryReset: () => call('factoryReset'),
};

export { weightOf };
