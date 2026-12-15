import type { Contestant } from '@/lib/vote/types';

/** รูปชุด 4:5 — รูปโปรไฟล์ Slack (ทีม 2–4 คนรวมกรอบเดียว) · ไม่มีรูปใช้ emoji บนพื้นสีประจำตัว */
export default function ContestantArt({ c, className = '' }: { c: Pick<Contestant, 'photo' | 'emoji' | 'hue' | 'name'> & { photos?: string[] }; className?: string }) {
  const ph = c.photo ? [c.photo] : (c.photos ?? []);
  const shown = ph.slice(0, 4);
  const more = ph.length - shown.length;
  return (
    <div className={`c-art ${className}`} style={{ background: `hsl(${c.hue} 75% 62%)` }}>
      {shown.length
        ? (
          <div className={`c-collage n${shown.length}`} role="img" aria-label={`รูปของ ${c.name}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {shown.map((u, i) => <img key={i} src={u} alt="" referrerPolicy="no-referrer" />)}
            {more > 0 && <b className="c-more">+{more}</b>}
          </div>
        )
        : <span aria-hidden>{c.emoji}</span>}
    </div>
  );
}
