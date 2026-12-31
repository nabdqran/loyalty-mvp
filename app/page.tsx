'use client';

import { BASE } from '@/lib/base';

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-md px-5 py-10">
      <h1 className="text-3xl font-extrabold">كروت الولاء</h1>
      <p className="mt-2 text-sm text-muted">
        التاجر بيعمل كارت، الزبون بيضيفه من QR من غير تسجيل، والموظف بيزوّد الستامبات لحد المكافأة.
      </p>
      <div className="mt-8 space-y-3">
        <a href={`${BASE}/admin/`} className="btn-primary w-full">
          أنا تاجر — أعمل محل جديد
        </a>
        <a href={`${BASE}/scan/`} className="btn-ghost w-full">
          أنا موظف — أزوّد ستامبة
        </a>
      </div>
    </main>
  );
}
