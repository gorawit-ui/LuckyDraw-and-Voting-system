import type { Contestant, VoteEvent, VoteState } from './types';

/** ข้อมูลตัวอย่าง (ชื่อสมมติ ตรงกับรายชื่อตัวอย่างใน lib/event/sample-roster.ts) — demo บน Vercel ใช้แค่ชุดนี้ */
export const uid = (p: string) => p + Math.random().toString(36).slice(2, 9);

export function seedState(): VoteState {
  const mk = (personId: string | null, name: string, team: string, title: string, emoji: string, hue: number,
    status: Contestant['status'] = 'approved', kind: Contestant['kind'] = 'solo', members = personId ? [personId] : []): Contestant => ({
    id: uid('c_'), slackId: personId, name, team, title, emoji, hue, photo: null, status, kind, members, createdAt: Date.now(),
  });
  const now = Date.now();
  const current: VoteEvent = {
    id: 'ev_main', name: 'Fashion Walk', status: 'registration', durationMin: 5, endsAt: null, revealStep: 0, createdAt: now,
    contestants: [
      mk('p_028', 'มิ้นท์', 'Marketing', 'นางฟ้าพริกเผา', '🌶️', 0), mk('p_030', 'ต้าร์', 'QA', 'อัศวินกล่องลัง', '📦', 30),
      mk('p_018', 'จูน', 'Design', 'ราชินีมัทฉะ', '🍵', 120), mk(null, 'ทีม Production', 'Production', 'ซูเปอร์ฮีโร่ไลน์ผลิต', '🦸', 210, 'approved', 'team', ['p_007', 'p_025']),
      mk('p_021', 'ฝน', 'Customer Service', 'ดิสโก้ยุค 80', '🪩', 280), mk('p_011', 'ตั้ม', 'IT', 'แฮกเกอร์สายมู', '🧿', 250),
      mk(null, 'ทีมมัทฉะรวมใจ', 'Marketing + Logistics', 'ส่งของทันใจ', '🛵', 160, 'approved', 'team', ['p_014', 'p_009']),
      mk('p_020', 'ไอซ์', 'Warehouse', 'นักบินอวกาศโกดัง', '🚀', 190, 'pending'),
    ],
    votes: [],
  };
  // งานเก่าพร้อมผล (ตัวอย่างหน้า "งานทั้งหมด")
  const pastC = [mk('p_014', 'พลอย', 'Marketing', 'ชุดไทยประยุกต์', '👘', 330), mk('p_024', 'แอน', 'Accounting', 'ชุดไทยจักรี', '👑', 45),
    mk('p_013', 'นัท', 'Production', 'ชุดไทยเรือนต้น', '🌸', 300)];
  const t0 = now - 1000 * 60 * 60 * 24 * 300;
  const past: VoteEvent = {
    id: 'ev_thai', name: 'ประกวดชุดไทย', status: 'revealed', durationMin: 5, endsAt: null, revealStep: 3, createdAt: t0, contestants: pastC,
    votes: Array.from({ length: 30 }, (_, i) => ({ voterId: `old_${i}`, contestantId: pastC[(i * 7) % 3].id, weight: i % 6 === 0 ? 10 : 1, at: t0 + i * 1000 })),
  };
  return { v: 2, users: [], people: [], events: [current, past], activeEventId: current.id };
}
