'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Bell, Check, ChevronRight, Gift, MessageCircle, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  bookSlot, bookAvailabilityWindow, bookSlotsBundle, useAppState, type User, type PaymentInfo,
} from '@/lib/store';
import {
  ALL_SUBJECTS, IB_SUBJECTS, POLSKA_MATURA_SUBJECTS, groupSubjectsByCurriculum, hourlyRateForSubject,
  subjectDisplayLabel, subjectLabelsForTutor,
} from '@/lib/subjects';
import { amountForSlot } from '@/lib/payment';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel,
} from '@/components/ui/select';
import { forgetTutor, normalizeTutorName, readRememberedTutor } from '@/lib/tutor-intent';
import { BookingConfirmModal } from '@/components/student/booking-confirm-modal';
import { SubjectRequestModal } from '@/components/student/subject-request-modal';
import { SlotRequestModal } from '@/components/SlotRequestModal';
import { PageHeader } from '@/components/brand/page-header';
import { MobileTabBar } from '@/components/brand/mobile-tab-bar';
import { EmptyState } from '@/components/brand/empty-state';
import { bookingCopy, formatDay, formatLength } from '@/lib/booking-copy';
import { openTimesByTutor, overlaps, type OpenTime } from '@/lib/open-times';
import { getPendingReferralCode, settlePendingReferralCode } from '@/lib/referral-client';
import { FIRST_CLASS_CODE, offerCoversSubject, type FirstClassOffer } from '@/lib/first-class-offer';

const UNI_SUPPORT_SUBJECT = 'University Application Support';
const PINNED_TUTOR_NAME = 'Olivia Sienkiewicz';
const MIN_BUNDLE_SIZE = 2;
const CLOSED_TUTOR_PREVIEW = 3;

type CartItem = OpenTime & { subject: string };

function splitCountries(detail: string | null): string[] {
  if (!detail) return [];
  return detail.split(',').map((p) => p.trim()).filter(Boolean);
}
function formatTutorSubject(ts: User['subjects'][number]): string {
  const extra = ts.subject === UNI_SUPPORT_SUBJECT && ts.detail ? ` (${ts.detail})` : '';
  return subjectDisplayLabel(ts) + (ts.level ? ` (${ts.level})` : '') + extra;
}
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (parts[0][0] + last).toUpperCase();
}
const isIbSubject = (subject: string | null) =>
  subject !== null && (IB_SUBJECTS as readonly string[]).includes(subject);

// Booking in one order: subject (with its price), tutor, time, confirm.
// What the student picked is stored; everything else is worked out from it,
// so changing an earlier step can never leave a mismatched later one.
export default function StudentBookingPage() {
  const state = useAppState();
  const router = useRouter();
  const { t, locale } = useLanguage();
  const c = bookingCopy[locale];

  const currentUser = state.currentUserId ? state.users[state.currentUserId] : null;
  const linkedStudent = useMemo(() => {
    if (!currentUser || currentUser.role !== 'parent') return null;
    return Object.values(state.users).find((u) => u.role === 'student' && u.parentId === currentUser.id) ?? null;
  }, [state.users, currentUser]);
  const isActingAsParent = currentUser?.role === 'parent';
  const effectiveStudent = isActingAsParent ? (linkedStudent ?? currentUser) : currentUser;
  const showPaymentDetails = isActingAsParent || !effectiveStudent?.parentId;

  const [subjectChoice, setSubjectChoice] = useState<string | null>(null);
  const [level, setLevel] = useState('all');
  const [country, setCountry] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [showAllTutors, setShowAllTutors] = useState(false);
  // undefined = nothing tapped yet, so a tutor picked on the public site applies.
  const [tutorChoice, setTutorChoice] = useState<string | undefined>(undefined);
  const [lengthChoice, setLengthChoice] = useState<number | null>(null);
  const [dayChoice, setDayChoice] = useState<string | null>(null);
  const [pendingTime, setPendingTime] = useState<{ time: OpenTime; subject: string } | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const [requestSubjectOpen, setRequestSubjectOpen] = useState(false);
  const [requestTimeTutorId, setRequestTimeTutorId] = useState<string | null>(null);

  const [severalMode, setSeveralMode] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartCode, setCartCode] = useState('');
  const [cartSubmitting, setCartSubmitting] = useState(false);
  const timeSectionRef = useRef<HTMLElement>(null);

  // --- Open times ---
  const openTimes = useMemo(
    () => openTimesByTutor(Object.values(state.slots), Object.values(state.availabilityWindows)),
    [state.slots, state.availabilityWindows]
  );

  // --- Tutors: the one picked on the public site, then those with times ---
  const [wantedTutor] = useState<string | null>(() => {
    const name = readRememberedTutor();
    return name ? normalizeTutorName(name) : null;
  });
  const tutors = useMemo<User[]>(() => {
    const rank = (u: User) => {
      if (wantedTutor && normalizeTutorName(u.name) === wantedTutor) return 0;
      const pinned = u.name === PINNED_TUTOR_NAME;
      if (openTimes.has(u.id)) return pinned ? 1 : 2;
      return pinned ? 3 : 4;
    };
    return Object.values(state.users)
      .filter((u) => u.role === 'tutor')
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }, [state.users, wantedTutor, openTimes]);
  useEffect(() => {
    if (tutors.length > 0) forgetTutor();
  }, [tutors]);

  // --- Step 1: subject ---
  const groupedSubjects = useMemo(() => {
    const offered = new Set(tutors.flatMap(subjectLabelsForTutor));
    const canonical = [
      ...ALL_SUBJECTS,
      ...POLSKA_MATURA_SUBJECTS.map((detail) => `Polska Matura – ${detail}`),
    ].filter((label) => offered.has(label));
    const rest = Array.from(offered).filter((label) => !canonical.includes(label)).sort((a, b) => a.localeCompare(b));
    return groupSubjectsByCurriculum([...canonical, ...rest], (label) => label);
  }, [tutors]);

  const countryOptions = useMemo(() => {
    const all = tutors.flatMap((tutor) =>
      tutor.subjects.filter((ts) => ts.subject === UNI_SUPPORT_SUBJECT).flatMap((ts) => splitCountries(ts.detail))
    );
    return Array.from(new Set(all)).sort((a, b) => a.localeCompare(b));
  }, [tutors]);

  const showLevel = isIbSubject(subjectChoice);
  const showCountry = subjectChoice === UNI_SUPPORT_SUBJECT && countryOptions.length > 0;

  const chooseSubject = (label: string | null) => {
    setSubjectChoice(label);
    setLevel('all');
    setCountry('all');
  };

  // --- Step 2: tutor ---
  const filteredTutors = useMemo(() => {
    const q = normalizeTutorName(searchText);
    return tutors.filter((tutor) => {
      if (q && !normalizeTutorName(tutor.name).includes(q)) return false;
      if (!subjectChoice) return true;
      return tutor.subjects.some((ts) => {
        if (subjectDisplayLabel(ts) !== subjectChoice) return false;
        if (showLevel && level !== 'all' && !(ts.level ?? '').toUpperCase().includes(level)) return false;
        if (showCountry && country !== 'all' && !splitCountries(ts.detail).includes(country)) return false;
        return true;
      });
    });
  }, [tutors, searchText, subjectChoice, showLevel, level, showCountry, country]);

  const openTutors = filteredTutors.filter((tutor) => openTimes.has(tutor.id));
  const selectedTutor = useMemo<User | null>(() => {
    if (tutorChoice !== undefined) return openTutors.find((u) => u.id === tutorChoice) ?? null;
    if (wantedTutor) return openTutors.find((u) => normalizeTutorName(u.name) === wantedTutor) ?? null;
    return null;
  }, [openTutors, tutorChoice, wantedTutor]);

  const closedTutors = filteredTutors.filter((tutor) => !openTimes.has(tutor.id));
  const hiddenIds = new Set(showAllTutors ? [] : closedTutors.slice(CLOSED_TUTOR_PREVIEW).map((tutor) => tutor.id));
  const visibleTutors = filteredTutors.filter((tutor) => !hiddenIds.has(tutor.id));

  const chooseTutor = (id: string) => {
    setTutorChoice(id);
    setDayChoice(null);
    // Wait for step 3 to render before bringing it into view.
    setTimeout(() => timeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  // --- Step 3: time ---
  const tutorLabels = selectedTutor ? subjectLabelsForTutor(selectedTutor) : [];
  const subject = subjectChoice ?? (tutorLabels.length === 1 ? tutorLabels[0] : null);
  const tutorTimes = selectedTutor ? openTimes.get(selectedTutor.id) ?? [] : [];
  const lengths = Array.from(new Set(tutorTimes.map((time) => time.durationMinutes))).sort((a, b) => a - b);
  const length =
    lengthChoice !== null && lengths.includes(lengthChoice)
      ? lengthChoice
      : lengths.includes(60) ? 60 : lengths[0];
  const timesOfLength = tutorTimes.filter((time) => time.durationMinutes === length);
  const days = Array.from(new Set(timesOfLength.map((time) => time.date)));
  const day = dayChoice !== null && days.includes(dayChoice) ? dayChoice : days[0];
  const timesOnDay = timesOfLength.filter((time) => time.date === day);

  // --- First-class offer (re-checked after each booking) ---
  const offerStudentId = effectiveStudent?.id;
  const [firstClassOffer, setFirstClassOffer] = useState<FirstClassOffer | null>(null);
  useEffect(() => {
    if (!offerStudentId) return;
    let cancelled = false;
    fetch(`/api/first-class-offer?studentId=${encodeURIComponent(offerStudentId)}`)
      .then((res) => (res.ok ? res.json() : { offer: null }))
      .then((data: { offer: FirstClassOffer | null }) => { if (!cancelled) setFirstClassOffer(data.offer); })
      .catch(() => { if (!cancelled) setFirstClassOffer(null); });
    return () => { cancelled = true; };
  }, [offerStudentId, paymentInfo]);
  const offerForSubject =
    firstClassOffer && !severalMode && offerCoversSubject(firstClassOffer, subject) ? firstClassOffer : null;

  // --- Booking ---
  const reportCode = (code: string | null, payment: PaymentInfo, error: string | null) => {
    settlePendingReferralCode(code, error);
    if (code && error) toast.info(c.codeErrors[error] ?? c.codeErrorOther);
    setPaymentInfo(payment);
  };

  const pickTime = (time: OpenTime) => {
    if (!subject) return;
    if (!severalMode) {
      setPendingTime({ time, subject });
      return;
    }
    setCart((prev) =>
      prev.some((item) => item.key === time.key)
        ? prev.filter((item) => item.key !== time.key)
        : [...prev, { ...time, subject }]
    );
  };

  const confirmOne = async (code: string | null) => {
    if (!pendingTime) return;
    if (!effectiveStudent) {
      toast.error(c.signInFirst);
      setPendingTime(null);
      return;
    }
    const { time, subject: bookedSubject } = pendingTime;
    try {
      const result = time.slotId
        ? await bookSlot(time.slotId, effectiveStudent.id, bookedSubject, code ?? undefined)
        : await bookAvailabilityWindow({
            tutorId: time.tutorId,
            date: time.date,
            startTime: time.startTime,
            durationMinutes: time.durationMinutes,
            subject: bookedSubject,
            discountCode: code ?? undefined,
            studentId: effectiveStudent.id,
          });
      if ('error' in result) toast.error(c.timeTaken);
      else reportCode(code, result.payment, result.discountError);
    } catch {
      toast.error(c.offline);
    }
    setPendingTime(null);
  };

  const toggleSeveral = () => {
    setSeveralMode((prev) => !prev);
    setCart([]);
    setCartCode(getPendingReferralCode() ?? '');
  };

  const cartTotal = cart.reduce((sum, item) => sum + amountForSlot(item.durationMinutes, item.subject), 0);
  const sortedCart = [...cart].sort((a, b) =>
    `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
  );

  const bookCart = async () => {
    if (!effectiveStudent || cart.length < MIN_BUNDLE_SIZE) return;
    setCartSubmitting(true);
    const code = cartCode.trim() || null;
    try {
      const result = await bookSlotsBundle(
        cart.map((item) =>
          item.slotId
            ? { slotId: item.slotId, subject: item.subject }
            : {
                tutorId: item.tutorId, date: item.date, startTime: item.startTime,
                durationMinutes: item.durationMinutes, subject: item.subject,
              }
        ),
        effectiveStudent.id,
        code ?? undefined
      );
      if ('error' in result) {
        toast.error(c.bundleTaken);
        return;
      }
      reportCode(code, result.payment, result.discountError);
      setSeveralMode(false);
      setCart([]);
    } catch {
      toast.error(c.offline);
    } finally {
      setCartSubmitting(false);
    }
  };

  if (state.dataLoaded && currentUser && currentUser.role !== 'student' && !isActingAsParent) {
    return <div className="p-6">{c.studentsOnly}</div>;
  }

  const cartBarOpen = severalMode && cart.length > 0;

  return (
    <main className={`mx-auto w-full max-w-3xl px-4 pt-8 sm:px-6 ${cartBarOpen ? 'pb-56 sm:pb-28' : 'pb-28 sm:pb-24'}`}>
      <PageHeader>
        <Button variant="ghost" size="icon" aria-label={c.nav.notifications}
          onClick={() => router.push('/notifications')} className="h-10 w-10">
          <Bell className="h-[18px] w-[18px]" />
        </Button>
        <Button variant="ghost" onClick={() => router.push(isActingAsParent ? '/parent' : '/student/bookings')} className="h-10">
          {c.nav.bookings}
        </Button>
        <Button variant="ghost" onClick={() => router.push('/checks')} className="h-10">{c.nav.checks}</Button>
        <Button variant="ghost" onClick={() => router.push('/referrals')} className="h-10">{c.nav.refer}</Button>
        <Button variant="ghost" onClick={() => router.push('/materials')} className="h-10 max-sm:hidden">{c.nav.materials}</Button>
        <Button variant="ghost" onClick={() => router.push('/messages')} className="h-10 max-sm:hidden">{c.nav.messages}</Button>
        <Button variant="ghost" onClick={() => router.push('/account')} className="h-10">{c.nav.account}</Button>
        <Button variant="ghost" onClick={() => { void signOut({ callbackUrl: '/' }); }} className="h-10">
          {c.nav.switchAccount}
        </Button>
      </PageHeader>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl text-foreground sm:text-4xl">{c.title}</h1>
          {isActingAsParent && (
            <p className="text-sm text-muted-foreground">
              {linkedStudent ? c.bookingFor(linkedStudent.name) : c.bookingOwn}
            </p>
          )}
        </div>
        <div className="pt-2"><LanguageToggle /></div>
      </div>

      {firstClassOffer && (
        <div className="mb-6 flex items-center gap-3 rounded-xl bg-[#0E2A47] px-4 py-3 text-white">
          <span className="shrink-0 font-display text-3xl text-[#7CD8C5]">−{firstClassOffer.percent}%</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{c.offerTitle(firstClassOffer.percent)}</span>
            <span className="block text-xs text-white/75">{c.offerBody}</span>
          </span>
        </div>
      )}

      {!state.dataLoaded ? (
        <p className="text-sm text-muted-foreground">{c.loading}</p>
      ) : tutors.length === 0 ? (
        <EmptyState>{c.noTutors}</EmptyState>
      ) : (
        <div className="space-y-6">
          {/* 1. Subject */}
          <Step n={1} title={c.subjectHeading}>
            <div className={showLevel || showCountry ? 'grid gap-3 sm:grid-cols-[2fr_1fr]' : ''}>
              <Field label={c.subject}>
                <Select value={subjectChoice} onValueChange={(value) => chooseSubject(value)}>
                  <SelectTrigger className="w-full data-[size=default]:h-11">
                    <SelectValue placeholder={c.subjectPlaceholder} />
                  </SelectTrigger>
                  <SelectContent>
                    {groupedSubjects.map(({ curriculum, items }) => (
                      <SelectGroup key={curriculum}>
                        <SelectLabel>{curriculum}</SelectLabel>
                        {items.map((label) => <SelectItem key={label} value={label}>{label}</SelectItem>)}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {showLevel && (
                <Field label={c.level}>
                  <Select value={level} onValueChange={(value) => setLevel(value ?? 'all')}>
                    <SelectTrigger className="w-full data-[size=default]:h-11">
                      <SelectValue>{(value: string) => (value === 'all' ? c.anyLevel : value)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{c.anyLevel}</SelectItem>
                      <SelectItem value="HL">HL</SelectItem>
                      <SelectItem value="SL">SL</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              )}
              {showCountry && (
                <Field label={c.country}>
                  <Select value={country} onValueChange={(value) => setCountry(value ?? 'all')}>
                    <SelectTrigger className="w-full data-[size=default]:h-11">
                      <SelectValue>{(value: string) => (value === 'all' ? c.anyCountry : value)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{c.anyCountry}</SelectItem>
                      {countryOptions.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            </div>
            {subject && (
              <p className="text-sm text-foreground">
                <span className="font-semibold">{hourlyRateForSubject(subject)} PLN</span> {c.perHour}
                {offerForSubject && (
                  <span className="mt-0.5 block text-accent-foreground">
                    <span className="font-semibold">
                      {(hourlyRateForSubject(subject) * (100 - offerForSubject.percent)) / 100} PLN
                    </span>{' '}
                    {c.perHour} {c.firstClassPrice}
                  </span>
                )}
              </p>
            )}
            <LinkButton onClick={() => setRequestSubjectOpen(true)}>{t.browse.requestSubjectLink}</LinkButton>
          </Step>

          {/* 2. Tutor */}
          <Step n={2} title={c.tutorHeading} note={subjectChoice ? c.tutorsForSubject(filteredTutors.length) : undefined}>
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t.browse.searchPlaceholder}
                aria-label={t.browse.searchPlaceholder}
                className="w-full rounded-lg border border-border bg-background py-2.5 pr-3 pl-9 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
            </div>
            {filteredTutors.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-6 text-center">
                <p className="text-sm font-medium text-foreground">{t.browse.noMatchesTitle}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t.browse.noMatchesBody}</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {visibleTutors.map((tutor) => {
                  const next = openTimes.get(tutor.id)?.[0];
                  const isSelected = tutor.id === selectedTutor?.id;
                  const labels = tutor.subjects
                    .filter((ts) => !subjectChoice || subjectDisplayLabel(ts) === subjectChoice)
                    .map(formatTutorSubject);
                  const details = (
                    <>
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                          isSelected ? 'bg-[#16B8A7] text-white' : 'bg-muted text-foreground'
                        }`}
                      >
                        {initialsOf(tutor.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-foreground">{tutor.name}</span>
                        <span className={`block text-xs ${next ? 'font-medium text-accent-foreground' : 'text-muted-foreground'}`}>
                          {next ? c.next(`${formatDay(next.date, locale)}, ${next.startTime}`) : c.noOpenTimes}
                        </span>
                        <span className={`block text-xs text-muted-foreground ${isSelected ? '' : 'truncate'}`}>
                          {labels.join(' · ')}
                        </span>
                      </span>
                    </>
                  );
                  if (!next) {
                    return (
                      <li key={tutor.id} className="rounded-xl border border-border p-3">
                        <div className="flex items-center gap-3">{details}</div>
                        <div className="mt-3 flex gap-2 pl-[52px]">
                          <Button variant="outline" size="sm" className="h-10 sm:h-8" onClick={() => setRequestTimeTutorId(tutor.id)}>
                            {c.requestTime}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-10 gap-1.5 sm:h-8" onClick={() => router.push(`/messages/${tutor.id}`)}>
                            <MessageCircle className="h-3.5 w-3.5" />
                            {c.message}
                          </Button>
                        </div>
                      </li>
                    );
                  }
                  return (
                    <li key={tutor.id}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => chooseTutor(tutor.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                          isSelected ? 'border-[#16B8A7] bg-[#16B8A7]/5' : 'border-border hover:border-[#16B8A7]/50'
                        }`}
                      >
                        {details}
                        {isSelected
                          ? <Check aria-hidden className="h-5 w-5 shrink-0 text-[#16B8A7]" />
                          : <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {(showAllTutors || visibleTutors.length < filteredTutors.length) && (
              <LinkButton onClick={() => setShowAllTutors((prev) => !prev)}>
                {showAllTutors ? c.showFewer : c.showAll(filteredTutors.length)}
              </LinkButton>
            )}
          </Step>

          {/* 3. Time */}
          <Step
            n={3}
            title={c.timeHeading}
            note={selectedTutor ? c.with(selectedTutor.name) : undefined}
            sectionRef={timeSectionRef}
          >
            {!selectedTutor ? (
              <p className="text-sm text-muted-foreground">{c.pickTutorFirst}</p>
            ) : !subject ? (
              <div className="space-y-2">
                <p className="text-sm text-foreground">{c.whichSubject(selectedTutor.name)}</p>
                <div className="flex flex-wrap gap-2">
                  {tutorLabels.map((label) => (
                    <Chip key={label} onClick={() => chooseSubject(label)}>{label}</Chip>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {severalMode && (
                  <div className="rounded-lg border border-[#16B8A7]/40 bg-[#16B8A7]/5 px-4 py-3 text-sm text-foreground">
                    {c.severalHint}
                    {firstClassOffer && (
                      <span className="mt-1 block text-xs text-muted-foreground">{c.severalNoOffer(firstClassOffer.percent)}</span>
                    )}
                  </div>
                )}
                <ChipRow label={c.length}>
                  {lengths.map((minutes) => (
                    <Chip key={minutes} selected={minutes === length} onClick={() => setLengthChoice(minutes)}>
                      {formatLength(minutes, locale)} · {amountForSlot(minutes, subject)} PLN
                    </Chip>
                  ))}
                </ChipRow>
                <ChipRow label={c.day}>
                  {days.map((date) => (
                    <Chip key={date} selected={date === day} onClick={() => setDayChoice(date)}>
                      {formatDay(date, locale)}
                    </Chip>
                  ))}
                </ChipRow>
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">{c.startTime}</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {timesOnDay.map((time) => {
                      const inCart = cart.some((item) => item.key === time.key);
                      const clashes = !inCart && cart.some((item) => overlaps(item, time));
                      return (
                        <button
                          key={time.key}
                          type="button"
                          aria-pressed={severalMode ? inCart : undefined}
                          disabled={clashes}
                          onClick={() => pickTime(time)}
                          className={`min-h-11 rounded-lg border px-3 text-sm font-medium transition-colors disabled:opacity-35 ${
                            inCart
                              ? 'border-[#16B8A7] bg-[#16B8A7] text-white'
                              : 'border-border text-foreground hover:border-[#16B8A7] hover:text-accent-foreground'
                          }`}
                        >
                          {time.startTime}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
                  <LinkButton onClick={() => setRequestTimeTutorId(selectedTutor.id)}>{c.otherTime}</LinkButton>
                  <LinkButton onClick={() => router.push(`/messages/${selectedTutor.id}`)}>
                    {c.message}: {selectedTutor.name}
                  </LinkButton>
                </div>
                <Button variant="outline" onClick={toggleSeveral} className="h-11 w-full sm:h-9 sm:w-auto">
                  {severalMode ? c.severalStop : c.several}
                </Button>
              </>
            )}
            {severalMode && cart.length > 0 && (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {sortedCart.map((item) => (
                  <li key={item.key} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-foreground">
                        {formatDay(item.date, locale)}, {item.startTime} ({formatLength(item.durationMinutes, locale)})
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {item.subject} · {state.users[item.tutorId]?.name}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums">{amountForSlot(item.durationMinutes, item.subject)} PLN</span>
                    <Button
                      variant="ghost" size="icon" aria-label={c.remove} className="h-10 w-10 shrink-0"
                      onClick={() => setCart((prev) => prev.filter((other) => other.key !== item.key))}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Step>

          <button
            type="button"
            onClick={() => router.push('/referrals')}
            className="flex w-full items-center gap-3 rounded-xl border border-[#16B8A7]/30 bg-accent px-4 py-3 text-left transition-colors hover:border-[#16B8A7]/60"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#16B8A7] text-white">
              <Gift className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">{c.referTitle}</span>
              <span className="block text-xs text-muted-foreground">{c.referBody}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-accent-foreground" />
          </button>
        </div>
      )}

      {pendingTime && (
        <BookingConfirmModal
          key={pendingTime.time.key}
          time={pendingTime.time}
          tutorName={state.users[pendingTime.time.tutorId]?.name ?? ''}
          subject={pendingTime.subject}
          firstClassOffer={firstClassOffer}
          onClose={() => setPendingTime(null)}
          onConfirm={confirmOne}
        />
      )}

      {paymentInfo && (
        <div className="fixed inset-0 z-50 flex overflow-y-auto bg-black/40 px-4 py-6">
          <div role="dialog" aria-modal="true" aria-labelledby="booked-heading" className="m-auto w-full max-w-sm rounded-xl bg-background p-6 shadow-xl">
            <h2 id="booked-heading" className="font-display text-2xl text-foreground">{c.bookedHeading}</h2>
            {showPaymentDetails ? (
              <>
                <p className="mt-2 text-sm text-muted-foreground">{c.payWithin}</p>
                {paymentInfo.discountApplied && (
                  <p className="mt-2 text-sm text-accent-foreground">
                    {paymentInfo.discountCode === FIRST_CLASS_CODE ? c.offerDone : c.codeDone(paymentInfo.discountCode ?? '')}
                  </p>
                )}
                <div className="mt-4 space-y-2 break-words rounded-lg border border-border p-4 text-sm">
                  <p><span className="text-muted-foreground">{c.reference}: </span>{paymentInfo.referenceCode}</p>
                  <p><span className="text-muted-foreground">{c.amount}: </span>{paymentInfo.amount} {paymentInfo.currency}</p>
                  <p><span className="text-muted-foreground">{c.accountHolder}: </span>{paymentInfo.bankDetails.accountHolder}</p>
                  <p><span className="text-muted-foreground">IBAN: </span>{paymentInfo.bankDetails.iban}</p>
                  <p><span className="text-muted-foreground">{c.bank}: </span>{paymentInfo.bankDetails.bankName}</p>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">{c.parentPays}</p>
            )}
            <Button className="mt-6 h-11 w-full" onClick={() => setPaymentInfo(null)}>{c.done}</Button>
          </div>
        </div>
      )}

      {cartBarOpen && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-2px_12px_rgba(0,0,0,0.06)]">
          <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">{c.classes(cart.length)} · {cartTotal} PLN</p>
              {cart.length < MIN_BUNDLE_SIZE && (
                <p className="text-xs text-muted-foreground">{c.minClasses(MIN_BUNDLE_SIZE)}</p>
              )}
            </div>
            <Input
              type="text"
              value={cartCode}
              onChange={(e) => setCartCode(e.target.value)}
              placeholder={c.code}
              aria-label={c.code}
              className="h-11 w-full text-base sm:h-9 sm:w-52 sm:text-sm"
            />
            <Button
              disabled={cart.length < MIN_BUNDLE_SIZE || cartSubmitting}
              onClick={() => void bookCart()}
              className="h-11 sm:h-9 sm:shrink-0"
            >
              {cartSubmitting ? c.booking : c.bookAndPay}
            </Button>
          </div>
        </div>
      )}

      {!cartBarOpen && <MobileTabBar labels={{ messages: c.nav.messages, materials: c.nav.materials }} />}

      <SubjectRequestModal open={requestSubjectOpen} onOpenChange={setRequestSubjectOpen} />
      {requestTimeTutorId && (
        <SlotRequestModal
          open
          onOpenChange={(open) => { if (!open) setRequestTimeTutorId(null); }}
          tutorId={requestTimeTutorId}
        />
      )}
    </main>
  );
}

function Step({ n, title, note, sectionRef, children }: {
  n: number;
  title: string;
  note?: string;
  sectionRef?: React.Ref<HTMLElement>;
  children: React.ReactNode;
}) {
  return (
    <section
      ref={sectionRef}
      aria-labelledby={`step-${n}`}
      className="scroll-mt-4 space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0E2A47] text-sm font-semibold text-white">
          {n}
        </span>
        <div className="min-w-0">
          <h2 id={`step-${n}`} className="text-base leading-7 font-semibold text-foreground">{title}</h2>
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({ selected, onClick, children }: { selected?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-11 rounded-lg border px-3 text-left text-sm font-medium transition-colors sm:min-h-9 ${
        selected
          ? 'border-[#0E2A47] bg-[#0E2A47] text-white'
          : 'border-border text-foreground hover:border-[#16B8A7]'
      }`}
    >
      {children}
    </button>
  );
}

function LinkButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="min-h-10 text-left text-sm font-medium text-accent-foreground hover:underline sm:min-h-0">
      {children}
    </button>
  );
}
