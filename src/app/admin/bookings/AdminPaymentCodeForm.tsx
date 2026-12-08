'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MAX_SESSIONS_PER_CODE } from '@/lib/payment';

export type PayableStudent = {
  id: string;
  name: string;
  // Unpaid classes with no live payment code, soonest first. `hadCode` marks
  // ones still pointing at an old code that was already closed.
  classes: { id: string; date: string; amount: number; hadCode: boolean }[];
  pending: { batchId: string; reference: string; amount: number; dates: string[] }[];
};

const fieldClass = 'w-full rounded border border-border bg-background px-2 py-1.5 text-sm';
const labelClass = 'block text-xs font-medium text-muted-foreground mb-1';

function ddmm(date: string): string {
  const [, mm, dd] = date.split('-');
  return `${dd}.${mm}`;
}

// Creates one payment code for a student's next N unpaid classes. It uses the
// same route as the parent's own button, so the same emails are sent.
export function AdminPaymentCodeForm({ students }: { students: PayableStudent[] }) {
  const router = useRouter();
  const [studentId, setStudentId] = useState('');
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const student = students.find((s) => s.id === studentId) ?? null;
  const max = Math.min(student?.classes.length ?? 0, MAX_SESSIONS_PER_CODE);
  const size = Math.min(Math.max(count, 1), max);
  const chosen = student?.classes.slice(0, size) ?? [];
  const total = chosen.reduce((sum, c) => sum + c.amount, 0);

  async function unlock(code: PayableStudent['pending'][number]) {
    const ok = window.confirm(
      `Cancel the pending payment ${code.reference}? Only do this if the money has not arrived.`
    );
    if (!ok) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/payment-batches/${code.batchId}/release`, { method: 'POST' });
      if (!res.ok) throw new Error('failed');
      router.refresh();
    } catch {
      setMessage({ tone: 'error', text: "Couldn't unlock. Payments with a discount code or an already-paid class can't be unlocked." });
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !student || max === 0) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/payment-batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: student.id, slotIds: chosen.map((c) => c.id) }),
      });
      if (!res.ok) throw new Error('failed');
      const data = (await res.json()) as { payment: { referenceCode: string; amount: number } };
      setMessage({
        tone: 'ok',
        text: `Code ${data.payment.referenceCode} created: ${data.payment.amount.toFixed(2)} PLN. Payment details emailed to the family and to you.`,
      });
      setCount(1);
      router.refresh();
    } catch {
      setMessage({ tone: 'error', text: "Couldn't create the code. Refresh the page and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-lg border border-border p-3">
      <h2 className="text-sm font-semibold">Create a payment code</h2>
      <p className="mb-3 text-xs text-muted-foreground">
        For booked, unpaid classes without a pending code. To redo a pending code, unlock it first.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label>
          <span className={labelClass}>Student</span>
          <select
            value={studentId}
            onChange={(e) => { setStudentId(e.target.value); setCount(1); setMessage(null); }}
            className={fieldClass}
          >
            <option value="">{students.length === 0 ? 'Nobody has unpaid classes' : 'Pick a student'}</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.classes.length} to code, {s.pending.length} pending)
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>Number of classes{student ? ` (up to ${max})` : ''}</span>
          {/* A dropdown, not a number box: a controlled number box snaps back
              to 1 when cleared, which made 2 and up hard to type on a phone. */}
          <select
            value={max > 0 ? size : ''}
            disabled={max === 0}
            onChange={(e) => setCount(Number(e.target.value))}
            className={fieldClass}
          >
            {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      {student && max > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {chosen.map((c) => ddmm(c.date)).join(', ')} · {total.toFixed(2)} PLN
        </p>
      )}
      {chosen.some((c) => c.hadCode) && (
        <p className="mt-1 text-xs text-amber-700">
          Some of these were under a code already closed. Check that no money arrived for them first.
        </p>
      )}
      {student && student.pending.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs">
          {student.pending.map((code) => (
            <li key={code.batchId} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Pending {code.reference} · {code.amount.toFixed(2)} PLN · {code.dates.map(ddmm).join(', ')}
              </span>
              <button type="button" disabled={busy} onClick={() => void unlock(code)} className="font-medium text-[#16B8A7] hover:underline disabled:opacity-50">
                Unlock
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="submit"
        disabled={max === 0 || busy}
        className="mt-3 rounded bg-black px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
      >
        {busy ? 'Creating…' : 'Create code and email it'}
      </button>
      {message && (
        <p className={`mt-2 text-xs ${message.tone === 'ok' ? 'text-green-700' : 'text-red-600'}`}>{message.text}</p>
      )}
    </form>
  );
}
