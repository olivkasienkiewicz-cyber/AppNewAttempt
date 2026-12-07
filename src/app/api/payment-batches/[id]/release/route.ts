import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { sql } from '@/lib/db';
import { ADMIN_EMAIL } from '@/lib/payment';

// Admin-only: cancels a pending (unpaid) payment batch so its sessions can be
// paid for again in a different combination. The batch row is kept as
// 'cancelled' so a late transfer can still be matched to its reference.
// Batches with a discount code (the code is already redeemed) or with an
// already-paid session are left alone.
export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.email || session.user.email !== ADMIN_EMAIL) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const { id: batchId } = await context.params;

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
      RETURNING b.id
    )
    UPDATE slots SET payment_batch_id = NULL
    WHERE payment_batch_id IN (SELECT id FROM released)
    RETURNING id
  `;
  if (slotRows.length === 0) {
    return NextResponse.json({ error: 'not_releasable' }, { status: 409 });
  }

  return NextResponse.json({ ok: true, releasedSlotIds: slotRows.map((r) => r.id) });
}
