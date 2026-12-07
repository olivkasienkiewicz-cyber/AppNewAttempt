'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { toast } from 'sonner';
import { MessageCircle } from 'lucide-react';
import { useAppState, refreshState, type Slot } from '@/lib/store';
import { useHasHydrated } from '@/hooks/use-has-hydrated';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/brand/page-header';
import { MobileTabBar } from '@/components/brand/mobile-tab-bar';
import { EmptyState } from '@/components/brand/empty-state';
import { referenceCodeForSlot, amountForSlot, BANK_DETAILS } from '@/lib/payment';
import { PaymentCodes, usePendingCodes } from '@/components/payment-codes';

function startDateTime(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}
function formatDayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function ParentDashboardPage() {
  const hydrated = useHasHydrated();
  const state = useAppState();
  const router = useRouter();
  const currentUser = state.currentUserId ? state.users[state.currentUserId] : null;

  const linkedStudent = useMemo(() => {
    if (!currentUser) return null;
    return Object.values(state.users).find((u) => u.role === 'student' && u.parentId === currentUser.id) ?? null;
  }, [state.users, currentUser]);

  const effectiveBookingOwnerId = linkedStudent?.id ?? currentUser?.id ?? null;
  const bookingOwnerName = linkedStudent?.name ?? currentUser?.name ?? 'Your';

  const bookings = useMemo<Slot[]>(() => {
    if (!effectiveBookingOwnerId) return [];
    const now = new Date();
    return Object.values(state.slots)
      .filter((s) => s.status === 'booked' && s.bookedByStudentId === effectiveBookingOwnerId)
      .filter((s) => startDateTime(s.date, s.startTime).getTime() > now.getTime())
      .sort((a, b) => a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date));
  }, [state.slots, effectiveBookingOwnerId]);

  const { pending, hasLiveCode } = usePendingCodes(effectiveBookingOwnerId, bookings);

  const [cancelTarget, setCancelTarget] = useState<Slot | null>(null);
  const [moveTarget, setMoveTarget] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [revealedId, setRevealedId] = useState<string | null>(null);

  const moveOptions = useMemo<Slot[]>(() => {
    if (!moveTarget) return [];
    const now = new Date();
    return Object.values(state.slots)
      .filter((s) => s.tutorId === moveTarget.tutorId && s.status === 'free' && s.id !== moveTarget.id)
      .filter((s) => startDateTime(s.date, s.startTime).getTime() > now.getTime())
      .sort((a, b) => a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date));
  }, [moveTarget, state.slots]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/slots/${cancelTarget.id}/cancel`, { method: 'POST' });
      if (!res.ok) { toast.error("Couldn't cancel that session — try again."); return; }
      toast.success('Session cancelled');
      await refreshState();
    } catch {
      toast.error("Couldn't reach the server.");
    } finally {
      setBusy(false);
      setCancelTarget(null);
    }
  };

  const confirmMove = async (newSlotId: string) => {
    if (!moveTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/slots/${moveTarget.id}/reschedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newSlotId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if ((data as { error?: string })?.error === 'new_slot_taken') {
          toast.error('That time was just taken — pick another.');
        } else {
          toast.error("Couldn't move that session — try again.");
        }
        return;
      }
      toast.success('Session moved');
      await refreshState();
    } catch {
      toast.error("Couldn't reach the server.");
    } finally {
      setBusy(false);
      setMoveTarget(null);
    }
  };

  const handleSwitchAccount = () => { void signOut({ callbackUrl: '/' }); };

  const header = (
    <PageHeader>
      <Button variant="ghost" onClick={() => router.push('/student')} className="h-10">Book a session</Button>
      <Button variant="ghost" onClick={() => router.push('/checks')} className="h-10">Work checks</Button>
      <Button variant="ghost" onClick={() => router.push('/referrals')} className="h-10">Refer a friend</Button>
      <Button variant="ghost" onClick={() => router.push('/messages')} className="h-10 max-sm:hidden">Messages</Button>
      <Button variant="ghost" onClick={() => router.push('/account')} className="h-10">Account</Button>
      <Button variant="ghost" onClick={handleSwitchAccount} className="h-10">Switch account</Button>
    </PageHeader>
  );

  if (!hydrated || !state.dataLoaded) {
    return (
      <main className="mx-auto max-w-2xl px-4 pt-8 pb-12 sm:px-6">
        {header}
        <p className="text-sm text-muted-foreground">Loading…</p>
      </main>
    );
  }
  if (!currentUser || currentUser.role !== 'parent') {
    return <div className="p-6">This page is for linked parents.</div>;
  }

  return (
    <main className="mx-auto max-w-2xl px-4 pt-8 pb-28 sm:px-6 sm:pb-12">
      {header}

      <div className="mb-8 space-y-1">
        <p className="eyebrow">{bookingOwnerName}&apos;s sessions</p>
        <h1 className="font-display text-3xl text-foreground sm:text-4xl">Bookings &amp; payments</h1>
        {!linkedStudent && (
          <p className="text-sm text-muted-foreground">
            No student is linked to your account yet — sessions booked under your own account show up here.
          </p>
        )}
      </div>

      {effectiveBookingOwnerId && (
        <PaymentCodes ownerId={effectiveBookingOwnerId} slots={bookings} pending={pending} hasLiveCode={hasLiveCode} />
      )}

      {bookings.length === 0 ? (
        <EmptyState>No upcoming sessions booked yet.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {bookings.map((slot) => {
            const tutor = state.users[slot.tutorId];
            const isRevealed = revealedId === slot.id;
            const displayAmount = slot.amount ?? amountForSlot(slot.durationMinutes, slot.subject);
            return (
              <li key={slot.id} className="rounded-lg border border-border px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {formatDayLabel(slot.date)} · {slot.startTime}
                    </p>
                    <p className="text-xs text-muted-foreground">{tutor?.name ?? 'Tutor'}</p>
                    {slot.subject && <p className="text-xs text-muted-foreground">{slot.subject}</p>}
                    {slot.meetingUrl && <a href={slot.meetingUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-medium text-[#16B8A7] hover:underline">Join class link</a>}
                  </div>
                  {tutor && (
                    <button
                      type="button"
                      onClick={() => router.push(`/messages/${tutor.id}`)}
                      aria-label={`Message ${tutor.name}`}
                      className="shrink-0 rounded-full border border-border p-3 text-muted-foreground hover:border-[#16B8A7] hover:text-[#16B8A7] sm:p-2"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs">
                  {slot.paymentStatus === 'paid' ? (
                    <span className="text-success">Paid</span>
                  ) : hasLiveCode(slot) ? (
                    <span className="text-muted-foreground">Included in a payment awaiting confirmation</span>
                  ) : (
                    <span className="text-warning">Unpaid</span>
                  )}
                </p>

                {slot.paymentStatus === 'unpaid' && !hasLiveCode(slot) && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setRevealedId(isRevealed ? null : slot.id)}
                      className="py-2 text-xs font-medium text-[#16B8A7] hover:underline sm:py-0"
                    >
                      {isRevealed ? 'Hide payment details' : 'View payment details'}
                    </button>
                    {isRevealed && (
                      <div className="mt-2 space-y-1 rounded-md border border-border p-3 text-xs">
                        <p><span className="text-muted-foreground">Reference: </span>{referenceCodeForSlot(slot.id)}</p>
                        <p><span className="text-muted-foreground">Amount: </span>{displayAmount} PLN</p>
                        <p><span className="text-muted-foreground">Account holder: </span>{BANK_DETAILS.accountHolder}</p>
                        <p><span className="text-muted-foreground">IBAN: </span>{BANK_DETAILS.iban}</p>
                        <p><span className="text-muted-foreground">Bank: </span>{BANK_DETAILS.bankName}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <Button variant="outline" size="sm" className="h-11 sm:h-7" onClick={() => setMoveTarget(slot)}>Move</Button>
                  <Button variant="ghost" size="sm" className="h-11 sm:h-7" onClick={() => setCancelTarget(slot)}>Cancel</Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex overflow-y-auto bg-black/40 px-4 py-6" role="dialog" aria-modal="true">
          <div className="m-auto w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-lg">
            <h2 className="font-display text-2xl text-foreground">Cancel this session?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {formatDayLabel(cancelTarget.date)} at {cancelTarget.startTime} with {state.users[cancelTarget.tutorId]?.name ?? 'the tutor'}.
            </p>
            <div className="mt-6 flex gap-3">
              <Button variant="ghost" className="flex-1" onClick={() => setCancelTarget(null)} disabled={busy}>
                Keep session
              </Button>
              <Button variant="outline" className="flex-1" disabled={busy} onClick={() => void confirmCancel()}>
                {busy ? 'Cancelling…' : 'Cancel session'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {moveTarget && (
        <div className="fixed inset-0 z-50 flex overflow-y-auto bg-black/40 px-4 py-6" role="dialog" aria-modal="true">
          <div className="m-auto w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-lg">
            <h2 className="font-display text-2xl text-foreground">Move this session</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Currently {formatDayLabel(moveTarget.date)} at {moveTarget.startTime} with {state.users[moveTarget.tutorId]?.name ?? 'the tutor'}.
            </p>
            {moveOptions.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">This tutor has no other open slots right now.</p>
            ) : (
              <ul className="mt-4 max-h-48 space-y-1.5 overflow-y-auto">
                {moveOptions.map((opt) => (
                  <li key={opt.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void confirmMove(opt.id)}
                      className="w-full rounded-md border border-border px-3 py-3 text-left text-sm hover:border-[#16B8A7] hover:text-[#16B8A7] sm:py-2"
                    >
                      {formatDayLabel(opt.date)} · {opt.startTime}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6">
              <Button variant="ghost" className="h-11 w-full sm:h-8" onClick={() => setMoveTarget(null)} disabled={busy}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      <MobileTabBar />
    </main>
  );
}
