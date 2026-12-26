'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { format } from 'date-fns';
import { Bell, Check, ChevronLeft, ChevronRight, Gift, MessageCircle, Search } from 'lucide-react';
import { toast } from 'sonner';
import {
  bookSlot, bookAvailabilityWindow, bookSlotsBundle, useAppState, type Slot, type User, type PaymentInfo,
} from '@/lib/store';
import {
  ALL_SUBJECTS, EGZAMIN_OSMOKLASISTY_SUBJECTS, POLSKA_MATURA_SUBJECTS, subjectDisplayLabel, subjectLabelsForTutor,
  groupSubjectsByCurriculum,
} from '@/lib/subjects';
import { amountForSlot } from '@/lib/payment';
import { useLanguage } from '@/context/LanguageContext';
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
import { getPendingReferralCode, settlePendingReferralCode } from '@/lib/referral-client';
import { REFERRAL_ERROR_MESSAGES } from '@/lib/referral-copy';
import { FIRST_CLASS_CODE, type FirstClassOffer } from '@/lib/first-class-offer';

const WINDOW_STEP_MIN = 30;
const DURATION_OPTIONS = [60, 90, 120];
const UNI_SUPPORT_SUBJECT = 'University Application Support';
const EGZAMIN_SUBJECT = 'Egzamin ósmoklasisty';
const MATURA_SUBJECT = 'Polska Matura';
const PINNED_TUTOR_NAME = 'Olivia Sienkiewicz';
const MIN_BUNDLE_SIZE = 2;
const TUTOR_PREVIEW_COUNT = 5;

type PendingBooking =
  | { kind: 'fixed'; slot: Slot }
  | { kind: 'window'; date: string; startTime: string; duration: number };

function isFutureSlot(slot: Slot, now = new Date()): boolean {
  const [y, m, d] = slot.date.split('-').map(Number);
  const [hh, mm] = slot.startTime.split(':').map(Number);
  const slotStart = new Date(y, m - 1, d, hh, mm);
  return slotStart.getTime() > now.getTime();
}
function formatDDMM(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}.${m}`;
}
function formatWeekday(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long' });
}
function formatNextTime(key: string | undefined): string {
  if (!key) return 'No open times';
  const [date, time] = key.split(' ');
  return `Next: ${formatDDMM(date)}, ${time}`;
}
function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function splitCountries(detail: string | null): string[] {
  if (!detail) return [];
  return detail.split(',').map((p) => p.trim()).filter(Boolean);
}
function formatTutorSubject(ts: User['subjects'][number]): string {
  const label = subjectDisplayLabel(ts);
  const extra = ts.subject === UNI_SUPPORT_SUBJECT && ts.detail ? ` (${ts.detail})` : '';
  return label + (ts.level ? ` (${ts.level})` : '') + extra;
}
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (parts[0][0] + last).toUpperCase();
}
// Polska Matura entries resolve to their full composite label (e.g.
// "Polska Matura – Matematyka – poziom rozszerzony") so each subject+level
// combo appears as its own line item in the main Subjects dropdown,
// instead of collapsing to a single "Polska Matura" entry with a second
// dropdown for the specific combo.
function filterCategoryLabel(ts: { subject: string; detail: string | null }): string {
  if (ts.subject === MATURA_SUBJECT && ts.detail) return subjectDisplayLabel(ts);
  return ts.subject === 'Other' && ts.detail ? ts.detail : ts.subject;
}

export default function StudentBrowsePage() {
  const state = useAppState();
  const router = useRouter();
  const { t } = useLanguage();

  const currentUser = state.currentUserId ? state.users[state.currentUserId] : null;

  const linkedStudent = useMemo(() => {
    if (!currentUser || currentUser.role !== 'parent') return null;
    return Object.values(state.users).find((u) => u.role === 'student' && u.parentId === currentUser.id) ?? null;
  }, [state.users, currentUser]);

  const isActingAsParent = currentUser?.role === 'parent';
  const effectiveStudent = isActingAsParent ? (linkedStudent ?? currentUser) : currentUser;

  // Set when arriving from "Book a class" on the public Tutors page: that
  // tutor is listed first, so the default selection below picks them.
  const [wantedTutor] = useState<string | null>(() => {
    const name = readRememberedTutor();
    return name ? normalizeTutorName(name) : null;
  });

  // Each tutor's earliest bookable time ("yyyy-MM-dd HH:mm"), if any.
  const nextTimeByTutor = useMemo(() => {
    const now = new Date();
    const next = new Map<string, string>();
    const offer = (tutorId: string, date: string, startTime: string) => {
      const key = `${date} ${startTime}`;
      const current = next.get(tutorId);
      if (!current || key < current) next.set(tutorId, key);
    };
    const allSlots = Object.values(state.slots);
    for (const s of allSlots) {
      if (s.status === 'free' && isFutureSlot(s, now)) offer(s.tutorId, s.date, s.startTime);
    }
    for (const w of Object.values(state.availabilityWindows)) {
      const daySlots = allSlots.filter((s) => s.tutorId === w.tutorId && s.date === w.date);
      for (let tm = toMinutes(w.startTime); tm + DURATION_OPTIONS[0] <= toMinutes(w.endTime); tm += WINDOW_STEP_MIN) {
        const startTime = minutesToTime(tm);
        const taken = daySlots.some((s) => {
          const sStart = toMinutes(s.startTime);
          return tm < sStart + s.durationMinutes && sStart < tm + DURATION_OPTIONS[0];
        });
        if (taken || !isFutureSlot({ date: w.date, startTime } as Slot, now)) continue;
        offer(w.tutorId, w.date, startTime);
        break;
      }
    }
    return next;
  }, [state.slots, state.availabilityWindows]);

  // Tutors with open times come first, then the rest.
  const tutors = useMemo<User[]>(() =>
    Object.values(state.users)
      .filter((u) => u.role === 'tutor')
      .sort((a, b) => {
        if (wantedTutor) {
          const aWanted = normalizeTutorName(a.name) === wantedTutor;
          const bWanted = normalizeTutorName(b.name) === wantedTutor;
          if (aWanted !== bWanted) return aWanted ? -1 : 1;
        }
        const aOpen = nextTimeByTutor.has(a.id);
        if (aOpen !== nextTimeByTutor.has(b.id)) return aOpen ? -1 : 1;
        if (a.name === PINNED_TUTOR_NAME) return -1;
        if (b.name === PINNED_TUTOR_NAME) return 1;
        return a.name.localeCompare(b.name);
      }),
    [state.users, wantedTutor, nextTimeByTutor]);

  useEffect(() => {
    if (tutors.length > 0) forgetTutor();
  }, [tutors]);

  const [searchText, setSearchText] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [slotRequestModalOpen, setSlotRequestModalOpen] = useState(false);
  const [showAllTutors, setShowAllTutors] = useState(false);

  const isUniSupportSelected = subjectFilter === UNI_SUPPORT_SUBJECT;
  const isEgzaminSelected = subjectFilter === EGZAMIN_SUBJECT;

  useEffect(() => {
    setLevelFilter('all');
  }, [subjectFilter]);

  const subjectOptions = useMemo(() => {
    const offered = new Set<string>();
    for (const tutor of tutors) {
      for (const ts of tutor.subjects) offered.add(filterCategoryLabel(ts));
    }

    // Polska Matura is expanded into individual subject+level combos
    // (filterCategoryLabel already returns the composite label for these),
    // ordered by the canonical subject/level list first, with any
    // stragglers appended alphabetically — same pattern used elsewhere
    // for egzamin/matura option lists.
    const maturaPrefix = `${MATURA_SUBJECT} – `;
    const maturaOffered = Array.from(offered).filter((label) => label.startsWith(maturaPrefix));
    const maturaCanonical = POLSKA_MATURA_SUBJECTS
      .map((detail) => `${maturaPrefix}${detail}`)
      .filter((label) => offered.has(label));
    const maturaExtra = maturaOffered
      .filter((label) => !maturaCanonical.includes(label))
      .sort((a, b) => a.localeCompare(b));

    const nonMatura = Array.from(offered).filter((label) => !label.startsWith(maturaPrefix));
    const fixed = ALL_SUBJECTS.filter((s) => nonMatura.includes(s));
    const custom = nonMatura
      .filter((label) => !(ALL_SUBJECTS as readonly string[]).includes(label))
      .sort((a, b) => a.localeCompare(b));

    return [...fixed, ...custom, ...maturaCanonical, ...maturaExtra];
  }, [tutors]);

  // Groups subjectOptions by curriculum (IB, A-Levels, Polska Matura, etc.)
  // for the Subjects dropdown, so the list reads as sections instead of
  // one long flat block. Custom "Other" subjects fall under "IB Diploma"
  // per curriculumForSubject's fallback — see lib/subjects.ts.
  const groupedSubjectOptions = useMemo(
    () => groupSubjectsByCurriculum(subjectOptions, (s) => s),
    [subjectOptions]
  );

  const countryOptions = useMemo(() => {
    if (!isUniSupportSelected) return [];
    const set = new Set<string>();
    for (const tutor of tutors) {
      for (const ts of tutor.subjects) {
        if (ts.subject === UNI_SUPPORT_SUBJECT) {
          for (const c of splitCountries(ts.detail)) set.add(c);
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tutors, isUniSupportSelected]);

  const egzaminSubjectOptions = useMemo(() => {
    if (!isEgzaminSelected) return [];
    const set = new Set<string>();
    for (const tutor of tutors) {
      for (const ts of tutor.subjects) {
        if (ts.subject === EGZAMIN_SUBJECT && ts.detail) set.add(ts.detail);
      }
    }
    const canonical = EGZAMIN_OSMOKLASISTY_SUBJECTS.filter((s) => set.has(s));
    const extra = Array.from(set)
      .filter((s) => !(EGZAMIN_OSMOKLASISTY_SUBJECTS as readonly string[]).includes(s))
      .sort((a, b) => a.localeCompare(b));
    return [...canonical, ...extra];
  }, [tutors, isEgzaminSelected]);

  const filteredTutors = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return tutors.filter((tutor) => {
      if (q && !tutor.name.toLowerCase().includes(q)) return false;

      if (subjectFilter !== 'all') {
        const hasSubject = tutor.subjects.some((ts) => filterCategoryLabel(ts) === subjectFilter);
        if (!hasSubject) return false;
      }

      if (isUniSupportSelected) {
        if (levelFilter !== 'all') {
          const matches = tutor.subjects.some(
            (ts) => ts.subject === UNI_SUPPORT_SUBJECT && splitCountries(ts.detail).includes(levelFilter)
          );
          if (!matches) return false;
        }
      } else if (isEgzaminSelected) {
        if (levelFilter !== 'all') {
          const matches = tutor.subjects.some(
            (ts) => ts.subject === EGZAMIN_SUBJECT && ts.detail === levelFilter
          );
          if (!matches) return false;
        }
      } else if (
        levelFilter !== 'all' &&
        !tutor.subjects.some((ts) => (ts.level ?? '').toUpperCase().includes(levelFilter))
      ) {
        return false;
      }

      return true;
    });
  }, [tutors, searchText, subjectFilter, levelFilter, isUniSupportSelected, isEgzaminSelected]);

  const [selectedTutorId, setSelectedTutorId] = useState<string | null>(null);
  useEffect(() => {
    if (filteredTutors.length === 0) { setSelectedTutorId(null); return; }
    if (!selectedTutorId || !filteredTutors.some((t) => t.id === selectedTutorId)) {
      setSelectedTutorId(filteredTutors[0].id);
    }
  }, [filteredTutors, selectedTutorId]);

  const freeSlotsForTutor = useMemo<Slot[]>(() => {
    if (!selectedTutorId) return [];
    const now = new Date();
    return Object.values(state.slots)
      .filter((s) => s.tutorId === selectedTutorId && s.status === 'free' && isFutureSlot(s, now))
      .sort((a, b) => a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date));
  }, [state.slots, selectedTutorId]);

  const daysWithAvailability = useMemo<string[]>(() => {
    const set = new Set<string>();
    for (const s of freeSlotsForTutor) set.add(s.date);
    if (selectedTutorId) {
      const todayKey = format(new Date(), 'yyyy-MM-dd');
      for (const w of Object.values(state.availabilityWindows)) {
        if (w.tutorId === selectedTutorId && w.date >= todayKey) set.add(w.date);
      }
    }
    return Array.from(set).sort();
  }, [freeSlotsForTutor, state.availabilityWindows, selectedTutorId]);

  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  useEffect(() => {
    if (daysWithAvailability.length === 0) { setSelectedDay(null); return; }
    if (!selectedDay || !daysWithAvailability.includes(selectedDay)) setSelectedDay(daysWithAvailability[0]);
  }, [daysWithAvailability, selectedDay]);

  const currentDayIndex = selectedDay ? daysWithAvailability.indexOf(selectedDay) : -1;
  const canGoPrev = currentDayIndex > 0;
  const canGoNext = currentDayIndex >= 0 && currentDayIndex < daysWithAvailability.length - 1;
  const goPrev = () => { if (canGoPrev) setSelectedDay(daysWithAvailability[currentDayIndex - 1]); };
  const goNext = () => { if (canGoNext) setSelectedDay(daysWithAvailability[currentDayIndex + 1]); };

  const slotsOnDay = useMemo<Slot[]>(() =>
    selectedDay ? freeSlotsForTutor.filter((s) => s.date === selectedDay) : [],
    [freeSlotsForTutor, selectedDay]);

  const [windowDuration, setWindowDuration] = useState<number>(60);

  const windowStartOptionsForDay = useMemo<string[]>(() => {
    if (!selectedTutorId || !selectedDay) return [];
    const dayWindows = Object.values(state.availabilityWindows)
      .filter((w) => w.tutorId === selectedTutorId && w.date === selectedDay);
    if (dayWindows.length === 0) return [];
    const daySlotsAll = Object.values(state.slots)
      .filter((s) => s.tutorId === selectedTutorId && s.date === selectedDay);
    const now = new Date();
    const options = new Set<string>();
    for (const w of dayWindows) {
      const wStart = toMinutes(w.startTime);
      const wEnd = toMinutes(w.endTime);
      for (let tm = wStart; tm + windowDuration <= wEnd; tm += WINDOW_STEP_MIN) {
        const candidateEnd = tm + windowDuration;
        const overlapsExisting = daySlotsAll.some((s) => {
          const sStart = toMinutes(s.startTime);
          const sEnd = sStart + s.durationMinutes;
          return tm < sEnd && sStart < candidateEnd;
        });
        if (overlapsExisting) continue;
        if (isFutureSlot({ date: selectedDay, startTime: minutesToTime(tm) } as Slot, now)) {
          options.add(minutesToTime(tm));
        }
      }
    }
    return Array.from(options).sort();
  }, [selectedTutorId, selectedDay, windowDuration, state.availabilityWindows, state.slots]);

  const hasAnyWindowsForDay = useMemo(() => {
    if (!selectedTutorId || !selectedDay) return false;
    return Object.values(state.availabilityWindows).some(
      (w) => w.tutorId === selectedTutorId && w.date === selectedDay
    );
  }, [selectedTutorId, selectedDay, state.availabilityWindows]);

  const [pendingBooking, setPendingBooking] = useState<PendingBooking | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const selectedTutor = selectedTutorId ? state.users[selectedTutorId] : undefined;

  const bookingSubjectOptions = useMemo<string[]>(
    () => (selectedTutor ? subjectLabelsForTutor(selectedTutor) : []),
    [selectedTutor]
  );

  const previewSlot = useMemo(() => {
    if (!pendingBooking) return null;
    return pendingBooking.kind === 'fixed'
      ? {
          date: pendingBooking.slot.date,
          startTime: pendingBooking.slot.startTime,
          durationMinutes: pendingBooking.slot.durationMinutes,
        }
      : { date: pendingBooking.date, startTime: pendingBooking.startTime, durationMinutes: pendingBooking.duration };
  }, [pendingBooking]);

  // Automatic first-class discount, if this student still qualifies.
  // Re-checked after each booking (paymentInfo changes).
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

  const showPaymentDetails = isActingAsParent || !effectiveStudent?.parentId;

  const [bundleMode, setBundleMode] = useState(false);
  const [selectedSlotIds, setSelectedSlotIds] = useState<Set<string>>(new Set());
  const [bundleDiscountCode, setBundleDiscountCode] = useState('');
  const [bundleDiscountError, setBundleDiscountError] = useState<string | null>(null);
  const [bundleSubjects, setBundleSubjects] = useState<Record<string, string>>({});
  const [bundleSubmitting, setBundleSubmitting] = useState(false);

  const selectedSlots = useMemo<Slot[]>(
    () => Array.from(selectedSlotIds)
      .map((id) => state.slots[id])
      .filter((s): s is Slot => Boolean(s)),
    [selectedSlotIds, state.slots]
  );
  const selectedTotal = useMemo(
    () => selectedSlots.reduce((sum, s) => sum + amountForSlot(s.durationMinutes, bundleSubjects[s.id] ?? null), 0),
    [selectedSlots, bundleSubjects]
  );

  // The subject sets the price, so every class in a bundle needs one.
  const bundleSubjectsChosen = selectedSlots.every((s) => Boolean(bundleSubjects[s.id]));

  const toggleBundleMode = () => {
    if (!bundleMode && !bundleDiscountCode) {
      const pending = getPendingReferralCode();
      if (pending) setBundleDiscountCode(pending);
    }
    setBundleMode((prev) => !prev);
    setSelectedSlotIds(new Set());
    setBundleDiscountCode('');
    setBundleDiscountError(null);
  };

  const toggleSlotSelection = (slotId: string) => {
    if (!selectedSlotIds.has(slotId)) {
      // Fill the subject in when there is only one, or it matches the filter.
      const only = bookingSubjectOptions.length === 1 ? bookingSubjectOptions[0] : undefined;
      const guess = only ?? bookingSubjectOptions.find((label) => label === subjectFilter);
      setBundleSubjects((prev) => {
        const next = { ...prev };
        if (guess) next[slotId] = guess;
        else delete next[slotId];
        return next;
      });
    }
    setSelectedSlotIds((prev) => {
      const next = new Set(prev);
      if (next.has(slotId)) next.delete(slotId);
      else next.add(slotId);
      return next;
    });
    if (bundleDiscountError) setBundleDiscountError(null);
  };

  const handleBundleCheckout = async () => {
    if (!effectiveStudent || selectedSlotIds.size < MIN_BUNDLE_SIZE || !bundleSubjectsChosen) return;
    setBundleSubmitting(true);
    setBundleDiscountError(null);
    try {
      const result = await bookSlotsBundle(
        selectedSlots.map((s) => ({ slotId: s.id, subject: bundleSubjects[s.id] })),
        effectiveStudent.id,
        bundleDiscountCode.trim() || undefined
      );
      if ('error' in result) {
        toast.error('One of those sessions was just taken — please reselect.');
        return;
      }
      toast.success(`${selectedSlots.length} sessions booked`);
      settlePendingReferralCode(bundleDiscountCode, result.discountError);
      if (result.discountError) {
        const messages: Record<string, string> = {
          not_found: "That discount code wasn't valid, so the bundle was booked at full price.",
          already_redeemed: 'That discount code has already been used — booked at full price.',
          wrong_type: "That code isn't valid for bundles — booked at full price.",
          wrong_duration: "That code didn't match — booked at full price.",
          expired: 'That discount code has expired — booked at full price.',
          ...REFERRAL_ERROR_MESSAGES,
        };
        toast.info(messages[result.discountError] ?? 'The discount code could not be applied.');
      } else if (result.payment.discountApplied) {
        toast.success(`Code ${result.payment.discountCode} applied`);
      }
      setPaymentInfo(result.payment);
      setBundleMode(false);
      setSelectedSlotIds(new Set());
      setBundleDiscountCode('');
    } catch {
      toast.error("Couldn't reach the server — check your connection and try again.");
    } finally {
      setBundleSubmitting(false);
    }
  };

  const handleConfirm = async (subject: string | null, discountCode: string | null) => {
    if (!pendingBooking) return;
    if (!effectiveStudent) {
      toast.error('You need to be signed in to book a slot.');
      setPendingBooking(null);
      return;
    }
    try {
      if (pendingBooking.kind === 'fixed') {
        const result = await bookSlot(pendingBooking.slot.id, effectiveStudent.id, subject, discountCode ?? undefined);
        if ('error' in result) {
          toast.error('That slot was just taken');
        } else {
          toast.success('Booking confirmed');
          settlePendingReferralCode(discountCode, result.discountError);
          if (discountCode && result.discountError) {
            const messages: Record<string, string> = {
              not_found: "That discount code wasn't valid, so the session was booked at full price.",
              already_redeemed: 'That discount code has already been used — booked at full price.',
              wrong_type: "That code isn't valid for single sessions — booked at full price.",
              wrong_duration: "That code didn't match this session length — booked at full price.",
              expired: 'That discount code has expired — booked at full price.',
              ...REFERRAL_ERROR_MESSAGES,
            };
            toast.info(messages[result.discountError] ?? 'The discount code could not be applied.');
          }
          setPaymentInfo(result.payment);
        }
      } else {
        if (!selectedTutorId) return;
        const result = await bookAvailabilityWindow({
          tutorId: selectedTutorId,
          date: pendingBooking.date,
          startTime: pendingBooking.startTime,
          durationMinutes: pendingBooking.duration,
          subject,
          discountCode: discountCode ?? undefined,
          studentId: effectiveStudent.id,
        });
        if ('error' in result) {
          toast.error('That time was just taken — pick another.');
        } else {
          toast.success('Booking confirmed');
          settlePendingReferralCode(discountCode, result.discountError);
          if (discountCode && result.discountError) {
            const messages: Record<string, string> = {
              not_found: "That discount code wasn't valid, so the session was booked at full price.",
              already_redeemed: 'That discount code has already been used — booked at full price.',
              wrong_type: "That code isn't valid for single sessions — booked at full price.",
              wrong_duration: "That code didn't match this session length — booked at full price.",
              expired: 'That discount code has expired — booked at full price.',
              ...REFERRAL_ERROR_MESSAGES,
            };
            toast.info(messages[result.discountError] ?? 'The discount code could not be applied.');
          }
          setPaymentInfo(result.payment);
        }
      }
    } catch {
      toast.error("Couldn't reach the server — check your connection and try again.");
    }
    setPendingBooking(null);
  };

  const handleSwitchAccount = () => { void signOut({ callbackUrl: '/' }); };

  // Matching tutors are shown as a list (not a dropdown) so it is obvious
  // that there is more than one to choose from. Long lists are collapsed to
  // the first few, always keeping the selected tutor visible.
  const visibleTutors = filteredTutors.filter(
    (tutor, idx) => showAllTutors || idx < TUTOR_PREVIEW_COUNT || tutor.id === selectedTutorId
  );
  // With a subject filter on, show the subject(s) that matched; otherwise all of them.
  const tutorSubjectLabels = (tutor: User): string[] =>
    tutor.subjects
      .filter((ts) => subjectFilter === 'all' || filterCategoryLabel(ts) === subjectFilter)
      .map(formatTutorSubject);

  const levelAllLabel = isUniSupportSelected
    ? 'All countries'
    : isEgzaminSelected
    ? 'All subjects'
    : t.browse.levelAll;

  if (state.dataLoaded && currentUser && currentUser.role !== 'student' && !isActingAsParent) {
    return (
      <div className="p-6">This page is for students.</div>
    );
  }

  return (
    <main className={`mx-auto w-full max-w-3xl px-4 pt-8 sm:px-6 ${bundleMode && selectedSlotIds.size > 0 ? 'pb-48 sm:pb-24' : 'pb-28 sm:pb-24'}`}>
      <PageHeader>
        <Button variant="ghost" size="icon" aria-label="Notifications"
          onClick={() => router.push('/notifications')} className="h-10 w-10">
          <Bell className="h-[18px] w-[18px]" />
        </Button>
        <Button
          variant="ghost"
          onClick={() => router.push(isActingAsParent ? '/parent' : '/student/bookings')}
          className="h-10"
        >
          My bookings
        </Button>
        <Button variant="ghost" onClick={() => router.push('/checks')} className="h-10">Work checks</Button>
        <Button variant="ghost" onClick={() => router.push('/referrals')} className="h-10">Refer a friend</Button>
        <Button variant="ghost" onClick={() => router.push('/materials')} className="h-10 max-sm:hidden">Materials</Button>
        <Button variant="ghost" onClick={() => router.push('/messages')} className="h-10 max-sm:hidden">Messages</Button>
        <Button variant="ghost" onClick={() => router.push('/account')} className="h-10">Account</Button>
        <Button variant="ghost" onClick={handleSwitchAccount} className="h-10">Switch account</Button>
      </PageHeader>

      <div className="mb-6 space-y-1">
        <p className="eyebrow">Browse</p>
        <h1 className="font-display text-3xl text-foreground sm:text-4xl">Available sessions</h1>
        {isActingAsParent && (
          <p className="text-sm text-muted-foreground">
            {linkedStudent ? `Booking for ${linkedStudent.name}` : 'Booking under your own account'}
          </p>
        )}
      </div>

      {firstClassOffer && (
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-[#0E2A47] px-4 py-3 text-white">
          <span className="shrink-0 font-display text-3xl text-[#7CD8C5]">−{firstClassOffer.percent}%</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Your first class is {firstClassOffer.percent}% off, no code needed</span>
            <span className="block text-xs text-white/75">
              IB, SAT and university applications, any class length. Applied automatically when you book one class (not &ldquo;Book multiple&rdquo;).
            </span>
            <span className="mt-0.5 block text-xs text-white/75">Pierwsze zajęcia −{firstClassOffer.percent}%, rabat naliczy się automatycznie.</span>
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={() => router.push('/referrals')}
        className="group mb-6 flex w-full items-center gap-3 rounded-xl border border-[#16B8A7]/30 bg-accent px-4 py-3 text-left transition-colors hover:border-[#16B8A7]/60"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#16B8A7] text-white">
          <Gift className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">Refer a friend — you both get 50&nbsp;zł</span>
          <span className="block text-balance text-xs text-muted-foreground">Poleć znajomego — oboje dostajecie 50&nbsp;zł zniżki</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-accent-foreground transition-transform group-hover:translate-x-0.5" />
      </button>

      {!state.dataLoaded ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : tutors.length === 0 ? (
        <EmptyState>No tutors have joined yet. Switch to a tutor account to publish slots.</EmptyState>
      ) : (
        <div className="space-y-6">
          <section
            aria-labelledby="find-tutor-heading"
            className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5"
          >
            <h2 id="find-tutor-heading" className="text-sm font-semibold text-foreground">Find a tutor</h2>

            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t.browse.searchPlaceholder}
                aria-label={t.browse.searchPlaceholder}
                className="w-full rounded-lg border border-border bg-background py-2.5 pr-3 pl-9 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:py-2 sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">Subjects</span>
                <Select value={subjectFilter} onValueChange={(value) => setSubjectFilter(value ?? 'all')}>
                  <SelectTrigger className="w-full data-[size=default]:h-11 sm:data-[size=default]:h-8">
                    <SelectValue placeholder={t.browse.subjectLabel}>
                      {(value: string) => (value === 'all' ? t.browse.subjectAll : value)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t.browse.subjectAll}</SelectItem>
                    {groupedSubjectOptions.map(({ curriculum, items }) => (
                      <SelectGroup key={curriculum}>
                        <SelectLabel>{curriculum}</SelectLabel>
                        {items.map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">
                  {isUniSupportSelected ? 'Country' : isEgzaminSelected ? 'Subject' : 'Level'}
                </span>
                <Select value={levelFilter} onValueChange={(value) => setLevelFilter(value ?? 'all')}>
                  <SelectTrigger className="w-full data-[size=default]:h-11 sm:data-[size=default]:h-8">
                    <SelectValue
                      placeholder={
                        isUniSupportSelected
                          ? 'Country / University'
                          : isEgzaminSelected
                          ? 'Which subject?'
                          : t.browse.levelLabel
                      }
                    >
                      {(value: string) => (value === 'all' ? levelAllLabel : value)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{levelAllLabel}</SelectItem>
                    {isUniSupportSelected ? (
                      countryOptions.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))
                    ) : isEgzaminSelected ? (
                      egzaminSubjectOptions.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))
                    ) : (
                      <>
                        <SelectItem value="HL">HL</SelectItem>
                        <SelectItem value="SL">SL</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </label>
            </div>

            {filteredTutors.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-6 text-center">
                <p className="text-sm font-medium text-foreground">{t.browse.noMatchesTitle}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t.browse.noMatchesBody}</p>
                <button
                  type="button"
                  onClick={() => setRequestModalOpen(true)}
                  className="mt-2 py-2 text-sm font-medium text-[#16B8A7] hover:underline sm:mt-3 sm:py-0"
                >
                  {t.subjectRequest.emptyStatePrompt}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {filteredTutors.length === 1 ? '1 tutor' : `${filteredTutors.length} tutors`}
                  {subjectFilter !== 'all' ? ' for this subject' : ' available'}
                </p>
                <div role="radiogroup" aria-label="Tutors" className="space-y-2">
                  {visibleTutors.map((tutor) => {
                    const isSelected = tutor.id === selectedTutorId;
                    const labels = tutorSubjectLabels(tutor);
                    return (
                      <div
                        key={tutor.id}
                        className={`rounded-xl border transition-colors ${
                          isSelected
                            ? 'border-[#16B8A7] bg-[#16B8A7]/5'
                            : 'border-border hover:border-[#16B8A7]/50'
                        }`}
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setSelectedTutorId(tutor.id)}
                          className="flex w-full items-center gap-3 p-3 text-left"
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                              isSelected ? 'bg-[#16B8A7] text-white' : 'bg-muted text-foreground'
                            }`}
                          >
                            {initialsOf(tutor.name)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-foreground">{tutor.name}</span>
                            <span
                              className={`block text-xs ${
                                nextTimeByTutor.has(tutor.id) ? 'font-medium text-accent-foreground' : 'text-muted-foreground'
                              }`}
                            >
                              {formatNextTime(nextTimeByTutor.get(tutor.id))}
                            </span>
                            {labels.length > 0 && (
                              <span className={`block text-xs text-muted-foreground ${isSelected ? '' : 'truncate'}`}>
                                {labels.join(' · ')}
                              </span>
                            )}
                          </span>
                          {isSelected && <Check aria-hidden className="h-5 w-5 shrink-0 text-[#16B8A7]" />}
                        </button>
                        {isSelected && (
                          <div className="px-3 pb-3">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => router.push(`/messages/${tutor.id}`)}
                              className="h-10 w-full gap-1.5 bg-background sm:h-8 sm:w-auto"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Message {tutor.name}
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {filteredTutors.length > TUTOR_PREVIEW_COUNT && (
                  <button
                    type="button"
                    onClick={() => setShowAllTutors((prev) => !prev)}
                    className="w-full rounded-lg py-2.5 text-sm font-medium text-[#16B8A7] hover:underline sm:py-2"
                  >
                    {showAllTutors ? 'Show fewer tutors' : `Show all ${filteredTutors.length} tutors`}
                  </button>
                )}
              </div>
            )}

            <div className="border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setRequestModalOpen(true)}
                className="py-1 text-sm font-medium text-[#16B8A7] hover:underline sm:py-0"
              >
                {t.browse.requestSubjectLink}
              </button>
            </div>
          </section>

          {filteredTutors.length > 0 && (
            <section
              aria-labelledby="choose-time-heading"
              className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 id="choose-time-heading" className="text-sm font-semibold text-foreground">Choose a time</h2>
                  {selectedTutor && (
                    <p className="truncate text-xs text-muted-foreground">with {selectedTutor.name}</p>
                  )}
                </div>
                <Button
                  variant={bundleMode ? 'default' : 'outline'}
                  size="sm"
                  onClick={toggleBundleMode}
                  className="h-10 shrink-0 sm:h-8"
                >
                  {bundleMode ? 'Cancel selection' : 'Book multiple'}
                </Button>
              </div>

              {bundleMode && (
                <div className="rounded-lg border border-[#16B8A7]/40 bg-[#16B8A7]/5 px-4 py-3">
                  <p className="text-sm text-foreground">
                    Select two or more sessions below, from any tutor, then pay for them together.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedSlotIds.size} session{selectedSlotIds.size === 1 ? '' : 's'} selected
                    {selectedSlots.length > 0 && bundleSubjectsChosen ? ` · ${selectedTotal} PLN` : ''}
                  </p>
                  {selectedSlots.length > 0 && (
                    <ul className="mt-3 space-y-3">
                      {selectedSlots.map((s) => {
                        const tutor = state.users[s.tutorId];
                        const options = tutor ? subjectLabelsForTutor(tutor) : [];
                        return (
                          <li key={s.id} className="space-y-1">
                            <p className="text-xs font-medium text-foreground">
                              {formatDDMM(s.date)} at {s.startTime} · {tutor?.name}
                            </p>
                            <Select
                              value={bundleSubjects[s.id] ?? null}
                              onValueChange={(value) => { if (value) setBundleSubjects((prev) => ({ ...prev, [s.id]: value })); }}
                            >
                              <SelectTrigger className="w-full bg-background data-[size=default]:h-11 sm:data-[size=default]:h-8" aria-label="Subject for this session">
                                <SelectValue placeholder="Choose a subject" />
                              </SelectTrigger>
                              <SelectContent>
                                {options.map((label) => (
                                  <SelectItem key={label} value={label}>{label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {daysWithAvailability.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-6 text-center">
                  <p className="text-sm text-muted-foreground">
                    No open slots for {selectedTutor?.name ?? 'this tutor'} right now.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSlotRequestModalOpen(true)}
                    className="mt-2 py-2 text-sm font-medium text-[#16B8A7] hover:underline sm:mt-3 sm:py-0"
                  >
                    Request a time
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center justify-between rounded-lg bg-muted/40 p-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Previous day"
                      disabled={!canGoPrev}
                      onClick={goPrev}
                      className="h-11 w-11 sm:h-9 sm:w-9"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <div className="text-center">
                      <p className="text-sm font-medium text-foreground">
                        {selectedDay ? formatWeekday(selectedDay) : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {selectedDay ? formatDDMM(selectedDay) : ''}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Next day"
                      disabled={!canGoNext}
                      onClick={goNext}
                      className="h-11 w-11 sm:h-9 sm:w-9"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>

                  {slotsOnDay.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Fixed sessions
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {slotsOnDay.map((slot) => {
                          const isSelected = selectedSlotIds.has(slot.id);
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => bundleMode ? toggleSlotSelection(slot.id) : setPendingBooking({ kind: 'fixed', slot })}
                              className={`rounded-lg border px-3 py-3 text-sm font-medium transition-colors sm:py-2 ${
                                isSelected
                                  ? 'border-[#16B8A7] bg-[#16B8A7]/10 text-[#16B8A7]'
                                  : 'border-border text-foreground hover:border-[#16B8A7] hover:text-[#16B8A7]'
                              }`}
                            >
                              {slot.startTime}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {!bundleMode && hasAnyWindowsForDay && (
                    <div>
                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Choose your own length
                      </p>

                      <div className="mb-3 w-36">
                        <Select value={String(windowDuration)} onValueChange={(v) => setWindowDuration(Number(v))}>
                          <SelectTrigger className="w-full data-[size=default]:h-11 sm:data-[size=default]:h-8" aria-label="Session length">
                            <SelectValue>{(value: string) => `${value} min`}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {DURATION_OPTIONS.map((d) => (
                              <SelectItem key={d} value={String(d)}>{d} min</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {windowStartOptionsForDay.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No open availability long enough for {windowDuration} min on this day.
                        </p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {windowStartOptionsForDay.map((startTime) => (
                            <button
                              key={startTime}
                              type="button"
                              onClick={() => {
                                if (!selectedDay) return;
                                setPendingBooking({ kind: 'window', date: selectedDay, startTime, duration: windowDuration });
                              }}
                              className="rounded-lg border border-border px-3 py-3 text-sm font-medium text-foreground transition-colors hover:border-[#16B8A7] hover:text-[#16B8A7] sm:py-2"
                            >
                              {startTime}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {!bundleMode && (
                    <div className="border-t border-border pt-3">
                      <button
                        type="button"
                        onClick={() => setSlotRequestModalOpen(true)}
                        className="py-1 text-sm font-medium text-[#16B8A7] hover:underline sm:py-0"
                      >
                        Don&apos;t see a time that works? Request one
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      <BookingConfirmModal
        open={pendingBooking !== null}
        onOpenChange={(nextOpen) => { if (!nextOpen) setPendingBooking(null); }}
        tutorName={selectedTutor?.name ?? ''}
        slot={previewSlot}
        subjectOptions={bookingSubjectOptions}
        firstClassOffer={firstClassOffer}
        onConfirm={handleConfirm}
      />

      {paymentInfo && (
        <div className="fixed inset-0 z-50 flex overflow-y-auto bg-black/40 px-4 py-6">
          <div className="m-auto w-full max-w-sm rounded-xl bg-background p-6 shadow-xl">
            <h2 className="font-display text-2xl text-foreground">Booking confirmed</h2>
            {showPaymentDetails ? (
              <>
                <p className="mt-2 text-sm text-muted-foreground">
                  Please transfer payment within 48 hours using the details below.
                </p>
                {paymentInfo.discountApplied && (
                  <p className="mt-2 text-sm text-[#16B8A7]">
                    {paymentInfo.discountCode === FIRST_CLASS_CODE
                      ? 'Your first-class discount has been applied.'
                      : `Discount code ${paymentInfo.discountCode} applied!`}
                  </p>
                )}
                <div className="mt-4 space-y-2 break-words rounded-lg border border-border p-4 text-sm">
                  <p><span className="text-muted-foreground">Reference: </span>{paymentInfo.referenceCode}</p>
                  <p><span className="text-muted-foreground">Amount: </span>{paymentInfo.amount} {paymentInfo.currency}</p>
                  <p><span className="text-muted-foreground">Account holder: </span>{paymentInfo.bankDetails.accountHolder}</p>
                  <p><span className="text-muted-foreground">IBAN: </span>{paymentInfo.bankDetails.iban}</p>
                  <p><span className="text-muted-foreground">Bank: </span>{paymentInfo.bankDetails.bankName}</p>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Your session is booked. Your parent will handle payment for this session.
              </p>
            )}
            <Button className="mt-6 w-full" onClick={() => setPaymentInfo(null)}>Done</Button>
          </div>
        </div>
      )}

      {bundleMode && selectedSlotIds.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-2px_12px_rgba(0,0,0,0.06)]">
          <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">
                {selectedSlotIds.size} session{selectedSlotIds.size === 1 ? '' : 's'}{bundleSubjectsChosen ? ` · ${selectedTotal} PLN` : ''}
              </p>
              {selectedSlotIds.size < MIN_BUNDLE_SIZE && (
                <p className="text-xs text-muted-foreground">Select at least {MIN_BUNDLE_SIZE} sessions to book as a bundle.</p>
              )}
              {selectedSlotIds.size >= MIN_BUNDLE_SIZE && !bundleSubjectsChosen && (
                <p className="text-xs text-muted-foreground">Choose a subject for each session to see the price.</p>
              )}
              {bundleDiscountError && <p className="text-xs text-destructive">{bundleDiscountError}</p>}
            </div>
            <Input
              type="text"
              value={bundleDiscountCode}
              onChange={(e) => { setBundleDiscountCode(e.target.value); if (bundleDiscountError) setBundleDiscountError(null); }}
              placeholder="Discount code (optional)"
              className="h-11 w-full text-base sm:h-9 sm:w-48 sm:text-sm"
            />
            <Button
              disabled={selectedSlotIds.size < MIN_BUNDLE_SIZE || !bundleSubjectsChosen || bundleSubmitting}
              onClick={() => void handleBundleCheckout()}
              className="h-11 sm:h-8 sm:shrink-0"
            >
              {bundleSubmitting ? 'Booking…' : 'Book & Pay'}
            </Button>
          </div>
        </div>
      )}

      {!(bundleMode && selectedSlotIds.size > 0) && <MobileTabBar />}

      <SubjectRequestModal open={requestModalOpen} onOpenChange={setRequestModalOpen} />
      {selectedTutorId && (
        <SlotRequestModal
          open={slotRequestModalOpen}
          onOpenChange={setSlotRequestModalOpen}
          tutorId={selectedTutorId}
        />
      )}
    </main>
  );
}
