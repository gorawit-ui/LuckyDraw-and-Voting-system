'use client';
import { useCallback, useEffect, useState } from 'react';

export type AuthInfo = {
  enabled: boolean;
  user: { name: string; picture: string } | null;
  /** ชื่อในรายชื่อพนักงานที่อีเมลตรงกับบัญชีนี้ */ personId?: string | null;
  /** ลงทะเบียนในงานนี้แล้ว (เปิดจากเครื่องใหม่ก็เป็นคนเดิม) */ attendeeId?: string | null;
  eventId?: string | null;
};

export const LOGIN_ERRORS: Record<string, string> = {
  cancelled: 'ยกเลิกการเข้าสู่ระบบ — กดอีกครั้งเมื่อพร้อม',
  team: 'บัญชี Slack นี้ไม่ได้อยู่ใน workspace ของบริษัท — ใช้บัญชี Slack ที่ทำงานกับบริษัท',
  state: 'เซสชันเข้าสู่ระบบหมดอายุ — กดลองใหม่อีกครั้ง',
};

export function useAuth() {
  const [info, setInfo] = useState<AuthInfo | null>(null);
  const load = useCallback(() => {
    fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json() as Promise<AuthInfo>).then(setInfo).catch(() => setInfo({ enabled: false, user: null }));
  }, []);
  useEffect(load, [load]);
  const logout = useCallback(async () => { await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null); load(); }, [load]);
  return { info, logout };
}
