'use client';
import Link from 'next/link';
import { useEvent } from '@/lib/event/store';
import type { ZoneLink } from '@/lib/site';

/** ทางลัดใต้ซองเกม — พนักงานทั่วไปเห็นเฉพาะหน้ามือถือ (จอเวที/หลังบ้านเฉพาะ host) */
export default function ZoneChips({ links }: { links: ZoneLink[] }) {
  const { showAll: isHost } = useEvent();
  return (
    <div className="d-flex flex-wrap gap-2 mt-3">
      {links.filter((l) => isHost || l.group === 'guest').map((l) => (
        <Link key={l.href} href={l.href} className="chip-pop text-decoration-none text-reset"><i className={`bi ${l.icon}`} />{l.label}</Link>
      ))}
    </div>
  );
}
