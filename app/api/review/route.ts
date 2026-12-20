import { NextResponse } from 'next/server';
import { requestSchema, reviewRequest } from '../../../lib/review';

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 }); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request.' }, { status: 400 });
  return NextResponse.json(reviewRequest(parsed.data.text), { headers: { 'Cache-Control': 'no-store' } });
}
