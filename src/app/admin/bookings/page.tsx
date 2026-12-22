import { auth } from '@/auth';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { sql } from '@/lib/db';
import { ADMIN_EMAIL, amountForSlot, referenceCodeForSlot } from '@/lib/payment';
import { isValidOutcomeStatus, type OutcomeStatus } from '@/lib/slot-outcome';
import { rowToUser } from '@/lib/db-mappers';
import { CancellationEmailToggle } from '@/components/cancellation-email-toggle';
import { AdminBookingsTable, type AdminBooking } from './AdminBookingsTable';
import { AdminBookForm, type BookFormTutor, type BookFormStudent } from './AdminBookForm';
import { AdminPaymentCodeForm, type PayableStudent } from './AdminPaymentCodeForm';

export const dynamic = 'force-dynamic';

// Every booked class, with the status the tutor (or admin) marked.
// Cancelled classes are freed by the cancel route, so they no longer appear;
// classes moved via the tutor's Reschedule show at their new date with the
// status cleared. The table groups classes by what the admin needs to do.
export default async function AdminBookingsPage() {
  const session = await auth();
  if (session?.user?.email !== ADMIN_EMAIL) {
    notFound();
  }

  const rows = await sql`
    SELECT
      s.id,
      to_char(s.date, 'YYYY-MM-DD') AS date,
      s.start_time,
      s.duration_minutes,
      s.subject,
      s.payment_status,
      s.amount,
      s.discount_code,
      s.outcome_status,
      s.outcome_set_by,
      s.payment_batch_id,
      s.booked_by_student_id,
      pb.reference_code AS batch_reference,
      pb.status AS batch_status,
      pb.amount AS batch_amount,
      tutor.name AS tutor_name,
      student.name AS student_name,
      ((s.date + s.start_time::time + make_interval(mins => s.duration_minutes))
        AT TIME ZONE 'Europe/Warsaw') < now() AS has_ended
    FROM slots s
    JOIN users tutor ON tutor.id = s.tutor_id
    LEFT JOIN users student ON student.id = s.booked_by_student_id
    LEFT JOIN payment_batches pb ON pb.id = s.payment_batch_id
    WHERE s.status = 'booked'
    ORDER BY s.date DESC, s.start_time DESC
  `;

  const [tutorRows, studentRows] = await Promise.all([
    sql`SELECT * FROM users WHERE role = 'tutor' ORDER BY name`,
    sql`SELECT * FROM users WHERE role = 'student' ORDER BY name`,
  ]);
  const bookTutors: BookFormTutor[] = tutorRows.map((row) => {
    const tutor = rowToUser(row);
    const subjects = tutor.subjects.map((ts) => {
      if (ts.subject === 'Other' && ts.detail) return ts.detail;
      if (ts.subject === 'Egzamin ósmoklasisty' && ts.detail) return `Egzamin ósmoklasisty – ${ts.detail}`;
      if (ts.subject === 'Polska Matura' && ts.detail) return `Polska Matura – ${ts.detail}`;
      return ts.subject;
    });
    return { id: tutor.id, name: tutor.name, subjects };
  });
  const bookStudents: BookFormStudent[] = studentRows.map((row) => ({
    id: row.id as string,
    name: row.name as string,
    email: (row.email as string | null) ?? '',
  }));

  const bookings: AdminBooking[] = rows.map((row) => {
    const durationMinutes = Number(row.duration_minutes);
    const subject = (row.subject as string | null) ?? null;
    const rawOutcome = row.outcome_status as string | null;
    const outcome: OutcomeStatus | null =
      rawOutcome && isValidOutcomeStatus(rawOutcome) ? rawOutcome : null;
    const batchId = (row.payment_batch_id as string | null) ?? null;
    return {
      id: row.id as string,
      date: row.date as string,
      startTime: row.start_time as string,
      durationMinutes,
      tutorName: row.tutor_name as string,
      studentName: (row.student_name as string | null) ?? 'Unknown',
      subject,
      // What the student was actually charged (after discounts); list price for older slots
      amount: row.amount != null ? Number(row.amount) : amountForSlot(durationMinutes, subject),
      discountCode: (row.discount_code as string | null) ?? null,
      paymentStatus: row.payment_status === 'paid' ? 'paid' : 'unpaid',
      outcome,
      outcomeSetBy: (row.outcome_set_by as string | null) ?? null,
      hasEnded: Boolean(row.has_ended),
      batchId,
      batchStatus: (row.batch_status as string | null) ?? null,
      reference: batchId
        ? ((row.batch_reference as string | null) ?? 'Bundle')
        : referenceCodeForSlot(row.id as string),
    };
  });

  // Per student: classes a new payment code can cover, and codes still pending.
  // Rows are newest first, so walk them backwards to list the soonest first.
  const payable = new Map<string, PayableStudent>();
  for (const row of [...rows].reverse()) {
    const id = row.booked_by_student_id as string | null;
    if (!id || row.payment_status === 'paid') continue;
    const batchId = row.payment_batch_id as string | null;
    const isPending = batchId !== null && row.batch_status === 'unpaid';
    const free = row.outcome_status === 'tutor_absence' || row.outcome_status === 'moved_per_policy';
    if (!isPending && free) continue;
    const entry = payable.get(id) ?? { id, name: (row.student_name as string | null) ?? 'Unknown', classes: [], pending: [] };
    if (isPending) {
      let code = entry.pending.find((c) => c.batchId === batchId);
      if (!code) {
        code = { batchId, reference: row.batch_reference as string, amount: Number(row.batch_amount), dates: [] };
        entry.pending.push(code);
      }
      code.dates.push(row.date as string);
    } else {
      entry.classes.push({
        id: row.id as string,
        date: row.date as string,
        // The same sum the payment route charges.
        amount: row.amount != null
          ? Number(row.amount)
          : amountForSlot(Number(row.duration_minutes), (row.subject as string | null) ?? null),
        hadCode: batchId !== null,
      });
    }
    payable.set(id, entry);
  }
  const payableStudents = Array.from(payable.values()).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto">
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold">Bookings</h1>
        <Link href="/admin/work-checks" className="text-sm text-[#16B8A7] hover:underline">Work checks →</Link>
        <Link href="/admin/referrals" className="text-sm text-[#16B8A7] hover:underline">Referrals →</Link>
      </div>
      <p className="mb-6 text-sm text-muted-foreground">
        Students pay for Completed, Student absence and Moved outside policy. Tutor absence and Moved
        per policy are free for the student — if they already paid, the class shows under Refund / credit.
      </p>
      <CancellationEmailToggle
        scope="admin"
        description="Email me whenever a tutor, student or parent cancels a session."
      />
      <AdminBookForm tutors={bookTutors} students={bookStudents} />
      <AdminPaymentCodeForm students={payableStudents} />
      <AdminBookingsTable bookings={bookings} />
    </div>
  );
}
