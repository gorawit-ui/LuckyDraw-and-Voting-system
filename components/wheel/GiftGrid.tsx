'use client';
import { giftsBySize } from '@/lib/wheel/logic';
import type { Gift } from '@/lib/wheel/types';

/** ของรางวัลเป็นการ์ดปุ่มใหญ่ (แตะง่ายบน iPad) แบ่งเป็นสองฝั่ง: ชิ้นใหญ่ / ชิ้นเล็ก — host แตะเลือกของที่จะลุ้นก่อนหมุน */
export default function GiftGrid({ gifts, active, onPick, big, selectedId = null }:
  { gifts: Gift[]; active: boolean; onPick?: (g: Gift) => void; big?: boolean; selectedId?: string | null }) {
  const left = gifts.filter((g) => !g.winnerId);
  if (!left.length) return <p className="mb-0 fw-bold">ของรางวัลหมดแล้ว 🎉</p>;
  const by = giftsBySize(gifts);
  const groups = [
    { key: 'big', title: 'ชิ้นใหญ่', icon: 'bi-box-seam-fill', list: by.big },
    { key: 'small', title: 'ชิ้นเล็ก', icon: 'bi-gift-fill', list: by.small },
  ].filter((g) => g.list.length);
  return (
    <div className={`gift-groups ${big ? 'is-big' : ''} ${groups.length > 1 ? 'is-two' : ''}`}>
      {groups.map((g) => (
        <section key={g.key} className={`gift-group is-${g.key}`} aria-label={`ของ${g.title}`}>
          <h3 className="gift-group-head"><i className={`bi ${g.icon} me-1`} aria-hidden />{g.title} <span>เหลือ {g.list.length}</span></h3>
          <div className={`gift-grid ${active ? 'is-active' : ''} ${big ? 'is-big' : ''}`}>
            {g.list.map((x) => (
              <button key={x.id} type="button" className={`gift-card ${x.id === selectedId ? 'is-selected' : ''}`} aria-pressed={x.id === selectedId}
                disabled={!active || !onPick} onClick={() => onPick?.(x)}>
                <i className={`bi ${x.id === selectedId ? 'bi-check-circle-fill' : g.icon}`} aria-hidden />
                <span>{x.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
