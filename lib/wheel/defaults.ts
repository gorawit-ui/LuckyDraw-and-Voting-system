// ข้อมูลตัวอย่าง (ไม่ใช่ข้อมูลจริง — ใช้ได้กับ demo บน Vercel)
export const DEFAULT_NAMES = ['เบนซ์ (GM)', 'พี่ทิม (CEO)', 'ป๊อป (Marketing)', 'ใบเตย (Sales)', 'กร (R&D)', 'มายด์ (Acc)', 'โอ๊ต (Production)', 'ฟ้า (HR)', 'เจ (Logistics)', 'นุ่น (QA)', 'ตั้ม (IT)', 'แพร (Design)'];
/** ของตัวอย่าง แยกชิ้นใหญ่/ชิ้นเล็ก (host แก้เองได้ในตั้งค่า) */
export const DEFAULT_GIFTS_BIG = ['หม้อทอดไร้น้ำมัน', 'ลำโพงบลูทูธ', 'เงินสด 2,000฿', 'เก้าอี้นวดมินิ', 'ชุดเครื่องนอน', 'ตุ๊กตาหมีใหญ่'];
export const DEFAULT_GIFTS_SMALL = ['บัตรสตาร์บัคส์ 1,000฿', 'เซ็ตมัทฉะพรีเมียม', 'ร่มพับอัตโนมัติ', 'กระติกเก็บความเย็น', 'หูฟังไร้สาย', 'บัตรเติมน้ำมัน 500฿'];

/** สุ่มเลข 0..n-1 ด้วย crypto (ไม่ใช้ Math.random ในการเลือกผล) — ตอนนี้ server เป็นคนสุ่ม (lib/wheel/reducer.ts) */
export function randInt(n: number) {
  const buf = new Uint32Array(1);
  const limit = Math.floor(2 ** 32 / n) * n; // ตัด modulo bias
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
}
