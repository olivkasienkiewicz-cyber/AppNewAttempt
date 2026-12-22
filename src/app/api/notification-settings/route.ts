import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { sql } from '@/lib/db';
import { ADMIN_EMAIL } from '@/lib/payment';

export const dynamic = 'force-dynamic';

// The signed-in user's own switches for "session cancelled" emails.
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  }
  const rows = await sql`
    SELECT cancel_email_tutor, cancel_email_admin FROM users WHERE id = ${session.user.id}
  `;
  if (rows.length === 0) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  return NextResponse.json({
    tutor: Boolean(rows[0].cancel_email_tutor),
    admin: Boolean(rows[0].cancel_email_admin),
  });
}

// Body: { scope: 'tutor' | 'admin', enabled: boolean }
export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }
  const { scope, enabled } = (body ?? {}) as { scope?: unknown; enabled?: unknown };
  if ((scope !== 'tutor' && scope !== 'admin') || typeof enabled !== 'boolean') {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }
  if (scope === 'admin') {
    if (session.user.email !== ADMIN_EMAIL) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    await sql`UPDATE users SET cancel_email_admin = ${enabled} WHERE id = ${session.user.id}`;
  } else {
    await sql`UPDATE users SET cancel_email_tutor = ${enabled} WHERE id = ${session.user.id}`;
  }
  return NextResponse.json({ ok: true });
}
