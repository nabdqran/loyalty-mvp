'use client';

import { useEffect, useState } from 'react';
import { createCardForShop, getShop } from '@/lib/client-api';
import { BASE } from '@/lib/base';
import type { Shop } from '@/lib/types';

const CARD_MESSAGE = 'معدي من برا كدا ليه ادخل خدلك تمرينه يعم';

export default function Join() {
  const [shopId, setShopId] = useState('');
  const [shop, setShop] = useState<Shop | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id') || '';
    setShopId(id);
    if (!id) {
      setError('لينك المحل ناقص');
      return;
    }
    getShop(id).then((s) => {
      if (!s) setError('المحل مش موجود');
      else setShop(s);
    }).catch(() => setError('مش قادر أوصل للبيانات'));
  }, []);

  async function join() {
    setBusy(true);
    try {
      const existing = localStorage.getItem(`loyalty:card:${shopId}`);
      if (existing) {
        window.location.href = `${BASE}/card/?id=${existing}`;
        return;
      }
      const card = await createCardForShop(shopId);
      localStorage.setItem(`loyalty:card:${shopId}`, card.id);
      window.location.href = `${BASE}/card/?id=${card.id}`;
    } catch {
      setError('مش قادر أعمل الكارت — جرب تاني');
      setBusy(false);
    }
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-red-50 text-3xl">😕</div>
        <h1 className="text-xl font-extrabold">{error}</h1>
      </main>
    );
  }

  if (!shop) {
    return <main className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center px-6 text-muted">بنفتح المحل…</main>;
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl text-4xl text-white" style={{ backgroundColor: shop.color }}>
        {shop.logo?.startsWith('http') ? <img src={shop.logo} alt="" className="h-full w-full rounded-3xl object-cover" /> : shop.logo || '🏪'}
      </div>
      <h1 className="mt-4 text-2xl font-extrabold">{shop.name}</h1>
      <p dir="rtl" className="mt-2 text-lg font-bold leading-relaxed">{CARD_MESSAGE}</p>
      <button className="btn-primary mt-6 w-full" onClick={join} disabled={busy}>
        {busy ? 'بنعمل كارتك…' : 'اعمل كارت الولاء بتاعي'}
      </button>
      <p className="mt-3 text-[11px] text-muted">من غير تسجيل ومن غير أبليكيشن — الكارت بيفضل على المتصفح ده.</p>
    </main>
  );
}
