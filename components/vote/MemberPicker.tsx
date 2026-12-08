'use client';
import PersonPicker from '@/components/gacha/PersonPicker';
import type { Person } from '@/lib/event/types';

/**
 * เลือกสมาชิกทีมจากรายชื่อพนักงาน — แผนกของทีมคิดจากสมาชิก (ทีมข้ามแผนกได้)
 * fixed = คนที่ลบออกไม่ได้ (ผู้สมัครเอง) · max = จำนวนสูงสุด (เดี่ยว = 1)
 */
export default function MemberPicker({ people, value, onChange, fixed, max = 30, id = 'm-search' }: {
  people: Person[]; value: string[]; onChange: (ids: string[]) => void; fixed?: string | null; max?: number; id?: string;
}) {
  const chosen = value.map((x) => people.find((p) => p.id === x)).filter((p): p is Person => !!p);
  const depts = [...new Set(chosen.map((p) => p.team).filter(Boolean))];
  return (
    <div>
      {chosen.length > 0 && (
        <ul className="list-unstyled d-flex flex-wrap gap-2 mb-2">
          {chosen.map((p) => (
            <li key={p.id} className="member-chip">
              <b>{p.nick || p.full}</b>{p.team && <span> · {p.team}</span>}
              {p.id !== fixed && <button type="button" className="btn-close btn-close-sm ms-1" aria-label={`เอา ${p.nick || p.full} ออก`}
                onClick={() => onChange(value.filter((x) => x !== p.id))} />}
            </li>
          ))}
        </ul>
      )}
      {chosen.length < max && (
        <PersonPicker key={value.join(',')} id={id} roster={people} taken={new Set(value)} value={null}
          onChange={(p) => p && onChange([...value, p.id])} />
      )}
      {depts.length > 0 && <div className="small fw-semibold mt-1"><i className="bi bi-diagram-3 me-1" />
        {max > 1 ? `ทีมนี้ ${chosen.length} คน · ${depts.length} แผนก: ${depts.join(', ')}` : `แผนก: ${depts.join(', ')}`}</div>}
    </div>
  );
}
