'use client';

import { useEffect, useState } from 'react';
import { createShop, InputError } from '@/lib/client-api';
import { BASE } from '@/lib/base';

const COLORS = ['#1F1F1F', '#2E9E7E', '#8B5E3C', '#B4457A', '#2F6FB0', '#C08A2E'];

type Saved = { id: string; name: string; adminKey: string; color: string; logo: string };

export default function AdminCreate() {
  const [name, setName] = useState('');
  const [logo, setLogo] = useState('🏋️');
  const [color, setColor] = useState(COLORS[0]);
  const [stampsRequired, setStamps] = useState(8);
  const [rewardText, setReward] = useState('زيارة مجانية بعد ٨ زيارات');
  const [pin, setPin] = useState('1234');
  const [saved, setSaved] = useState<Saved[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('loyalty:shops');
      if (raw) setSaved(JSON.parse(raw));
    } catch {}
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const shop = await createShop({ name, logo, color, stampsRequired, rewardText, pin });
      const entry: Saved = { id: shop.id, name: shop.name, adminKey: shop.adminKey, color: shop.color, logo: shop.logo };
      const next = [entry, ...saved.filter((s) => s.id !== shop.id)];
      localStorage.setItem('loyalty:shops', JSON.stringify(next));
      localStorage.setItem(`loyalty:admin:${shop.id}`, shop.adminKey);
      window.location.href = `${BASE}/shop-admin/?id=${shop.id}&key=${shop.adminKey}`;
    } catch (err: any) {
      setError(err instanceof InputError ? err.message : 'حصل خطأ — جرب تاني');
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 py-8">
      <a href={`${BASE}/`} className="text-sm text-muted">
        ‹ الرئيسية
      </a>
      <h1 className="mt-3 text-2xl font-extrabold">محل جديد</h1>
      <p className="mt-1 text-sm text-muted">املأ البيانات، وهتطلع لك صفحة فيها QR الكارت وكود الموظف.</p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label className="label">اسم المحل</label>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: بودي جيم" required />
        </div>
        <div className="grid grid-cols-[88px_1fr] gap-3">
          <div>
            <label className="label">اللوجو</label>
            <div className="flex h-[50px] items-center justify-center rounded-2xl border border-sand bg-white text-2xl" style={{ borderColor: color }}>
              {logo.startsWith('http') ? <img src={logo} alt="" className="h-9 w-9 object-cover" /> : <span>{logo || '🏪'}</span>}
            </div>
          </div>
          <div>
            <label className="label">إيموجي أو رابط صورة</label>
            <input className="field" value={logo} onChange={(e) => setLogo(e.target.value)} placeholder="🏋️" />
          </div>
        </div>
        <div>
          <label className="label">لون الكارت</label>
          <div className="flex items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={c}
                className={`h-9 w-9 rounded-full ${color === c ? 'ring-2 ring-ink ring-offset-2 ring-offset-cream' : ''}`}
                style={{ backgroundColor: c }}
              />
            ))}
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-9 rounded-full border border-sand bg-white p-1" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">عدد الستامبات</label>
            <select className="field" value={stampsRequired} onChange={(e) => setStamps(Number(e.target.value))}>
              {[4, 5, 6, 7, 8, 10, 12].map((n) => (
                <option key={n} value={n}>{n} ستامبات</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">كود الموظف (PIN)</label>
            <input className="field tracking-[0.3em]" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" required />
          </div>
        </div>
        <div>
          <label className="label">نص المكافأة</label>
          <input className="field" value={rewardText} onChange={(e) => setReward(e.target.value)} required />
        </div>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'بنجهّز المحل…' : 'إنشاء المحل'}</button>
      </form>

      {saved.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-bold text-muted">محلاتك على الجهاز ده</h2>
          <div className="space-y-2">
            {saved.map((s) => (
              <a key={s.id} href={`${BASE}/shop-admin/?id=${s.id}`} className="flex items-center gap-3 rounded-2xl border border-sand bg-white px-4 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl text-lg text-white" style={{ backgroundColor: s.color }}>
                  {s.logo?.startsWith('http') ? '🏪' : s.logo || '🏪'}
                </span>
                <span className="flex-1 font-semibold">{s.name}</span>
                <span className="text-muted">‹</span>
              </a>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
