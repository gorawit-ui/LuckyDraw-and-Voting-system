'use client';
import type { Member } from '@/lib/gacha/types';
import { Avatar } from './PersonPicker';

/** การ์ดคน: Lucky Number ตัวใหญ่ด้านบน + วงกลมรูป + ชื่อ/ทีม (ตามภาพร่างหน้าผล) */
/** callout = ข้อความเด่นใต้ Lucky Number (เช่น ผลจับฉลาก) · caption = ข้อความเล็กท้ายการ์ด */
/** walk = ผู้ประกวด Fashion Walk (โชว์มงกุฎ 👑) */
export default function LuckyCard({ m, caption, callout, walk }: { m: Pick<Member, 'lucky' | 'nick' | 'full' | 'team'>; caption?: string; callout?: React.ReactNode; walk?: boolean }) {
  return (
    <div className="lucky-card">
      <div className="lucky-card-num"><small>Lucky Number</small><span>{m.lucky}</span></div>
      {callout && <div className="lucky-card-callout" role="status">{callout}</div>}
      <div className="lucky-card-body">
        <Avatar name={m.nick || m.full} big />
        <div className="min-w-0">
          <div className="lucky-card-name">{m.nick || m.full}</div>
          {walk && <div className="walk-badge"><span aria-hidden>👑</span> ผู้ประกวด Fashion Walk</div>}
          {m.team && <div className="fw-bold">ทีม {m.team}</div>}
          {m.full && m.full !== m.nick && <div className="small">{m.full}</div>}
        </div>
      </div>
      {caption && <div className="lucky-card-cap">{caption}</div>}
    </div>
  );
}
