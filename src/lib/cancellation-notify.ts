import { sql } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { ADMIN_EMAIL, amountForSlot } from '@/lib/payment';
import type { Slot } from '@/lib/store';

export type CancelledBy = 'tutor' | 'student' | 'parent';

// Emails the tutor (only when the student side cancelled) and the admin
// (always) about a cancelled session, unless they switched these emails off.
// `slot` must be the booking as it was BEFORE it was freed. Never throws:
// the cancellation itself has already succeeded by the time this runs.
export async function sendCancellationEmails(args: {
  slot: Slot;
  cancelledBy: CancelledBy;
  isLate: boolean; // less than 24 hours before the start
}): Promise<void> {
  const { slot, cancelledBy, isLate } = args;
  try {
    const [tutorRows, studentRows, adminRows] = await Promise.all([
      sql`SELECT name, email, cancel_email_tutor FROM users WHERE id = ${slot.tutorId}`,
      sql`SELECT name, email FROM users WHERE id = ${slot.bookedByStudentId}`,
      sql`SELECT cancel_email_admin FROM users WHERE email = ${ADMIN_EMAIL}`,
    ]);
    const tutor = tutorRows[0];
    const student = studentRows[0];
    const tutorName = (tutor?.name as string | null) ?? 'a tutor';
    const studentName = (student?.name as string | null) ?? 'a student';
    const tutorEmail = tutor?.email as string | null | undefined;

    const [, mm, dd] = slot.date.split('-');
    const when = `${dd}.${mm} at ${slot.startTime}`;
    const who = { tutor: `${tutorName} (tutor)`, student: `${studentName} (student)`, parent: `${studentName}'s parent` }[cancelledBy];
    const timing = isLate ? 'Less than 24 hours before the session' : 'More than 24 hours before the session';

    const sendToAdmin = adminRows[0]?.cancel_email_admin !== false;
    // When the admin is also the tutor, the admin email already covers it.
    const sendToTutor =
      cancelledBy !== 'tutor' &&
      Boolean(tutorEmail) &&
      tutor?.cancel_email_tutor !== false &&
      !(sendToAdmin && tutorEmail === ADMIN_EMAIL);

    const sends: Promise<void>[] = [];
    if (sendToTutor && tutorEmail) {
      sends.push(
        sendEmail({
          to: tutorEmail,
          subject: `Session cancelled — ${when}`,
          html: emailHtml(
            [
              ['Student', studentName],
              ['Subject', slot.subject ?? '—'],
              ['Date', when],
              ['Cancelled by', who],
              ['Notice', timing],
            ],
            'This time is open for booking again. You can switch these emails off on the Notifications page.'
          ),
        })
      );
    }
    if (sendToAdmin) {
      const amount = slot.amount ?? amountForSlot(slot.durationMinutes, slot.subject);
      const paid = slot.paymentStatus === 'paid';
      sends.push(
        sendEmail({
          to: ADMIN_EMAIL,
          subject: `Session cancelled — ${studentName} × ${tutorName} — ${when}`,
          html: emailHtml(
            [
              ['Student', `${studentName} (${(student?.email as string | null) ?? '—'})`],
              ['Tutor', tutorName],
              ['Subject', slot.subject ?? '—'],
              ['Date', when],
              ['Cancelled by', who],
              ['Notice', timing],
              ['Payment', `${amount.toFixed(2)} PLN — ${paid ? 'already paid' : 'not paid'}`],
            ],
            `${paid ? 'This session was already paid for, so check whether a refund or credit is due. ' : ''}You can switch these emails off on the admin bookings page.`
          ),
        })
      );
    }
    await Promise.all(sends);
  } catch (err) {
    console.error('Failed to send cancellation emails:', err);
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function emailHtml(rows: [string, string][], footer: string): string {
  return `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Session cancelled</h2>
      <table style="width: 100%; border-collapse: collapse;">
        ${rows
          .map(
            ([label, value]) =>
              `<tr><td style="padding: 4px 0; color: #666;">${label}</td><td style="padding: 4px 0; text-align: right;">${escapeHtml(value)}</td></tr>`
          )
          .join('')}
      </table>
      <p style="color: #666; font-size: 13px;">${footer}</p>
    </div>
  `;
}
