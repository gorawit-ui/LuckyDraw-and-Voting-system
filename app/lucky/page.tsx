import LuckyCards from '@/components/LuckyCards';

export const metadata = { title: 'Lucky Zone' };

export default function LuckyHub() {
  return (
    <main className="container py-5">
      <h1 className="display-pop text-center mb-5" style={{ fontSize: 'clamp(2.5rem, 8vw, 4.5rem)' }}>🎡 LUCKY ZONE</h1>
      <LuckyCards />
    </main>
  );
}
