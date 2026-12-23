'use client';

import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

export function StartBookingButton({ label, className = '' }: { label: string; className?: string }) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const role = (session?.user as { role?: 'tutor' | 'student' | 'parent' | null } | undefined)?.role;
  const href =
    status !== 'authenticated' ? '/login' : role === 'student' || role === 'parent' ? '/student' : '/post-login';
  return (
    <button
      type="button"
      onClick={() => router.push(href)}
      className={`rounded-full bg-[#16B8A7] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#129888] ${className}`}
    >
      {label}
    </button>
  );
}
