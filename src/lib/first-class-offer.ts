import { curriculumForSubject } from '@/lib/subjects';

// The new-student offer that is applied automatically at booking. The code
// itself lives in discount_codes, so its limits, percentage and expiry are
// managed there: once the code expires, the automatic discount stops too.
// Safe to import in the browser (no database access).
export const FIRST_CLASS_CODE = 'IBSTUDENTS50';

// Groups a code can be limited to via discount_codes.allowed_subject_groups.
export type DiscountSubjectGroup = 'ib' | 'sat' | 'university_applications';

export type FirstClassOffer = { percent: number; subjectGroups: string[] | null };

export function discountSubjectGroup(subject: string | null | undefined): DiscountSubjectGroup | null {
  if (!subject) return null;
  if (subject.startsWith('SAT Preparation')) return 'sat';
  if (subject.startsWith('University Application Support')) return 'university_applications';
  // Same grouping as the subject dropdown, so custom IB subjects saved under
  // "Other" (TOK, Extended Essay, Polish A) count as IB too.
  if (curriculumForSubject(subject) === 'IB Diploma') return 'ib';
  return null;
}

export function offerCoversSubject(offer: FirstClassOffer, subject: string | null | undefined): boolean {
  if (offer.subjectGroups === null) return true;
  const group = discountSubjectGroup(subject);
  return group !== null && offer.subjectGroups.includes(group);
}
