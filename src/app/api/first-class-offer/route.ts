import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { isSelfOrLinkedParent } from '@/lib/parent-access';
import { getFirstClassOffer } from '@/lib/discount';

export const dynamic = 'force-dynamic';

// Whether this student still gets the automatic first-class discount.
// Display only: the booking routes check again when they apply it.
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  }
  const studentId = new URL(req.url).searchParams.get('studentId') || session.user.id;
  if (!(await isSelfOrLinkedParent(session.user.id, studentId))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  return NextResponse.json({ offer: await getFirstClassOffer(studentId) });
}
