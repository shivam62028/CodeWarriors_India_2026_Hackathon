import { NextResponse } from 'next/server';
import { requestSchema, reviewRequest } from '../../../lib/review';
import { reviewWithAi } from '../../../lib/ai-review';

export async function GET() {
  return NextResponse.json(
    { aiAvailable: Boolean(process.env.GEMINI_API_KEY) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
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
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request.' },
      { status: 400 },
    );
  if (parsed.data.mode === 'ai' && process.env.GEMINI_API_KEY) {
    try {
      return NextResponse.json(await reviewWithAi(parsed.data.text), {
        headers: { 'Cache-Control': 'no-store' },
      });
    } catch {
      return NextResponse.json(
        {
          ...reviewRequest(parsed.data.text),
          method: 'rules',
          notice: 'AI review is unavailable right now. The standard review is ready to edit and copy.',
        },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
  }
  return NextResponse.json(
    { ...reviewRequest(parsed.data.text), method: 'rules' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
