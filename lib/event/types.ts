/**
 * งานกิจกรรม (ข้อมูลกลางของทุกเกม — PRODUCT.md D11)
 * รายชื่อพนักงาน (roster) + การลงทะเบียนเข้างาน (attendees) ครั้งเดียว ใช้กับกาชาปอง · วงล้อ · Fashion Vote
 * Firestore ภายหลัง: events/{id} · events/{id}/attendees/{id} · roster/{id} (+ ผูก Slack user ID)
 */

/** รายชื่อพนักงานที่ทีมงานเตรียมไว้ในหลังบ้าน */
export type Person = { id: string; full: string; nick: string; team: string; committee: boolean };

/** คนที่ลงทะเบียนเข้างานแล้ว (ถือการ์ด Lucky Number) */
export type Attendee = {
  id: string;
  personId: string | null; // ผูกกับรายชื่อพนักงาน (null = host พิมพ์ชื่อเอง)
  nick: string;
  full: string;
  team: string;
  committee: boolean; // กรรมการ (โหวต +10)
  lucky: number; // เลขบนการ์ดที่หยิบหน้าห้อง (ไม่ซ้ำในงาน)
  by: 'self' | 'host'; // host = ทีม GM ลงชื่อแทน (เช่น คนที่ส่งของขวัญมาแต่ไม่ได้มา)
  at: number;
};

export type EventState = {
  v: 1;
  id: string; // รหัสงาน เช่น EVT-4821 — เปลี่ยนเมื่อเริ่มงานใหม่
  hostPin: string; // demo: PIN ของ host (ของจริง: Slack + สิทธิ์ host)
  committeeCode: string; // รหัสที่ host แจกกรรมการ ใช้ตอนลงทะเบียน
  roster: Person[];
  attendees: Attendee[];
  createdAt: number;
  touchedAt?: number; // host/ลงทะเบียนล่าสุด — งานเงียบเกิน STALE_MS ใครก็เริ่มงานใหม่ได้ (กันลืม PIN)
};
