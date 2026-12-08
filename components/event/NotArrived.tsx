'use client';
import { useMemo, useState } from 'react';
import { useEvent } from '@/lib/event/store';

/**
 * "ยังไม่เข้า xx คน" = คนในรายชื่อพนักงานที่ยังไม่ลงทะเบียนเข้างาน (อัปเดตสด)
 * ตอนนี้นับจากการลงทะเบียน · Phase 4 (Sign in with Slack) ใช้รายการเดียวกัน
 */
export default function NotArrived({ className = '', open: open0 = false }: { className?: string; open?: boolean }) {
  const { state } = useEvent();
  const [open, setOpen] = useState(open0);
  const list = useMemo(() => {
    if (!state) return [];
    const inRoom = new Set(state.attendees.map((a) => a.personId).filter(Boolean));
    return state.roster.filter((p) => !inRoom.has(p.id));
  }, [state]);
  if (!state || !state.roster.length) return null;
  const total = state.roster.length;
  return (
    <div className={`card-pop p-2 px-3 not-arrived ${className}`}>
      <button type="button" className="btn btn-link text-dark fw-bold p-0 text-decoration-none d-flex align-items-center gap-2 w-100 text-start"
        aria-expanded={open} onClick={() => setOpen(!open)} disabled={!list.length}>
        <i className={`bi ${list.length ? 'bi-person-dash-fill' : 'bi-person-check-fill'}`} />
        {list.length ? <>ยังไม่เข้า {list.length} คน <span className="fw-normal small">(เข้าแล้ว {total - list.length}/{total})</span></>
          : <>เข้าครบทุกคนแล้ว ({total} คน)</>}
        {list.length > 0 && <i className={`bi ms-auto ${open ? 'bi-chevron-up' : 'bi-chevron-down'}`} />}
      </button>
      {open && list.length > 0 && (
        <ul className="list-unstyled d-flex flex-wrap gap-1 mt-2 mb-1">
          {list.map((p) => (
            <li key={p.id} className="member-chip small"><b>{p.nick || p.full}</b>{p.team && <span> · {p.team}</span>}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
