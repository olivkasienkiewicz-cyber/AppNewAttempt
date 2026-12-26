import type { AvailabilityWindow, Slot } from '@/lib/store';

// Lengths a student can pick inside a tutor's flexible availability.
export const FLEXIBLE_DURATIONS = [60, 90, 120];
const STEP_MIN = 30;

// One bookable time. `slotId` is set when the tutor published that exact
// slot; otherwise the time was cut out of a flexible availability window.
// Students see no difference between the two.
export type OpenTime = {
  key: string;
  tutorId: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  slotId: string | null;
};

export function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function toTime(mins: number): string {
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

function isFuture(date: string, startTime: string, now: Date): boolean {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm).getTime() > now.getTime();
}

type Span = { tutorId: string; date: string; startTime: string; durationMinutes: number };

export function overlaps(a: Span, b: Span): boolean {
  if (a.tutorId !== b.tutorId || a.date !== b.date) return false;
  const aStart = toMinutes(a.startTime);
  const bStart = toMinutes(b.startTime);
  return aStart < bStart + b.durationMinutes && bStart < aStart + a.durationMinutes;
}

// Every open time, grouped by tutor and sorted earliest first.
export function openTimesByTutor(
  slots: Slot[],
  windows: AvailabilityWindow[],
  now = new Date()
): Map<string, OpenTime[]> {
  const byKey = new Map<string, OpenTime>();
  const add = (span: Span, slotId: string | null) => {
    const key = `${span.tutorId}|${span.date}|${span.startTime}|${span.durationMinutes}`;
    if (!byKey.has(key)) byKey.set(key, { ...span, key, slotId });
  };

  for (const s of slots) {
    if (s.status === 'free' && isFuture(s.date, s.startTime, now)) {
      add({ tutorId: s.tutorId, date: s.date, startTime: s.startTime, durationMinutes: s.durationMinutes }, s.id);
    }
  }
  for (const w of windows) {
    const daySlots = slots.filter((s) => s.tutorId === w.tutorId && s.date === w.date);
    for (const durationMinutes of FLEXIBLE_DURATIONS) {
      for (let tm = toMinutes(w.startTime); tm + durationMinutes <= toMinutes(w.endTime); tm += STEP_MIN) {
        const span = { tutorId: w.tutorId, date: w.date, startTime: toTime(tm), durationMinutes };
        if (!isFuture(w.date, span.startTime, now) || daySlots.some((s) => overlaps(span, s))) continue;
        add(span, null);
      }
    }
  }

  const byTutor = new Map<string, OpenTime[]>();
  for (const time of byKey.values()) {
    const list = byTutor.get(time.tutorId) ?? [];
    list.push(time);
    byTutor.set(time.tutorId, list);
  }
  for (const list of byTutor.values()) {
    list.sort((a, b) =>
      `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`) || a.durationMinutes - b.durationMinutes
    );
  }
  return byTutor;
}
