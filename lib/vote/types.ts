/**
 * โครงสร้างข้อมูล Fashion Vote — ตรงกับ Firestore ใน docs/handoff/costume-vote/SPEC.md §3
 *   users/{slackId} · events/{id} · events/{id}/contestants/{id} · events/{id}/votes/{slackId}
 * mock เก็บซ้อนกันใน object เดียว แต่ shape แต่ละ record เหมือนของจริง
 */
import type { Person } from '@/lib/event/types';

/** runoff = โหวตรอบตัดสินเฉพาะคนที่คะแนนเท่ากัน (ทุกคนคนละ 1 คะแนน รวมกรรมการ) */
export type EventStatus = 'registration' | 'voting' | 'closed' | 'runoff' | 'revealed';

/** ผู้มีสิทธิ์โหวต = คนที่ลงทะเบียนเข้างานแล้ว (คำนวณจาก lib/event ทุกครั้ง ไม่เก็บซ้ำ) */
export type User = {
  id: string; // = รหัสในรายชื่อพนักงาน (Phase 4: Slack User ID)
  name: string;
  dept: string;
  isManager: boolean; // กรรมการ (+10)
  photo?: string; // รูปโปรไฟล์ Slack
  isHost: boolean; // ไม่ใช้แล้ว — host ยืนยันด้วย PIN ของงาน (คงไว้ให้ type เดิมใช้ได้)
};

export type Contestant = {
  id: string;
  name: string; // ชื่อที่ประกาศ = ชื่อเล่นจากรายชื่อ (ทีม = ชื่อเล่นสมาชิกต่อกัน) — ไม่ให้พิมพ์เอง
  team: string;
  title: string; // เลิกใช้ (ตัดช่องชื่อชุดออกแล้ว) — คงไว้ให้ข้อมูลเก่าอ่านได้
  photo: string | null; // เลิกใช้ (ตัดแนบรูปออกแล้ว)
  emoji: string; // ใช้แทนรูปถ้าไม่มี
  hue: number;
  status: 'pending' | 'approved';
  slackId: string | null; // ผูกกับคนในรายชื่อ (ผู้สมัครเดี่ยว) — ทีมอาจไม่ผูก · Phase 4 = Slack ID
  kind?: 'solo' | 'team'; // ประกวดเดี่ยว / ทีม
  /** สมาชิก (รหัสในรายชื่อพนักงาน) — แผนกของผู้ประกวด = แผนกของสมาชิกทุกคน (ทีมข้ามแผนกได้หลายแผนก) */
  members?: string[];
  /** walk = มาจากการติ๊ก "ลงประกวด Fashion Walk" ตอนลงทะเบียน (สร้าง/ลบตามการติ๊ก) */
  src?: 'walk';
  /** รูป Slack ของสมาชิก (คำนวณตอนอ่าน ไม่เก็บ) — เดี่ยว 1 รูป · ทีม 2–4 รูปรวมกรอบเดียว */
  photos?: string[];
  createdAt: number;
};

export type Vote = {
  voterId: string; // = document id → 1 คน 1 โหวต
  contestantId: string;
  weight: 10 | 1; // คิดที่ server ณ ตอนกดโหวต
  at: number;
};

/** โหวตรอบตัดสิน 1 ครั้ง — เฉพาะผู้ประกวดใน ids · ทุกคนโหวตได้ 1 ครั้ง น้ำหนัก 1 */
export type Runoff = { id: string; ids: string[]; votes: Vote[]; at: number };

export type VoteEvent = {
  id: string;
  name: string;
  status: EventStatus;
  durationMin: number; // เลิกใช้ — เปิดโหวตไม่จับเวลาแล้ว
  /** null = เปิดโหวตอยู่ (ไม่จับเวลา) · มีค่า = host กดปิดโหวตแล้ว กำลังนับถอยหลัง 30 วินาที */
  endsAt: number | null;
  revealStep: number; // จำนวนอันดับที่เปิดแล้ว นับจากท้าย
  /** host ปิดรับสมัครแล้ว (จอทีวีเลิกโชว์ประกาศรับสมัคร · มือถือเลิกโชว์ฟอร์ม) — เปิดโหวตแล้วปิดอัตโนมัติ */
  regClosed?: boolean;
  runoffs?: Runoff[];
  createdAt: number;
  contestants: Contestant[];
  votes: Vote[];
};

export type VoteState = {
  v: 2;
  users: User[];
  /** รายชื่อพนักงาน + คนที่ host ลงแทน (คำนวณจาก lib/event ไม่เก็บซ้ำ) — ใช้หาแผนกของสมาชิกทีม */
  people: Person[];
  events: VoteEvent[];
  activeEventId: string;
  /** รหัสงานกิจกรรม (lib/event) ที่ข้อมูลโหวตนี้เป็นของ — host เริ่มงานใหม่ → ล้างผู้ประกวด/คะแนน */
  partyId?: string;
};

export const STATUS_LABEL: Record<EventStatus, string> = {
  registration: 'เปิดรับสมัคร',
  voting: 'กำลังโหวต',
  closed: 'ปิดโหวต',
  runoff: 'โหวตรอบตัดสิน',
  revealed: 'ประกาศผลแล้ว',
};
