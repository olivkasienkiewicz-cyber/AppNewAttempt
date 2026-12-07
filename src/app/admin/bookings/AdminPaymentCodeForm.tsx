'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MAX_SESSIONS_PER_CODE } from '@/lib/payment';

export type PayableStudent = {
  id: string;
  name: string;
  // Unpaid classes that have no payment code yet, soonest first.
  classes: { id: string; date: string; amount: number }[];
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !student) return;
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
      setStudentId('');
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
        For booked, unpaid classes without a code. If a class already has one, use Unlock payment below first.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label>
          <span className={labelClass}>Student</span>
          <select
            value={studentId}
            onChange={(e) => { setStudentId(e.target.value); setCount(1); setMessage(null); }}
            className={fieldClass}
          >
            <option value="">{students.length === 0 ? 'Nobody has classes without a code' : 'Pick a student'}</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.classes.length})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>Number of classes{student ? ` (up to ${max})` : ''}</span>
          <input
            type="number"
            min={1}
            max={max || 1}
            value={student ? size : ''}
            disabled={!student}
            onChange={(e) => setCount(Math.floor(Number(e.target.value)) || 1)}
            className={fieldClass}
          />
        </label>
      </div>
      {student && (
        <p className="mt-2 text-xs text-muted-foreground">
          {chosen.map((c) => ddmm(c.date)).join(', ')} · {total.toFixed(2)} PLN
        </p>
      )}
      <button
        type="submit"
        disabled={!student || busy}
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
