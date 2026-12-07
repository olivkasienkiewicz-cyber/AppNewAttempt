'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { createPaymentBatch, refreshState, type Slot } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { amountForSlot, BANK_DETAILS, MAX_SESSIONS_PER_CODE } from '@/lib/payment';

export type PendingCode = {
  id: string;
  referenceCode: string;
  amount: number;
  currency: string;
  dates: string[];
  cancellable: boolean;
};

// Loads the payment codes still awaiting confirmation. `pending` is null while
// loading, so a session is never offered for payment before we know whether
// it already has a live code.
export function usePendingCodes(ownerId: string | null, slots: Slot[]) {
  // Changes whenever these sessions change, so the list is re-fetched.
  const key = `${ownerId}|${slots.map((s) => `${s.id}:${s.paymentStatus}:${s.paymentBatchId}`).join('|')}`;
  const [loaded, setLoaded] = useState<{ key: string; list: PendingCode[] } | null>(null);

  useEffect(() => {
    if (!ownerId) return;
    let ignore = false;
    fetch(`/api/payment-batches?studentId=${ownerId}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((list: PendingCode[]) => { if (!ignore) setLoaded({ key, list }); })
      .catch(() => {});
    return () => { ignore = true; };
  }, [ownerId, key]);

  const pending = loaded && loaded.key === key ? loaded.list : null;
  // A session with an old, already closed code does not count as "in a code".
  const hasLiveCode = (s: Slot) =>
    !!s.paymentBatchId && (pending === null || pending.some((p) => p.id === s.paymentBatchId));

  return { pending, hasLiveCode };
}

function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

type Created = { referenceCode: string; amount: number; currency: string; discountApplied?: boolean; discountCode?: string | null };

const BankDetails = () => (
  <>
    <p><span className="text-muted-foreground">Account holder: </span>{BANK_DETAILS.accountHolder}</p>
    <p><span className="text-muted-foreground">IBAN: </span>{BANK_DETAILS.iban}</p>
    <p><span className="text-muted-foreground">Bank: </span>{BANK_DETAILS.bankName}</p>
  </>
);

// Used by both the parent and the student pages: pick how many upcoming
// sessions to pay for, get a code, and see or cancel codes still pending.
export function PaymentCodes({
  ownerId,
  slots,
  pending,
  hasLiveCode,
}: {
  ownerId: string;
  slots: Slot[]; // upcoming booked sessions, soonest first
  pending: PendingCode[] | null;
  hasLiveCode: (s: Slot) => boolean;
}) {
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [discountCode, setDiscountCode] = useState('');
  const [discountError, setDiscountError] = useState<string | null>(null);

  const eligible = pending === null ? [] : slots.filter((s) => s.paymentStatus === 'unpaid' && !hasLiveCode(s));
  const max = Math.min(eligible.length, MAX_SESSIONS_PER_CODE);
  const size = Math.min(Math.max(count, 1), max);
  const chosen = eligible.slice(0, size);
  const total = chosen.reduce((sum, s) => sum + (s.amount ?? amountForSlot(s.durationMinutes, s.subject)), 0);

  const create = async () => {
    setBusy(true);
    setDiscountError(null);
    try {
      const result = await createPaymentBatch(chosen.map((s) => s.id), ownerId, discountCode.trim() || undefined);
      setCreated(result.payment);
      setDiscountCode('');
      await refreshState();
    } catch (err) {
      const messages: Record<string, string> = {
        discount_code_not_found: "That code isn't valid.",
        discount_code_already_used: 'That code has already been used.',
        discount_code_not_valid_for_batches: "That code can't be used on combined payments.",
        discount_code_own_referral: "You can't use your own referral code.",
        discount_code_new_students_only: 'Referral codes are for new students only.',
        discount_code_expired: 'That code has expired.',
      };
      const errorCode = (err as { body?: { error?: string } })?.body?.error;
      if (errorCode && messages[errorCode]) setDiscountError(messages[errorCode]);
      else toast.error("Couldn't create the payment — try again.");
    } finally {
      setBusy(false);
    }
  };

  const cancelCode = async (code: PendingCode) => {
    const ok = window.confirm(
      `Cancel code ${code.referenceCode}? Only continue if you have NOT sent this transfer. You can then create a new code.`
    );
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/payment-batches/${code.id}/release`, { method: 'POST' });
      if (!res.ok) { toast.error("Couldn't cancel that code — please contact us."); return; }
      toast.success('Payment code cancelled');
      await refreshState();
    } catch {
      toast.error("Couldn't reach the server.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {eligible.length > 0 && (
        <div className="mb-4 rounded-lg border border-border bg-muted/30 px-4 py-3">
          <p className="mb-2 text-sm text-muted-foreground">
            How many sessions do you want to pay for? (up to {max})
          </p>
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="outline"
              className="h-11 w-11 sm:h-8 sm:w-8"
              aria-label="One session fewer"
              disabled={size <= 1 || busy}
              onClick={() => setCount(size - 1)}
            >
              −
            </Button>
            <span className="min-w-6 text-center text-base font-medium text-foreground" aria-live="polite">{size}</span>
            <Button
              size="sm"
              variant="outline"
              className="h-11 w-11 sm:h-8 sm:w-8"
              aria-label="One session more"
              disabled={size >= max || busy}
              onClick={() => setCount(size + 1)}
            >
              +
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {chosen.map((s) => dayLabel(s.date)).join(', ')} · {total} PLN before any discount
          </p>
          {chosen.some((s) => s.paymentBatchId) && (
            <p className="mt-1 text-xs text-warning">
              If you have already sent a transfer for any of these dates, please contact us instead of paying again.
            </p>
          )}
          <Input
            type="text"
            value={discountCode}
            onChange={(e) => { setDiscountCode(e.target.value); if (discountError) setDiscountError(null); }}
            placeholder="Discount code (optional)"
            className="mt-3 h-11 text-base sm:h-9 sm:text-sm"
          />
          {discountError && <p className="mt-1 text-xs text-destructive">{discountError}</p>}
          <Button size="sm" className="mt-3 h-11 w-full sm:h-8" disabled={busy} onClick={() => void create()}>
            {busy ? 'Please wait…' : 'Get payment code'}
          </Button>
        </div>
      )}

      {pending && pending.length > 0 && (
        <div className="mb-4 rounded-lg border border-border px-4 py-3">
          <p className="text-sm font-medium text-foreground">Payments awaiting confirmation</p>
          <p className="mt-1 text-xs text-muted-foreground">
            If you&apos;ve already sent a transfer, there&apos;s nothing else to do. We confirm payments by hand.
          </p>
          <ul className="mt-2 space-y-2">
            {pending.map((code) => (
              <li key={code.id} className="space-y-1 break-words rounded-md border border-border p-3 text-xs">
                <p><span className="text-muted-foreground">Reference: </span>{code.referenceCode}</p>
                <p><span className="text-muted-foreground">Amount: </span>{code.amount} {code.currency}</p>
                <p><span className="text-muted-foreground">Sessions: </span>{code.dates.join(', ')}</p>
                {code.cancellable && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void cancelCode(code)}
                    className="py-2 font-medium text-[#16B8A7] hover:underline disabled:opacity-50 sm:py-0"
                  >
                    Cancel this code and choose again
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-2 space-y-1 text-xs"><BankDetails /></div>
        </div>
      )}

      {created && (
        <div className="fixed inset-0 z-50 flex overflow-y-auto bg-black/40 px-4 py-6">
          <div className="m-auto w-full max-w-sm rounded-xl bg-background p-6 shadow-xl">
            <h2 className="font-display text-2xl text-foreground">Payment created</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Please transfer payment using the details below to cover the selected sessions.
            </p>
            {created.discountApplied && (
              <p className="mt-2 text-sm text-[#16B8A7]">Discount code {created.discountCode} applied!</p>
            )}
            <div className="mt-4 space-y-2 break-words rounded-lg border border-border p-4 text-sm">
              <p><span className="text-muted-foreground">Reference: </span>{created.referenceCode}</p>
              <p><span className="text-muted-foreground">Amount: </span>{created.amount} {created.currency}</p>
              <BankDetails />
            </div>
            <Button className="mt-6 w-full" onClick={() => setCreated(null)}>Done</Button>
          </div>
        </div>
      )}
    </>
  );
}
