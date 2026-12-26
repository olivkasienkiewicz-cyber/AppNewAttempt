'use client';
import { useState } from 'react';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useLanguage } from '@/context/LanguageContext';
import { bookingCopy, formatDay, formatLength } from '@/lib/booking-copy';
import { offerCoversSubject, type FirstClassOffer } from '@/lib/first-class-offer';
import type { OpenTime } from '@/lib/open-times';
import { amountForSlot } from '@/lib/payment';
import { getPendingReferralCode } from '@/lib/referral-client';

type Props = {
  time: OpenTime;
  tutorName: string;
  subject: string;
  firstClassOffer: FirstClassOffer | null;
  onClose: () => void;
  onConfirm: (discountCode: string | null) => Promise<void>;
};

// Mounted once per picked time (see `key` on the booking page), so the code
// field starts fresh, with a friend's referral code filled in if there is one.
export function BookingConfirmModal({ time, tutorName, subject, firstClassOffer, onClose, onConfirm }: Props) {
  const { locale } = useLanguage();
  const c = bookingCopy[locale];
  const [prefilledReferral] = useState(getPendingReferralCode);
  const [discountCode, setDiscountCode] = useState(prefilledReferral ?? '');
  const [submitting, setSubmitting] = useState(false);

  // Price preview; the server works out the final amount when booking.
  const fullPrice = amountForSlot(time.durationMinutes, subject);
  const offer = firstClassOffer && offerCoversSubject(firstClassOffer, subject) ? firstClassOffer : null;
  const hasTypedCode = discountCode.trim().length > 0;
  const offerPrice = offer && !hasTypedCode ? Math.round(fullPrice * (100 - offer.percent)) / 100 : null;

  const confirm = async () => {
    setSubmitting(true);
    await onConfirm(discountCode.trim() || null);
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{c.confirmHeading}</DialogTitle>
        </DialogHeader>
        <dl className="text-sm">
          <DetailRow label={c.subject} value={subject} />
          <DetailRow label={c.tutor} value={tutorName} />
          <DetailRow label={c.date} value={formatDay(time.date, locale)} />
          <DetailRow label={c.time} value={`${time.startTime} (${formatLength(time.durationMinutes, locale)})`} />
        </dl>
        <div className="rounded-lg border border-[#16B8A7]/30 bg-accent px-4 py-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">{hasTypedCode ? c.priceBeforeCode : c.price}</span>
            <span className="font-medium tabular-nums text-foreground">
              {offerPrice !== null && (
                <span className="mr-2 font-normal text-muted-foreground line-through">{fullPrice} PLN</span>
              )}
              {offerPrice ?? fullPrice} PLN
            </span>
          </div>
          {offer && (
            <p className="mt-1 text-xs text-accent-foreground">
              {hasTypedCode ? c.codeReplacesOffer(offer.percent) : c.offerApplied(offer.percent)}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 pt-2">
          <Label htmlFor="discount-code" className="text-xs text-muted-foreground">{c.code}</Label>
          <Input
            id="discount-code"
            value={discountCode}
            onChange={(e) => setDiscountCode(e.target.value)}
            className="h-10"
          />
          {prefilledReferral && discountCode.trim().toUpperCase() === prefilledReferral && (
            <p className="text-xs text-accent-foreground">{c.referralFilled}</p>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose} className="h-11 sm:h-9">{c.cancel}</Button>
          <Button disabled={submitting} onClick={() => void confirm()} className="h-11 sm:h-9">
            {submitting ? c.booking : c.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2.5 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium text-foreground">{value}</dd>
    </div>
  );
}
