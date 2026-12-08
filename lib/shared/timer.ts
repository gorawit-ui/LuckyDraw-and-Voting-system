/**
 * นับถอยหลังที่ host สั่งแล้วจอทีวีแสดงตาม (เช่น เวลาเดินไปแลกของขวัญ) — ใช้นาฬิกา server ทุกเครื่องตรงกัน
 * running: endsAt = เวลาที่หมด · paused: left = เวลาที่เหลือตอนหยุด
 */
export type Timer = { total: number; endsAt: number | null; left: number | null };

export const MAX_TIMER_MIN = 60;
export const timerLeft = (t: Timer | null | undefined, now: number) =>
  !t ? 0 : t.endsAt != null ? Math.max(0, t.endsAt - now) : Math.max(0, t.left ?? 0);
export const timerRunning = (t: Timer | null | undefined) => !!t && t.endsAt != null;
/** 125000 → "2:05" */
export const fmtClock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** กติกาฝั่ง server (ตั้งค่า/เริ่ม/หยุด/ต่อ/ล้าง) — คืนค่า timer ใหม่ หรือข้อความผิดพลาด */
export function timerAction(t: Timer | null | undefined, op: string, arg: unknown, now: number): Timer | null | string {
  if (op === 'start') {
    const min = Number(arg);
    if (!Number.isFinite(min) || min <= 0 || min > MAX_TIMER_MIN) return `ใส่เวลา 0.5–${MAX_TIMER_MIN} นาที`;
    const total = Math.round(min * 60_000);
    return { total, endsAt: now + total, left: null };
  }
  if (!t) return 'ยังไม่ได้ตั้งเวลา';
  if (op === 'pause') return t.endsAt == null ? 'หยุดอยู่แล้ว' : { ...t, endsAt: null, left: Math.max(0, t.endsAt - now) };
  if (op === 'resume') return t.endsAt != null ? 'เดินอยู่แล้ว' : { ...t, endsAt: now + (t.left ?? 0), left: null };
  if (op === 'clear') return null;
  return 'ไม่รู้จักคำสั่ง';
}
