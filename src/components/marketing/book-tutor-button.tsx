'use client';

import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { rememberTutor } from '@/lib/tutor-intent';

// "Book a class" under each tutor on the public Tutors page. Opens booking
// with this tutor preselected, via login first for signed-out visitors.
export function BookTutorButton({ tutorName, label }: { tutorName: string; label: string }) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const role = (session?.user as { role?: 'tutor' | 'student' | 'parent' | null } | undefined)?.role;

  if (role === 'tutor') return null;

  const handleClick = () => {
    rememberTutor(tutorName);
    if (status !== 'authenticated') router.push('/login');
    else router.push(role ? '/student' : '/post-login');
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`${label}: ${tutorName}`}
      className="mt-5 w-full rounded-full bg-[#16B8A7] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#129888] sm:w-auto"
    >
      {label}
    </button>
  );
}
