import { NextResponse } from "next/server";

const INDEXNOW_KEY = "c0d3447eddec6385046f371a394a2639";
const BASE_URL = "https://mujaaco.com";

const SEARCH_ENGINES = [
  { name: "Bing", url: "https://www.bing.com/indexnow" },
  { name: "Yandex", url: "https://yandex.com/indexnow" },
  { name: "Seznam", url: "https://indexnow.seznam.cz/indexnow" },
  { name: "IndexNow", url: "https://api.indexnow.org/indexnow" },
];

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

async function getSiteUrls(): Promise<string[]> {
  const urls = new Set<string>([
    `${BASE_URL}/sitemap.xml`,
    `${BASE_URL}/feed.xml`,
    `${BASE_URL}/atom.xml`,
    `${BASE_URL}/llms.txt`,
    `${BASE_URL}/llms-full.txt`,
  ]);

  try {
    const res = await fetch(`${BASE_URL}/sitemap.xml`, {
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      const xml = await res.text();
      for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        urls.add(match[1].trim());
      }
    }
  } catch {
    // sitemap unreachable — fall back to the feeds listed above
  }

  return [...urls];
}

async function submit(urls: string[]) {
  const results: Array<{ engine: string; status: number; detail?: string }> =
    [];

  await Promise.allSettled(
    SEARCH_ENGINES.map(async ({ name, url }) => {
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({
            host: "mujaaco.com",
            key: INDEXNOW_KEY,
            urlList: urls.slice(0, 10000),
          }),
          signal: AbortSignal.timeout(15000),
        });
        const body = await r.text().catch(() => "");
        results.push({
          engine: name,
          status: r.status,
          detail: r.ok ? undefined : body,
        });
      } catch (e) {
        results.push({
          engine: name,
          status: 0,
          detail: e instanceof Error ? e.message : "failed",
        });
      }
    }),
  );

  return results;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const urls = await getSiteUrls();
  const results = await submit(urls);

  return NextResponse.json({
    success: true,
    submitted: urls.length,
    results,
  });
}
