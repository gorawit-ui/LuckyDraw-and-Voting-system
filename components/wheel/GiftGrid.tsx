'use client';
import type { Gift } from '@/lib/wheel/types';

/** ของรางวัลเป็นการ์ดปุ่มใหญ่ (แตะง่ายบน iPad) — host แตะเลือกของที่จะลุ้นก่อนหมุน */
export default function GiftGrid({ gifts, active, onPick, big, selectedId = null }:
  { gifts: Gift[]; active: boolean; onPick?: (g: Gift) => void; big?: boolean; selectedId?: string | null }) {
  const left = gifts.filter((g) => !g.winnerId);
  if (!left.length) return <p className="mb-0 fw-bold">ของรางวัลหมดแล้ว 🎉</p>;
  return (
    <div className={`gift-grid ${active ? 'is-active' : ''} ${big ? 'is-big' : ''}`}>
      {left.map((g) => (
        <button key={g.id} type="button" className={`gift-card ${g.id === selectedId ? 'is-selected' : ''}`} aria-pressed={g.id === selectedId}
          disabled={!active || !onPick} onClick={() => onPick?.(g)}>
          <i className={`bi ${g.id === selectedId ? 'bi-check-circle-fill' : 'bi-gift-fill'}`} aria-hidden />
          <span>{g.name}</span>
        </button>
      ))}
    </div>
  );
}
