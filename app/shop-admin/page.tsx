'use client';

import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { countStampsToday, getShop, listCards } from '@/lib/client-api';
import { BASE } from '@/lib/base';
import type { Card, Shop } from '@/lib/types';

export default function ShopAdmin() {
  const [shopId, setShopId] = useState('');
  const [key, setKey] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [shop, setShop] = useState<Shop | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [stampsToday, setStampsToday] = useState(0);
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const id = p.get('id') || '';
    setShopId(id);
    setOrigin(window.location.origin);
    const k = p.get('key') || localStorage.getItem(`loyalty:admin:${id}`) || '';
    setKey(k);
  }, []);

  const load = useCallback(async () => {
    if (!shopId || !key) return;
    try {
      const s = await getShop(shopId);
      if (!s || s.adminKey !== key) {
        setShop(null);
        setError('مفتاح الإدارة مش صح');
        return;
      }
      setError('');
      setShop(s);
      setCards(await listCards(shopId, 12));
      setStampsToday(await countStampsToday(shopId));
      localStorage.setItem(`loyalty:admin:${shopId}`, key);
    } catch {
      setError('مش قادر أوصل للبيانات — جرب تاني');
    }
  }, [shopId, key]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const joinUrl = shopId && origin ? `${origin}${BASE}/shop/?id=${shopId}` : '';

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toDataURL(joinUrl, { width: 640, margin: 1, color: { dark: '#1F1F1F', light: '#FFFFFF' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [joinUrl]);

  function copy(text: string, label: string) {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(label);
        setTimeout(() => setCopied(''), 1600);
      },
      () => setCopied('')
    );
  }

  if (!key) {
    return (
      <main className="mx-auto w-full max-w-md px-5 py-10">
        <h1 className="text-xl font-extrabold">لوحة المحل</h1>
        <p className="mt-1 text-sm text-muted">الصق مفتاح الإدارة اللي ظهر وقت إنشاء المحل.</p>
        <div className="panel mt-5 space-y-3">
          <input className="field font-mono" value={keyInput} onChange={(e) => setKeyInput(e.target.value.trim())} placeholder="admin key" />
          <button className="btn-primary w-full" onClick={() => setKey(keyInput)}>دخول</button>
        </div>
      </main>
    );
  }

  if (error && !shop) {
    return (
      <main className="mx-auto w-full max-w-md px-5 py-10">
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>
        <a href={`${BASE}/admin/`} className="btn-ghost mt-4 w-full">رجوع</a>
      </main>
    );
  }

  if (!shop) {
    return <main className="mx-auto w-full max-w-md px-5 py-10 text-center text-muted">بنجهّز اللوحة…</main>;
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6">
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl text-2xl text-white" style={{ backgroundColor: shop.color }}>
          {shop.logo?.startsWith('http') ? <img src={shop.logo} alt="" className="h-full w-full rounded-2xl object-cover" /> : shop.logo || '🏪'}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-extrabold">{shop.name}</h1>
          <p className="text-xs text-muted">{shop.stampsRequired} ستامبات ← {shop.rewardText}</p>
        </div>
      </div>

      <section className="panel mt-5 text-center">
        <p className="text-sm font-bold">QR الكارت للزبون</p>
        {qr ? <img src={qr} alt="QR" className="mx-auto mt-3 w-[240px] rounded-2xl border border-sand" /> : <p className="mt-3 text-sm text-muted">بنجهّز الـQR…</p>}
        <p className="mt-3 break-all text-[11px] text-muted">{joinUrl}</p>
        <button className="btn-ghost mt-3 w-full" onClick={() => copy(joinUrl, 'link')}>
          {copied === 'link' ? 'اتنسخ ✓' : 'نسخ لينك الكارت'}
        </button>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3">
        <div className="panel text-center">
          <p className="text-xs text-muted">عدد الزباين</p>
          <p className="text-2xl font-extrabold">{cards.length}</p>
        </div>
        <div className="panel text-center">
          <p className="text-xs text-muted">ستامبات النهاردة</p>
          <p className="text-2xl font-extrabold">{stampsToday}</p>
        </div>
      </section>

      <section className="panel mt-4 space-y-2">
        <p className="text-sm font-bold">بيانات الموظف</p>
        <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3">
          <div>
            <p className="text-[11px] text-muted">كود المحل</p>
            <p className="font-mono text-sm font-bold">{shop.id}</p>
          </div>
          <button className="text-xs font-bold text-mint" onClick={() => copy(shop.id, 'id')}>{copied === 'id' ? 'اتنسخ ✓' : 'نسخ'}</button>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3">
          <div>
            <p className="text-[11px] text-muted">كود الموظف (PIN)</p>
            <p className="font-mono text-sm font-bold tracking-[0.3em]">{shop.pin}</p>
          </div>
          <button className="text-xs font-bold text-mint" onClick={() => copy(shop.pin, 'pin')}>{copied === 'pin' ? 'اتنسخ ✓' : 'نسخ'}</button>
        </div>
        <a href={`${BASE}/scan/?shop=${shop.id}`} className="btn-primary w-full">فتح شاشة الموظف</a>
      </section>

      <section className="mt-4">
        <h2 className="mb-2 text-sm font-bold text-muted">آخر الكروت</h2>
        <div className="space-y-2">
          {cards.length === 0 && <p className="text-sm text-muted">لسه مفيش زباين.</p>}
          {cards.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-2xl border border-sand bg-white px-4 py-3">
              <span className="font-mono text-xs">{c.code}</span>
              <span className="flex-1 text-xs text-muted">{c.stamps}/{shop.stampsRequired}</span>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-sand">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, (c.stamps / shop.stampsRequired) * 100)}%`, backgroundColor: shop.color }} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
