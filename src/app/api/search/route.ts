import { NextRequest } from 'next/server';
import { parseStringPromise } from 'xml2js';

export const dynamic = 'force-dynamic';

function safeString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  if (!q) {
    return new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  const endpoint = `https://www.youtube.com/feeds/videos.xml?search_query=${encodeURIComponent(q)}`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; AgenticYouTubeBot/1.0)'
      },
      cache: 'no-store',
      next: { revalidate: 0 },
    });
    if (!res.ok) {
      throw new Error(`Search feed failed: ${res.status}`);
    }

    const xml = await res.text();
    const parsed = await parseStringPromise(xml, {
      explicitArray: false,
      mergeAttrs: true,
      ignoreAttrs: false,
    });

    const feed = parsed?.feed;
    const entries = feed?.entry ? (Array.isArray(feed.entry) ? feed.entry : [feed.entry]) : [];

    const items = entries.map((entry: any) => {
      const mediaGroup = entry['media:group'] || {};
      const thumbnails = mediaGroup['media:thumbnail'];
      const thumbnailUrl = Array.isArray(thumbnails)
        ? thumbnails[0]?.url
        : thumbnails?.url;

      const linkHref = Array.isArray(entry.link)
        ? entry.link.find((l: any) => l.rel === 'alternate')?.href || entry.link[0]?.href
        : entry.link?.href;

      const videoId = safeString(entry['yt:videoId']);

      return {
        id: videoId,
        title: safeString(entry.title),
        author: safeString(entry.author?.name),
        published: safeString(entry.published),
        link: linkHref || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : ''),
        thumbnail: thumbnailUrl || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : ''),
      };
    });

    return new Response(JSON.stringify({ items }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ items: [], error: 'failed_to_fetch' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }
}
