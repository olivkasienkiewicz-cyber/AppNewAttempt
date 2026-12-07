import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { ADMIN_EMAIL } from '@/lib/payment';
import { runPaymentReminders } from '@/lib/payment-reminders';

export const dynamic = 'force-dynamic';

// Runs once a day via Vercel Cron (see vercel.json). Each run only emails
// families whose unpaid class is due: first reminder 48h after the class,
// then again every 2 days until it's marked paid (see payment-reminders.ts).
//
// Who may call it:
//  - Vercel Cron. If the CRON_SECRET env var is set, Vercel sends it as
//    "Authorization: Bearer <CRON_SECRET>" and only that is accepted. If it
//    isn't set, the cron's "vercel-cron" user agent is accepted instead, so
//    the job still runs. That fallback is safe enough because the job only
//    sends reminders that are already due, once per 2-day window, and a cron caller
//    only gets counts back, never family emails. Set CRON_SECRET to lock it.
//  - The admin, logged in, from a browser:
//      /api/cron/payment-reminders?dry=1   -> preview who WOULD be emailed
//      /api/cron/payment-reminders         -> run it now
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const isCron = secret
    ? req.headers.get('authorization') === `Bearer ${secret}`
    : (req.headers.get('user-agent') ?? '').startsWith('vercel-cron');

  let isAdmin = false;
  if (!isCron) {
    const session = await auth();
    isAdmin = session?.user?.email === ADMIN_EMAIL;
    if (!isAdmin) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
  }

  const dryRun = new URL(req.url).searchParams.get('dry') === '1';
  const result = await runPaymentReminders({ dryRun });

  if (!isAdmin) {
    // Cron callers only see counts, never who was emailed.
    return NextResponse.json({
      dryRun: result.dryRun,
      skipped: result.skipped,
      recipients: result.recipients.length,
      sent: result.sent,
    });
  }
  return NextResponse.json(result);
}
