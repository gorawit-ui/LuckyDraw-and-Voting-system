'use client';
import Link from 'next/link';
import { useEvent } from '@/lib/event/store';
import { zones } from '@/lib/site';

/** การ์ดเกมในหน้า Lucky Zone — วงล้อเป็นของ host (ถือ iPad) พนักงานทั่วไปเห็นเฉพาะตู้กาชาปอง */
export default function LuckyCards() {
  const { showAll: isHost } = useEvent();
  const z = zones.find((x) => x.key === 'lucky')!;
  return (
    <div className="row g-4 justify-content-center">
      {z.links.filter((l) => l.mascot && (isHost || l.group === 'guest')).map((l) => (
        <div key={l.href} className="col-12 col-md-6 col-lg-5">
          <Link href={l.href} className="snack-pack pack-lucky">
            <div className="pack-body text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {l.mascot && <img src={l.mascot} alt="" className="pack-mascot" width={720} height={720} />}
              <div className="pack-title mt-2"><i className={`bi ${l.icon} me-2`} />{l.label}</div>
              <p className="mb-0 fw-semibold">{l.note}</p>
            </div>
            <div className="pack-foot"><span>เริ่มเลย</span><i className="bi bi-play-circle-fill fs-3" /></div>
          </Link>
        </div>
      ))}
    </div>
  );
}
