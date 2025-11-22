import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  if (!q) {
    return new Response(JSON.stringify({ suggestions: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  const endpoint = `https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q=${encodeURIComponent(q)}`;
  try {
    const res = await fetch(endpoint, {
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; AgenticYouTubeBot/1.0)'
      },
      // 10s timeout via AbortController
      cache: 'no-store',
      next: { revalidate: 0 },
    });

    if (!res.ok) {
      throw new Error(`Suggest endpoint failed: ${res.status}`);
    }

    const data = (await res.json()) as unknown;
    // Expected format: [query, [suggestions...], ...]
    let suggestions: string[] = [];
    if (Array.isArray(data) && Array.isArray(data[1])) {
      suggestions = data[1] as string[];
    }

    return new Response(JSON.stringify({ suggestions }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ suggestions: [], error: 'failed_to_fetch' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }
}
