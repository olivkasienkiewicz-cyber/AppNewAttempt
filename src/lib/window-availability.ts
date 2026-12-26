import { sql } from '@/lib/db';

export const WINDOW_DURATIONS = [30, 60, 90, 120];

export function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

// True if the requested time sits inside one of the tutor's availability
// windows and doesn't overlap any of their existing slots.
export async function isWindowTimeFree(
  tutorId: string,
  date: string,
  startTime: string,
  durationMinutes: number
): Promise<boolean> {
  const start = toMinutes(startTime);
  const end = start + durationMinutes;
  const [windows, daySlots] = await Promise.all([
    sql`SELECT * FROM availability_windows WHERE tutor_id = ${tutorId} AND date = ${date}`,
    sql`SELECT * FROM slots WHERE tutor_id = ${tutorId} AND date = ${date}`,
  ]);
  const fits = windows.some((w) =>
    start >= toMinutes(String(w.start_time).slice(0, 5)) && end <= toMinutes(String(w.end_time).slice(0, 5))
  );
  if (!fits) return false;
  return !daySlots.some((s) => {
    const sStart = toMinutes(String(s.start_time).slice(0, 5));
    return start < sStart + Number(s.duration_minutes) && sStart < end;
  });
}
