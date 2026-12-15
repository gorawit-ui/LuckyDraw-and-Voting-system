/**
 * วงล้อคู่ (ของขวัญบริษัท) — PRODUCT.md D11
 * host เลือกของขวัญบน iPad ก่อน → กดหมุน → วงชื่อ (คนที่ลงทะเบียน) หยุดที่ใคร คนนั้นได้ของชิ้นนั้น (ฟีดแบ็ก 2026-12-08)
 * server เป็นคนสุ่มชื่อ → iPad และจอโปรเจกเตอร์หยุดที่คนเดียวกันพร้อมกัน
 */
/** size: ชิ้นใหญ่/ชิ้นเล็ก (host ตั้งในหลังบ้าน) — ข้อมูลเก่าที่ไม่มี size นับเป็นชิ้นเล็ก */
export type GiftSize = 'big' | 'small';
export type Gift = { id: string; name: string; winnerId: string | null; size?: GiftSize };

/** ผลหนึ่งรายการ (บันทึกทันทีที่ได้ของ — เน็ตหลุดก็ไม่หาย) */
export type Win = {
  id: string;
  round: number;
  who: string; // id คนที่ลงทะเบียน หรือ "n:ชื่อ" เมื่อใช้รายชื่อพิมพ์เอง
  name: string; // "(8) เบนซ์ (GM)"
  giftId: string;
  giftName: string;
  at: number;
  sheet: 'none' | 'sent' | 'local' | 'failed';
};

export type Spin = {
  id: string;
  pool: { who: string; label: string }[]; // ชื่อบนวงล้อตอนหมุน (ทุกเครื่องวาดชุดเดียวกัน)
  index: number; // ตำแหน่งผู้โชคดีใน pool
  startAt: number; // ทุกเครื่องเริ่มหมุนพร้อมกัน
  giftId: string; // ของที่ host เลือกไว้ก่อนหมุน
  giftName: string;
  winId: string; // บันทึกผลตั้งแต่กดหมุน (เปิดเผยเมื่อวงหยุด) · ไม่อยู่ → ข้าม = ยกเลิกผลนี้แล้วหมุนของชิ้นเดิมใหม่
};

export type WheelState = {
  v: 2;
  eventId: string;
  gifts: Gift[];
  selected: string | null; // ของที่ host เลือกไว้สำหรับรอบถัดไป
  manualNames: string[]; // ชื่อตัวอย่าง ใช้เมื่อยังไม่มีใครลงทะเบียนและไม่ได้เพิ่มชื่อเอง
  /** host เพิ่ม/แก้ชื่อเอง — รวมกับคนที่ลงทะเบียนบนวงล้อเสมอ (คนที่ไม่ได้ลงทะเบียน แต่มีสิทธิ์ลุ้น) */
  extraNames?: string[];
  skipped: string[]; // คนที่ไม่อยู่ตอนถูกสุ่ม (ข้ามไป คืนสิทธิ์ได้ในตั้งค่า)
  wins: Win[];
  spin: Spin | null;
};
