'use client';
import { useEffect, useState } from 'react';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { getPendingReferralCode } from '@/lib/referral-client';
import { amountForSlot } from '@/lib/payment';
import { offerCoversSubject, type FirstClassOffer } from '@/lib/first-class-offer';

type PreviewSlot = { date: string; startTime: string; durationMinutes: number };
type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tutorName: string;
  slot: PreviewSlot | null;
  subjectOptions: string[];
  firstClassOffer: FirstClassOffer | null;
  onConfirm: (subject: string | null, discountCode: string | null) => void;
};

export function BookingConfirmModal({ open, onOpenChange, tutorName, slot, subjectOptions, firstClassOffer, onConfirm }: Props) {
  const [selectedSubject, setSelectedSubject] = useState<string | undefined>(undefined);
  const [discountCode, setDiscountCode] = useState('');
  const [prefilledReferral, setPrefilledReferral] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedSubject(subjectOptions.length === 1 ? subjectOptions[0] : undefined);
      const pending = getPendingReferralCode();
      setDiscountCode(pending ?? '');
      setPrefilledReferral(pending);
    }
  }, [open, subjectOptions]);

  const ddmm = slot
    ? (() => { const [, m, d] = slot.date.split('-'); return `${d}.${m}`; })()
    : '';
  const needsChoice = subjectOptions.length > 1;
  const canConfirm = !needsChoice || !!selectedSubject;

  // Price preview; the server works out the final amount when booking.
  const fullPrice = slot && selectedSubject ? amountForSlot(slot.durationMinutes, selectedSubject) : null;
  const offerApplies = firstClassOffer !== null && offerCoversSubject(firstClassOffer, selectedSubject);
  const hasTypedCode = discountCode.trim().length > 0;
  const offerPrice =
    fullPrice !== null && firstClassOffer && offerApplies && !hasTypedCode
      ? Math.round(fullPrice * (100 - firstClassOffer.percent)) / 100
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {slot && (
        <DialogContent>
          <DialogHeader>
            <p className="eyebrow">Confirm</p>
            <DialogTitle className="font-display text-2xl">Book this slot?</DialogTitle>
          </DialogHeader>
          <dl className="text-sm">
            <DetailRow label="Tutor" value={tutorName} />
            <DetailRow label="Date" value={ddmm} mono />
            <DetailRow label="Time" value={slot.startTime} mono />
          </dl>
          {subjectOptions.length > 0 && (
            <div className="flex flex-col gap-2 pt-2">
              <Label className="text-xs text-muted-foreground">Which subject is this session for?</Label>
              {subjectOptions.length === 1 ? (
                <p className="text-sm font-medium text-foreground">{subjectOptions[0]}</p>
              ) : (
                <Select value={selectedSubject} onValueChange={(value) => setSelectedSubject(value ?? undefined)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose a subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjectOptions.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
          {fullPrice !== null && (
            <div className="rounded-lg border border-[#16B8A7]/30 bg-accent px-4 py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">{hasTypedCode ? 'Price before code' : 'Price'}</span>
                <span className="font-medium tabular-nums text-foreground">
                  {offerPrice !== null && (
                    <span className="mr-2 font-normal text-muted-foreground line-through">{fullPrice} PLN</span>
                  )}
                  {offerPrice ?? fullPrice} PLN
                </span>
              </div>
              {offerPrice !== null && firstClassOffer && (
                <p className="mt-1 text-xs text-accent-foreground">
                  −{firstClassOffer.percent}% off your first class, applied automatically.
                </p>
              )}
              {offerApplies && hasTypedCode && firstClassOffer && (
                <p className="mt-1 text-xs text-muted-foreground">
                  A code replaces your automatic −{firstClassOffer.percent}% first-class discount. Clear it to use the −{firstClassOffer.percent}% instead.
                </p>
              )}
            </div>
          )}
          <div className="flex flex-col gap-2 pt-2">
            <Label htmlFor="discount-code" className="text-xs text-muted-foreground">
              Discount code (optional)
            </Label>
            <Input
              id="discount-code"
              value={discountCode}
              onChange={(e) => setDiscountCode(e.target.value)}
              placeholder="e.g. FAIR2026"
              className="h-10"
            />
            {prefilledReferral && discountCode.trim().toUpperCase() === prefilledReferral && (
              <p className="text-xs text-[#16B8A7]">Referral code filled in — 50 zł off your first session.</p>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button
              disabled={!canConfirm}
              onClick={() => onConfirm(selectedSubject ?? null, discountCode.trim() || null)}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-border py-2.5 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={mono ? 'font-medium tabular-nums text-foreground' : 'font-medium text-foreground'}>
        {value}
      </dd>
    </div>
  );
}
