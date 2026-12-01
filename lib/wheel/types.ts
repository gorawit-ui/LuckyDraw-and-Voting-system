/**
 * วงล้อคู่ (ของขวัญบริษัท) — PRODUCT.md D11
 * วงชื่อ = คนที่ลงทะเบียนเข้างาน (ได้รางวัลแล้วออกจากวง) · ของรางวัล = ผู้โชคดีกดเลือกเองบน iPad (หรือโหมดสุ่มแบบเดิม)
 * server เป็นคนสุ่มชื่อ → iPad และจอโปรเจกเตอร์หยุดที่คนเดียวกันพร้อมกัน
 */
export type GiftMode = 'pick' | 'random';
export type Gift = { id: string; name: string; winnerId: string | null };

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
  giftPool: { id: string; name: string }[] | null; // โหมดสุ่มของ: ของบนวงล้อขวา
  giftIndex: number | null;
  giftAt: number | null; // โหมดสุ่ม: เวลาที่เริ่มหยุดวงของรางวัล
  winId: string | null; // ได้ของแล้ว
};

export type WheelState = {
  v: 1;
  eventId: string;
  mode: GiftMode;
  gifts: Gift[];
  manualNames: string[]; // ใช้เมื่อยังไม่มีใครลงทะเบียน (ใช้วงล้อแบบเดี่ยวๆ ได้)
  skipped: string[]; // คนที่ไม่อยู่ตอนถูกสุ่ม (ข้ามไป คืนสิทธิ์ได้ในตั้งค่า)
  wins: Win[];
  spin: Spin | null;
};
