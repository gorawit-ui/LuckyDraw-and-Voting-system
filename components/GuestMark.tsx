'use client';
import { useEffect } from 'react';
import { guestSession } from '@/lib/event/store';

/** เข้ามาจากการสแกน QR (?from=qr) → จำเครื่องนี้เป็นมุมมองพนักงาน แล้วเอา ?from ออกจาก URL */
export default function GuestMark() {
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get('from') !== 'qr') return;
    guestSession.set(true);
    u.searchParams.delete('from');
    window.history.replaceState(null, '', u.pathname + u.search + u.hash);
  }, []);
  return null;
}
