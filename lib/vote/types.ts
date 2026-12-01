/**
 * โครงสร้างข้อมูล Fashion Vote — ตรงกับ Firestore ใน docs/handoff/costume-vote/SPEC.md §3
 *   users/{slackId} · events/{id} · events/{id}/contestants/{id} · events/{id}/votes/{slackId}
 * mock เก็บซ้อนกันใน object เดียว แต่ shape แต่ละ record เหมือนของจริง
 */
export type EventStatus = 'registration' | 'voting' | 'closed' | 'revealed';

/** ผู้มีสิทธิ์โหวต = คนที่ลงทะเบียนเข้างานแล้ว (คำนวณจาก lib/event ทุกครั้ง ไม่เก็บซ้ำ) */
export type User = {
  id: string; // = รหัสในรายชื่อพนักงาน (Phase 4: Slack User ID)
  name: string;
  dept: string;
  isManager: boolean; // กรรมการ (+10)
  isHost: boolean; // ไม่ใช้แล้ว — host ยืนยันด้วย PIN ของงาน (คงไว้ให้ type เดิมใช้ได้)
};

export type Contestant = {
  id: string;
  name: string; // ชื่อที่ให้ประกาศ
  team: string;
  title: string; // ชื่อชุด / คอนเซปต์
  photo: string | null; // data URL ย่อแล้ว (ด้านยาว 480px)
  emoji: string; // ใช้แทนรูปถ้าไม่มี
  hue: number;
  status: 'pending' | 'approved';
  slackId: string | null; // ผูกกับคนในรายชื่อ (ผู้สมัครเดี่ยว) — ทีมอาจไม่ผูก · Phase 4 = Slack ID
  kind?: 'solo' | 'team'; // ประกวดเดี่ยว / ทีม
  createdAt: number;
};

export type Vote = {
  voterId: string; // = document id → 1 คน 1 โหวต
  contestantId: string;
  weight: 10 | 1; // คิดที่ server ณ ตอนกดโหวต
  at: number;
};

export type VoteEvent = {
  id: string;
  name: string;
  status: EventStatus;
  durationMin: number;
  endsAt: number | null;
  revealStep: number; // จำนวนอันดับที่เปิดแล้ว นับจากท้าย
  createdAt: number;
  contestants: Contestant[];
  votes: Vote[];
};

export type VoteState = {
  v: 2;
  users: User[];
  events: VoteEvent[];
  activeEventId: string;
};

export const STATUS_LABEL: Record<EventStatus, string> = {
  registration: 'เปิดรับสมัคร',
  voting: 'กำลังโหวต',
  closed: 'ปิดโหวต',
  revealed: 'ประกาศผลแล้ว',
};
