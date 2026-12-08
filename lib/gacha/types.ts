/**
 * ตู้กาชาปองจับฉลากของขวัญระหว่างพนักงาน (PRODUCT.md D10/D11)
 * ทุกคนที่ลงทะเบียนเข้างาน = ร่วมแลกของขวัญ (ทีม GM ลงแทนคนที่ส่งของมาแต่ไม่ได้มา)
 * ผล: "จับได้ชื่อใคร ได้ของขวัญของคนนั้น"
 */
import type { Attendee } from '@/lib/event/types';
import type { Timer } from '@/lib/shared/timer';

export type GachaStatus = 'open' | 'locked' | 'drawn';
export type Member = Attendee;
export type { Person } from '@/lib/event/types';

export type Room = {
  id: string; // รหัสรอบที่โชว์ เช่น ROOM-4821
  eventId: string; // รอบนี้ของงานไหน (เริ่มงานใหม่ = เริ่มรอบใหม่)
  status: GachaStatus;
  /** ตอนเปิดรับ = ทุกคนที่ลงทะเบียน (คำนวณสด) · ตอนล็อก = รายชื่อที่ถูกล็อกไว้ใช้สุ่ม */
  members: Member[];
  /** [ผู้ให้, ผู้รับ] เป็นป้าย "เลข ชื่อ" — ผู้รับ "จับได้ชื่อ" ผู้ให้ แล้วได้ของขวัญของคนนั้น */
  pairs: [string, string][] | null;
  revealAt: number | null; // ทุกเครื่องเริ่มแอนิเมชันพร้อมกัน ณ เวลานี้
  sheet: 'none' | 'sent' | 'local' | 'failed';
  createdAt: number;
};

export type GachaState = {
  v: 3; room: Room | null; history: { id: string; at: number; count: number }[];
  /** นับถอยหลังบนจอทีวี (เวลาเดินไปแลกของขวัญ) — host ตั้งเอง */
  timer?: Timer | null;
};
