'use client';
import { useEffect, useRef } from 'react';
import { playTick, prefersReducedMotion } from '@/lib/fx';
import { serverNow } from '@/lib/shared/clock';
import { WheelEngine } from '@/lib/wheel/engine';

export type WheelTarget = { id: string; items: string[]; index: number; endAt: number };

function Pointer() {
  return (
    <svg className="wheel-pointer" viewBox="0 0 44 52" aria-hidden="true">
      <path d="M22 50 L4 10 A20 20 0 0 1 40 10 Z" fill="#E8262B" stroke="#1A1414" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="22" cy="15" r="6" fill="#FFD23F" stroke="#1A1414" strokeWidth="3" />
    </svg>
  );
}

/**
 * วงล้อที่หมุนตามคำสั่งจาก server — iPad และจอเวทีหยุดที่ช่องเดียวกัน ณ เวลาเดียวกัน (endAt ตามนาฬิกา server)
 * idleItems = ช่องตอนว่าง · target = หมุนไปหยุดที่ index ภายใน endAt · free = หมุนค้างรอคำสั่ง (โหมดสุ่มของ)
 */
export default function SyncWheel({ idleItems, target, free = false, sound = true, label, onLanded, onTap }: {
  idleItems: string[]; target: WheelTarget | null; free?: boolean; sound?: boolean; label: string; onLanded?: () => void;
  /** แตะ/คลิกที่วงล้อ = สั่งหมุน (หน้า host) */ onTap?: () => void;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  const eng = useRef<WheelEngine | null>(null);
  const soundRef = useRef(sound);
  const busy = useRef<string | null>(null); // target ที่กำลังหมุนอยู่
  const landed = useRef(onLanded);
  soundRef.current = sound;
  landed.current = onLanded;

  useEffect(() => {
    const font = () => getComputedStyle(document.body).getPropertyValue('--font-body').trim() || 'sans-serif';
    const e = new WheelEngine(cv.current!, { font, onTick: () => soundRef.current && playTick(), reduceMotion: prefersReducedMotion });
    eng.current = e;
    const ro = new ResizeObserver(() => e.size());
    ro.observe(cv.current!);
    document.fonts?.ready.then(() => e.size());
    return () => { ro.disconnect(); e.destroy(); eng.current = null; };
  }, []);

  const idleKey = idleItems.join('\n');
  useEffect(() => {
    if (!target && !busy.current && !free) eng.current?.setItems(idleKey ? idleKey.split('\n') : []);
  }, [idleKey, target, free]);

  useEffect(() => {
    const e = eng.current;
    if (!e || target || !free) return;
    e.setItems(idleKey ? idleKey.split('\n') : []);
    e.spinFree(0.42);
  }, [free, target, idleKey]);

  const tid = target?.id ?? null;
  useEffect(() => {
    const e = eng.current;
    if (!e || !target || busy.current === target.id) return;
    busy.current = target.id;
    e.setItems(target.items);
    const dur = target.endAt - serverNow();
    void e.stopAt(target.index, Math.max(1, dur)).then(() => {
      if (busy.current !== target.id) return;
      busy.current = null;
      if (dur > 300) landed.current?.(); // เปิดหน้ามาตอนหมุนจบแล้ว → ไม่ต้องจุดพลุซ้ำ
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tid]);
  useEffect(() => { if (!tid) busy.current = null; }, [tid]);

  return (
    <div className={`wheel-wrap ${onTap ? 'is-tappable' : ''}`} onClick={onTap}
      {...(onTap ? { role: 'button', tabIndex: 0, 'aria-label': `${label} — แตะเพื่อหมุน`, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onTap(); } } } : {})}>
      <Pointer />
      <canvas ref={cv} className="wheel-canvas" role={onTap ? undefined : 'img'} aria-label={onTap ? undefined : label} />
    </div>
  );
}
