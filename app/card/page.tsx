'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { getCard, getShop } from '@/lib/client-api';
import { BASE } from '@/lib/base';
import type { Card, Shop } from '@/lib/types';

export default function CardPage() {
  const [cardId, setCardId] = useState('');
  const [card, setCard] = useState<Card | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [error, setError] = useState('');
  const [qr, setQr] = useState('');
  const [walletUrl, setWalletUrl] = useState('');
  const [flash, setFlash] = useState(false);
  const lastStamps = useRef<number | null>(null);

  useEffect(() => {
    setCardId(new URLSearchParams(window.location.search).get('id') || '');
  }, []);

  const load = useCallback(async () => {
    if (!cardId) return;
    try {
      const c = await getCard(cardId);
      if (!c) {
        setError('الكارت مش موجود');
        return;
      }
      const s = await getShop(c.shopId);
      setCard(c);
      setShop(s);
      if (lastStamps.current !== null && lastStamps.current !== c.stamps) {
        setFlash(true);
        setTimeout(() => setFlash(false), 1200);
      }
      lastStamps.current = c.stamps;
    } catch {
      /* retry next tick */
    }
  }, [cardId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    const onVis = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  useEffect(() => {
    if (!card) return;
    let alive = true;
    fetch(`${BASE}/wallet/${card.id}.json`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j?.saveUrl) setWalletUrl(j.saveUrl);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [card?.id, card?.stamps]);

  useEffect(() => {
    if (!card) return;
    QRCode.toDataURL(card.code, { width: 640, margin: 1, color: { dark: '#1F1F1F', light: '#FFFFFF' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [card?.code]);

  if (error) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-red-50 text-3xl">😕</div>
        <h1 className="text-xl font-extrabold">{error}</h1>
        <a href={`${BASE}/`} className="btn-ghost mt-4">الرئيسية</a>
      </main>
    );
  }

  if (!card || !shop) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6">
        <div className="h-72 w-full max-w-[380px] animate-pulse rounded-[32px] bg-sand/70" />
        <p className="mt-4 text-sm text-muted">بنفتح كارتك…</p>
      </main>
    );
  }

  const required = shop.stampsRequired;
  const ready = card.stamps >= required;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center px-4 py-6">
      <div className={`w-full max-w-[380px] overflow-hidden rounded-[32px] bg-white shadow-lg transition-transform duration-300 ${flash ? 'scale-[1.015]' : 'scale-100'}`}>
        <div className="px-5 pb-5 pt-5 text-white" style={{ backgroundColor: shop.color }}>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-2xl">
              {shop.logo?.startsWith('http') ? <img src={shop.logo} alt="" className="h-full w-full rounded-2xl object-cover" /> : shop.logo || '🏪'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold opacity-80">كارت الولاء</p>
              <p className="truncate text-lg font-extrabold leading-tight">{shop.name}</p>
            </div>
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold">{card.stamps}/{required}</span>
          </div>
          <p className="mt-4 text-xs opacity-85">اجمع {required} ستامبات وخد</p>
          <p className="text-xl font-extrabold leading-snug">{shop.rewardText}</p>
        </div>

        <div className="px-5 py-5">
          <div className="grid grid-cols-3 gap-2.5">
            {Array.from({ length: required }).map((_, i) => {
              const filled = i < card.stamps;
              return (
                <div
                  key={i}
                  className="flex h-[60px] items-center justify-center rounded-2xl text-lg font-extrabold transition"
                  style={filled ? { backgroundColor: shop.color, color: '#fff' } : { border: '2px dashed #E7DCC8', color: '#B7AE9C' }}
                >
                  {filled ? '✓' : i + 1}
                </div>
              );
            })}
          </div>

          {ready && (
            <div className="mt-4 rounded-2xl bg-mint/10 px-4 py-3 text-center">
              <p className="text-sm font-extrabold text-mint">مكافأتك جاهزة 🎉</p>
              <p className="text-xs text-muted">ورّي الشاشة للموظف عشان يستخدمها.</p>
            </div>
          )}

          <div className="mt-5 rounded-2xl border border-sand p-4 text-center">
            <p className="text-[11px] text-muted">كود الكارت (الموظف بيقرأه)</p>
            {qr && <img src={qr} alt="QR" className="mx-auto mt-2 w-[180px]" />}
            <p className="mt-2 font-mono text-lg font-extrabold tracking-[0.2em]">{card.code}</p>
          </div>
          <a
            href={walletUrl || '#'}
            className={`mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 font-bold text-white transition ${
              walletUrl ? 'bg-black active:scale-[0.98]' : 'pointer-events-none bg-black/30'
            }`}
            aria-disabled={!walletUrl}
          >
            <span className="text-lg">🅶</span> أضف لمحفظة جوجل
          </a>
          {!walletUrl && (
            <p className="mt-2 text-center text-[11px] text-muted">بيتجهّز للتحميل… هيظهر خلال دقايق</p>
          )}
          <p className="mt-3 text-center text-[11px] text-muted">بيتحدث لوحده كل ٥ ثواني</p>
        </div>
      </div>
    </main>
  );
}
