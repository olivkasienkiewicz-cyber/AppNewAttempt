import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { sql } from '@/lib/db';
import { ADMIN_EMAIL } from '@/lib/payment';
import { isSelfOrLinkedParent } from '@/lib/parent-access';
import { sendEmail } from '@/lib/email';

// Cancels a pending (unpaid) payment batch so its sessions can be paid for
// again in a different combination. The batch row is kept as 'cancelled' so a
// late transfer can still be matched to its reference. Batches with a discount
// code (the code is already redeemed) or with an already-paid session are left
// alone. The admin can cancel any other pending batch; a student or linked
// parent only their own, and only while all its classes are still ahead.
export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  }
  const { id: batchId } = await context.params;

  const [batch] = await sql`SELECT student_id, reference_code, amount FROM payment_batches WHERE id = ${batchId}`;
  if (!batch) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const isAdmin = session.user.email === ADMIN_EMAIL;
  if (!isAdmin && !(await isSelfOrLinkedParent(session.user.id, batch.student_id as string))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  // One statement, so the batch and its sessions change together.
  const slotRows = await sql`
    WITH released AS (
      UPDATE payment_batches b SET status = 'cancelled'
      WHERE b.id = ${batchId}
        AND b.status = 'unpaid'
        AND b.discount_code IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM slots p WHERE p.payment_batch_id = b.id AND p.payment_status = 'paid'
        )
        AND (${isAdmin}::boolean OR NOT EXISTS (
          SELECT 1 FROM slots h WHERE h.payment_batch_id = b.id
            AND ((h.date + h.start_time::time) AT TIME ZONE 'Europe/Warsaw') <= now()
        ))
      RETURNING b.id
    )
    UPDATE slots SET payment_batch_id = NULL
    WHERE payment_batch_id IN (SELECT id FROM released)
    RETURNING id
  `;
  if (slotRows.length === 0) {
    return NextResponse.json({ error: 'not_releasable' }, { status: 409 });
  }

  // Tell the admin, in case a transfer with the old reference still arrives.
  if (!isAdmin) {
    await sendEmail({
      to: ADMIN_EMAIL,
      subject: `Payment code cancelled — ${batch.reference_code}`,
      html: `<p>A family cancelled payment code <strong>${batch.reference_code}</strong> (${Number(batch.amount).toFixed(2)} PLN). If a transfer with this reference arrives, mark the classes paid by hand.</p>`,
    }).catch((err) => console.error('Failed to send code cancellation notice:', err));
  }

  return NextResponse.json({ ok: true, releasedSlotIds: slotRows.map((r) => r.id) });
}
