import { NextResponse } from 'next/server';
import { requestSchema, reviewRequest } from '../../../lib/review';
import { reviewWithAi } from '../../../lib/ai-review';

// Three Gemini attempts of up to 11 seconds each, plus a little room.
export const maxDuration = 40;

const noStore = { headers: { 'Cache-Control': 'no-store' } };

// Best effort only: each server instance keeps its own count. It stops one visitor from
// using up the shared Gemini quota by clicking repeatedly.
const AI_LIMIT = 8;
const AI_WINDOW = 60_000;
const recent = new Map<string, number[]>();
function overLimit(who: string) {
  const now = Date.now();
  if (recent.size > 1000) recent.clear();
  const calls = (recent.get(who) ?? []).filter((t) => now - t < AI_WINDOW);
  if (calls.length >= AI_LIMIT) return true;
  recent.set(who, [...calls, now]);
  return false;
}

export async function GET() {
  return NextResponse.json({ aiAvailable: Boolean(process.env.GEMINI_API_KEY) }, noStore);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid request.' }, { status: 400 });

  const { text, mode } = parsed.data;
  const standard = (notice?: string) =>
    NextResponse.json({ ...reviewRequest(text), method: 'rules', ...(notice ? { notice } : {}) }, noStore);
  if (mode !== 'ai') return standard();
  if (!process.env.GEMINI_API_KEY) return standard('AI suggestions are not set up here. This is the standard review.');
  if (overLimit(request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local'))
    return standard('Too many AI reviews in a minute. This is the standard review; try AI again shortly.');
  try {
    return NextResponse.json(await reviewWithAi(text), noStore);
  } catch (error) {
    // Log the reason only, never the client's message.
    console.error('AI review failed:', error instanceof Error ? error.message : 'unknown error');
    return standard('AI review is unavailable right now. The standard review is ready to edit and copy.');
  }
}
