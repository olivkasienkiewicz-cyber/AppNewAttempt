// Remembers which tutor a visitor picked on the public Tutors page, so the
// booking page can preselect them — including after a login in the same tab.
// Public profiles and tutor accounts aren't linked in the database, so they
// are matched by name (ignoring case, spacing and Polish diacritics).
const KEY = 'studilly_book_tutor';

export function normalizeTutorName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ')
    .trim();
}

export function rememberTutor(name: string): void {
  try { sessionStorage.setItem(KEY, name); } catch { /* storage unavailable */ }
}

export function readRememberedTutor(): string | null {
  try { return sessionStorage.getItem(KEY); } catch { return null; }
}

export function forgetTutor(): void {
  try { sessionStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
