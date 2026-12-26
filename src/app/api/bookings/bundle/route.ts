import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { sql } from '@/lib/db';
import { rowToSlot, rowToUser } from '@/lib/db-mappers';
import { referenceCodeForBatch, amountForSlot, BANK_DETAILS, ADMIN_EMAIL } from '@/lib/payment';
import { sendEmail } from '@/lib/email';
import { isSelfOrLinkedParent } from '@/lib/parent-access';
import { subjectLabelsForTutor } from '@/lib/subjects';
import { WINDOW_DURATIONS, isWindowTimeFree, toMinutes } from '@/lib/window-availability';
import { redeemDiscountCode } from '@/lib/discount';
import { randomUUID } from 'crypto';

type FixedItem = { kind: 'fixed'; slotId: string; subject: string };
type WindowItem = {
  kind: 'window'; tutorId: string; date: string; startTime: string; durationMinutes: number; subject: string;
};
type BundleItem = FixedItem | WindowItem;

const MIN_ITEMS = 2;
const MAX_ITEMS = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Each item is an existing free slot ({ slotId, subject }) or a time picked
// inside a tutor's availability window ({ tutorId, date, ..., subject }).
function parseItems(raw: unknown): BundleItem[] | null {
  if (!Array.isArray(raw) || raw.length < MIN_ITEMS || raw.length > MAX_ITEMS) return null;
  const out: BundleItem[] = [];
  const seenSlots = new Set<string>();
  for (const value of raw) {
    const r = (value ?? {}) as Record<string, unknown>;
    if (typeof r.subject !== 'string' || !r.subject.trim()) return null;
    const subject = r.subject.trim();
    if (typeof r.slotId === 'string') {
      if (!UUID.test(r.slotId) || seenSlots.has(r.slotId)) return null;
      seenSlots.add(r.slotId);
      out.push({ kind: 'fixed', slotId: r.slotId, subject });
      continue;
    }
    if (typeof r.tutorId !== 'string' || !UUID.test(r.tutorId)) return null;
    if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
    if (typeof r.startTime !== 'string' || !/^\d{2}:\d{2}$/.test(r.startTime)) return null;
    // 30-minute classes only exist for codes tied to that length.
    if (typeof r.durationMinutes !== 'number' || r.durationMinutes === 30 || !WINDOW_DURATIONS.includes(r.durationMinutes)) return null;
    out.push({
      kind: 'window', tutorId: r.tutorId, date: r.date, startTime: r.startTime,
      durationMinutes: r.durationMinutes, subject,
    });
  }
  return out;
}

export async function POST(req: Request) {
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
  const { items: rawItems, studentId: requestedStudentId, discountCode } = (body ?? {}) as {
    items?: unknown;
    studentId?: unknown;
    discountCode?: unknown;
  };
  const items = parseItems(rawItems);
  if (!items) {
    return NextResponse.json({ error: 'invalid_items' }, { status: 400 });
  }
  if (discountCode !== undefined && discountCode !== null && typeof discountCode !== 'string') {
    return NextResponse.json({ error: 'invalid_discount_code' }, { status: 400 });
  }

  const studentId = typeof requestedStudentId === 'string' && requestedStudentId ? requestedStudentId : session.user.id;
  if (!(await isSelfOrLinkedParent(session.user.id, studentId))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const fixed = items.filter((i): i is FixedItem => i.kind === 'fixed');
  const windows = items.filter((i): i is WindowItem => i.kind === 'window');

  // Each class needs a subject its tutor teaches: the subject sets the price.
  const slotIds = fixed.map((i) => i.slotId);
  const slotRows = slotIds.length > 0 ? await sql`SELECT id, tutor_id FROM slots WHERE id = ANY(${slotIds})` : [];
  const tutorIdBySlot = new Map(slotRows.map((r) => [r.id as string, r.tutor_id as string]));
  if (fixed.some((i) => !tutorIdBySlot.has(i.slotId))) {
    return NextResponse.json({ error: 'slots_not_available' }, { status: 409 });
  }
  const tutorIdOf = (i: BundleItem) => (i.kind === 'fixed' ? (tutorIdBySlot.get(i.slotId) as string) : i.tutorId);
  const tutorIds = Array.from(new Set(items.map(tutorIdOf)));
  const tutorRows = await sql`SELECT * FROM users WHERE id = ANY(${tutorIds}) AND role = 'tutor'`;
  const tutorById = new Map(tutorRows.map((r) => [r.id as string, { user: rowToUser(r), email: r.email as string | null }]));
  const subjectsValid = items.every((i) => {
    const tutor = tutorById.get(tutorIdOf(i));
    return tutor !== undefined && subjectLabelsForTutor(tutor.user).includes(i.subject);
  });
  if (!subjectsValid) {
    return NextResponse.json({ error: 'invalid_subject' }, { status: 400 });
  }

  // Flexible times: free with the tutor, and not overlapping each other.
  const windowsClash = windows.some((a, idx) =>
    windows.slice(idx + 1).some((b) => {
      if (a.tutorId !== b.tutorId || a.date !== b.date) return false;
      const aStart = toMinutes(a.startTime);
      const bStart = toMinutes(b.startTime);
      return aStart < bStart + b.durationMinutes && bStart < aStart + a.durationMinutes;
    })
  );
  const windowsFree = await Promise.all(
    windows.map((w) => isWindowTimeFree(w.tutorId, w.date, w.startTime, w.durationMinutes))
  );
  if (windowsClash || windowsFree.includes(false)) {
    return NextResponse.json({ error: 'slots_not_available' }, { status: 409 });
  }

  // Atomic-ish claim: only rows still 'free' get flipped to 'booked'. If
  // fewer rows come back than requested, someone else took one first —
  // we must not leave a partial bundle booked, so we roll those back.
  const claimed = slotIds.length > 0
    ? await sql`
        UPDATE slots s
        SET status = 'booked', booked_by_student_id = ${studentId}, booked_at = now(),
            subject = v.subject, discount_code = NULL
        FROM unnest(${slotIds}::uuid[], ${fixed.map((i) => i.subject)}::text[]) AS v(slot_id, subject)
        WHERE s.id = v.slot_id AND s.status = 'free'
        RETURNING s.*
      `
    : [];

  if (claimed.length !== slotIds.length) {
    if (claimed.length > 0) {
      const claimedIds = claimed.map((r) => r.id as string);
      await sql`
        UPDATE slots
        SET status = 'free', booked_by_student_id = NULL, booked_at = NULL, subject = NULL
        WHERE id = ANY(${claimedIds})
      `;
    }
    return NextResponse.json({ error: 'slots_not_available' }, { status: 409 });
  }

  const created = windows.length > 0
    ? await sql`
        INSERT INTO slots (tutor_id, date, start_time, duration_minutes, status, payment_status, booked_by_student_id, booked_at, subject)
        SELECT v.tutor_id, v.date, v.start_time, v.duration, 'booked', 'unpaid', ${studentId}, now(), v.subject
        FROM unnest(
          ${windows.map((w) => w.tutorId)}::uuid[], ${windows.map((w) => w.date)}::date[],
          ${windows.map((w) => w.startTime)}::text[], ${windows.map((w) => w.durationMinutes)}::int[],
          ${windows.map((w) => w.subject)}::text[]
        ) AS v(tutor_id, date, start_time, duration, subject)
        RETURNING *
      `
    : [];

  const slots = [...claimed, ...created]
    .map(rowToSlot)
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  const fullAmount = slots.reduce((sum, s) => sum + amountForSlot(s.durationMinutes, s.subject), 0);

  let finalAmount = fullAmount;
  let appliedCode: string | null = null;
  let discountError: string | null = null;

  if (typeof discountCode === 'string' && discountCode.trim().length > 0) {
    const result = await redeemDiscountCode(discountCode, studentId, fullAmount, 'batch');
    if (result.ok) {
      finalAmount = result.discountedAmount;
      appliedCode = result.code;
    } else {
      discountError = result.error;
    }
  }

  const batchId = randomUUID();
  const referenceCode = referenceCodeForBatch(batchId);
  const slotIdsClaimed = slots.map((s) => s.id);

  await sql`
    INSERT INTO payment_batches (id, reference_code, amount, currency, status, student_id, discount_code)
    VALUES (${batchId}, ${referenceCode}, ${finalAmount}, 'PLN', 'unpaid', ${studentId}, ${appliedCode})
  `;
  const updatedSlots = await sql`
    UPDATE slots SET payment_batch_id = ${batchId}, amount = NULL
    WHERE id = ANY(${slotIdsClaimed})
    RETURNING *
  `;

  const [studentRow] = await sql`SELECT * FROM users WHERE id = ${studentId}`;
  const student = studentRow ? rowToUser(studentRow) : null;
  const studentEmail = studentRow?.email as string | undefined;

  const payment = {
    referenceCode,
    amount: finalAmount,
    currency: 'PLN',
    bankDetails: BANK_DETAILS,
    discountApplied: appliedCode !== null,
    discountCode: appliedCode,
  };

  let payerEmail = studentEmail;
  if (student?.parentId) {
    const [parentRow] = await sql`SELECT * FROM users WHERE id = ${student.parentId}`;
    payerEmail = (parentRow?.email as string | undefined) ?? studentEmail;
  }

  const discountLine = appliedCode
    ? `<p style="color: #16B8A7;">Discount code <strong>${appliedCode}</strong> applied!</p>`
    : '';

  if (payerEmail) {
    await sendEmail({
      to: payerEmail,
      subject: `Payment for ${slots.length} sessions — Studilly`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2>Payment for ${slots.length} sessions</h2>
          <p>This transfer covers ${slots.length} newly booked sessions for ${student?.name ?? 'the student'}.</p>
          ${discountLine}
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 4px 0; color: #666;">Account holder</td><td style="padding: 4px 0; text-align: right;">${BANK_DETAILS.accountHolder}</td></tr>
            <tr><td style="padding: 4px 0; color: #666;">IBAN</td><td style="padding: 4px 0; text-align: right;">${BANK_DETAILS.iban}</td></tr>
            <tr><td style="padding: 4px 0; color: #666;">Bank</td><td style="padding: 4px 0; text-align: right;">${BANK_DETAILS.bankName}</td></tr>
            <tr><td style="padding: 4px 0; color: #666;">Amount</td><td style="padding: 4px 0; text-align: right;">${finalAmount.toFixed(2)} PLN</td></tr>
            <tr><td style="padding: 4px 0; color: #666;">Reference</td><td style="padding: 4px 0; text-align: right; font-weight: bold;">${referenceCode}</td></tr>
          </table>
          <p style="color: #666; font-size: 13px;">Please include the reference code exactly as shown so we can match your transfer to these sessions.</p>
        </div>
      `,
    }).catch((err) => console.error('Failed to send bundle payment email:', err));
  }

  const describe = (slot: (typeof slots)[number]) => {
    const [, mm, dd] = slot.date.split('-');
    return `${dd}.${mm} at ${slot.startTime} (${slot.durationMinutes} min) — ${slot.subject}`;
  };

  // Each tutor hears about their own classes, with the subjects.
  await Promise.all(
    tutorIds.map(async (tutorId) => {
      const own = slots.filter((slot) => slot.tutorId === tutorId);
      const tutor = tutorById.get(tutorId);
      await Promise.all(own.map((slot) => sql`
        INSERT INTO notifications (recipient_user_id, message, related_slot_id)
        VALUES (${tutorId}, ${`You have an upcoming meeting with ${student?.name ?? 'a student'}: ${describe(slot)}.`}, ${slot.id})
      `));
      if (tutor?.email) {
        await sendEmail({
          to: tutor.email,
          subject: `New booking — ${own.length} session${own.length === 1 ? '' : 's'} with ${student?.name ?? 'a student'}`,
          html: `
            <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
              <h2>New booking</h2>
              <p>Hi ${tutor.user.name},</p>
              <p><strong>${student?.name ?? 'A student'}</strong> booked with you:</p>
              <ul>${own.map((slot) => `<li>${describe(slot)}</li>`).join('')}</ul>
              <p style="color: #666; font-size: 13px;">You can add meeting links from your slot list in the app.</p>
            </div>
          `,
        });
      }
    })
  ).catch((err) => console.error('Failed to notify tutors about bundle:', err));

  await sendEmail({
    to: ADMIN_EMAIL,
    subject: `New bundle booking — ${student?.name ?? 'a student'} — ${slots.length} sessions`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2>New bundle booking</h2>
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 4px 0; color: #666;">Student</td><td style="padding: 4px 0; text-align: right;">${student?.name ?? 'Unknown'} (${studentEmail ?? '—'})</td></tr>
          <tr><td style="padding: 4px 0; color: #666;">Sessions</td><td style="padding: 4px 0; text-align: right;">${slots.map((slot) => `${tutorById.get(slot.tutorId)?.user.name ?? 'Tutor'}, ${describe(slot)}`).join('<br>')}</td></tr>
          ${appliedCode ? `<tr><td style="padding: 4px 0; color: #666;">Discount code</td><td style="padding: 4px 0; text-align: right;">${appliedCode}</td></tr>` : ''}
          <tr><td style="padding: 4px 0; color: #666;">Amount due</td><td style="padding: 4px 0; text-align: right;">${finalAmount.toFixed(2)} PLN</td></tr>
          <tr><td style="padding: 4px 0; color: #666;">Reference code</td><td style="padding: 4px 0; text-align: right; font-weight: bold;">${referenceCode}</td></tr>
        </table>
      </div>
    `,
  }).catch((err) => console.error('Failed to send admin bundle notification:', err));

  return NextResponse.json({
    batchId,
    payment,
    discountError,
    slots: updatedSlots.map(rowToSlot),
  }, { status: 201 });
}
