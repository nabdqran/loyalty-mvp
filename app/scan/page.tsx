'use client';

import { useEffect, useRef, useState } from 'react';
import { getShop, redeemReward, stampCard } from '@/lib/client-api';
import { BASE } from '@/lib/base';
import type { Card, Shop } from '@/lib/types';

type Phase = 'login' | 'ready' | 'result';

export default function ScanPage() {
  const [shopId, setShopId] = useState('');
  const [pin, setPin] = useState('');
  const [shop, setShop] = useState<Shop | null>(null);
  const [phase, setPhase] = useState<Phase>('login');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Card | null>(null);
  const [camOn, setCamOn] = useState(false);
  const scannerRef = useRef<any>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('shop');
    if (p) setShopId(p);
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const s = await getShop(shopId.trim());
      if (!s) setError('كود المحل مش صح');
      else if (s.pin !== pin.trim()) setError('الـPIN مش صح');
      else {
        setShop(s);
        setPhase('ready');
      }
    } catch {
      setError('مش قادر أوصل للبيانات');
    }
    setBusy(false);
  }

  async function submitCode(raw?: string) {
    const value = (raw ?? code).trim().toUpperCase();
    if (!value || !shop) return;
    setBusy(true);
    setError('');
    try {
      const r = await stampCard({ shopId: shop.id, pin: shop.pin, code: value });
      if (r.status === 'stamped') {
        setLast(r.card);
        setMsg(`تم ✓ الستامبة ${r.card.stamps}/${shop.stampsRequired}`);
        setPhase('result');
      } else if (r.status === 'reward_ready') {
        setLast(r.card);
        setMsg(r.justCompleted ? 'المكافأة جاهزة 🎉' : 'المكافأة كانت جاهزة بالفعل');
        setPhase('result');
      } else if (r.status === 'card_not_found') setError('كود الكارت مش موجود');
      else if (r.status === 'wrong_shop') setError('الكارت ده لمحل تاني');
      else setError('حصل خطأ — جرب تاني');
    } catch {
      setError('حصل خطأ — جرب تاني');
    }
    setBusy(false);
  }

  async function redeem() {
    if (!last || !shop) return;
    setBusy(true);
    try {
      const r = await redeemReward({ shopId: shop.id, pin: shop.pin, code: last.code });
      if (r.status === 'redeemed') {
        setMsg('اتستخدمت المكافأة ✓ الكارت رجع صفر');
        setLast(r.card);
      } else setError('مش قادر أستخدم المكافأة');
    } catch {
      setError('حصل خطأ — جرب تاني');
    }
    setBusy(false);
  }

  async function toggleCam() {
    if (camOn) {
      try {
        await scannerRef.current?.stop();
        await scannerRef.current?.clear();
      } catch {}
      scannerRef.current = null;
      setCamOn(false);
      return;
    }
    try {
      const mod: any = await import('html5-qrcode');
      const Html5Qrcode = mod.Html5Qrcode || mod.default?.Html5Qrcode;
      const inst = new Html5Qrcode('qr-reader');
      scannerRef.current = inst;
      setCamOn(true);
      await inst.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: 250 },
        (text: string) => {
          inst.stop().catch(() => {});
          scannerRef.current = null;
          setCamOn(false);
          submitCode(text);
        },
        () => {}
      );
    } catch {
      setError('الكاميرا مش متاحة — استخدم الإدخال اليدوي');
      setCamOn(false);
    }
  }

  if (phase === 'login') {
    return (
      <main className="mx-auto w-full max-w-md px-5 py-10">
        <a href={`${BASE}/`} className="text-sm text-muted">‹ الرئيسية</a>
        <h1 className="mt-3 text-2xl font-extrabold">شاشة الموظف</h1>
        <form onSubmit={login} className="panel mt-5 space-y-3">
          <div>
            <label className="label">كود المحل</label>
            <input className="field font-mono" value={shopId} onChange={(e) => setShopId(e.target.value)} placeholder="sh_..." required />
          </div>
          <div>
            <label className="label">كود الموظف (PIN)</label>
            <input className="field tracking-[0.3em]" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" required />
          </div>
          {error && <p className="text-sm font-semibold text-red-700">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'بنتحقق…' : 'دخول'}</button>
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">{shop?.name}</h1>
        <span className="text-xs text-muted">{shop?.stampsRequired} ستامبات</span>
      </div>

      {phase === 'ready' && (
        <>
          <div className="panel mt-4 space-y-3">
            <label className="label">كود الكارت (إدخال يدوي)</label>
            <input
              className="field font-mono text-lg tracking-[0.2em]"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCD2345"
              autoFocus
            />
            <button className="btn-primary w-full" onClick={() => submitCode()} disabled={busy}>
              {busy ? 'بنسجّل…' : 'زوّد ستامبة'}
            </button>
            <button className="btn-ghost w-full" onClick={toggleCam} type="button">
              {camOn ? 'اقفل الكاميرا' : 'استخدم الكاميرا'}
            </button>
            <div id="qr-reader" className="overflow-hidden rounded-3xl" />
            {error && <p className="text-sm font-semibold text-red-700">{error}</p>}
          </div>
        </>
      )}

      {phase === 'result' && (
        <div className="panel mt-4 text-center">
          <p className="text-2xl font-extrabold">{msg}</p>
          {last && (
            <p className="mt-2 text-sm text-muted">
              {last.code} — {last.stamps}/{shop?.stampsRequired}
            </p>
          )}
          {last && last.stamps >= (shop?.stampsRequired ?? 0) && (
            <button className="btn-primary mt-4 w-full" onClick={redeem} disabled={busy}>
              استخدمت المكافأة
            </button>
          )}
          <button
            className="btn-ghost mt-3 w-full"
            onClick={() => {
              setCode('');
              setMsg('');
              setError('');
              setPhase('ready');
            }}
          >
            كارت تاني
          </button>
        </div>
      )}
    </main>
  );
}
