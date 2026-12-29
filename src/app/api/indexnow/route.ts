const INDEXNOW_KEY = "c0d3447eddec6385046f371a394a2639";

const SEARCH_ENGINES = [
  "https://www.bing.com/indexnow",
  "https://yandex.com/indexnow",
  "https://indexnow.seznam.cz/indexnow",
  "https://api.indexnow.org/indexnow",
];

async function notifyIndexNow(urls: string[]) {
  const results: Array<{ engine: string; status: number }> = [];

  await Promise.allSettled(
    SEARCH_ENGINES.map(async (engine) => {
      try {
        const response = await fetch(engine, {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({
            host: "mujaaco.com",
            key: INDEXNOW_KEY,
            urlList: urls.slice(0, 100),
          }),
          signal: AbortSignal.timeout(15000),
        });
        results.push({
          engine: new URL(engine).hostname,
          status: response.status,
        });
      } catch {
        results.push({ engine: new URL(engine).hostname, status: 0 });
      }
    }),
  );

  return results;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key");
  const url = searchParams.get("url");

  if (key !== INDEXNOW_KEY) {
    return Response.json({ error: "Invalid key" }, { status: 401 });
  }

  if (!url) {
    return Response.json({ error: "url parameter required" }, { status: 400 });
  }

  const results = await notifyIndexNow([url]);

  return Response.json({ success: true, submitted: [url], results });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { key, urls } = body;

    if (key !== INDEXNOW_KEY) {
      return Response.json({ error: "Invalid key" }, { status: 401 });
    }

    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return Response.json({ error: "urls array required" }, { status: 400 });
    }

    const results = await notifyIndexNow(urls);

    return Response.json({
      success: true,
      submitted: urls.length,
      results,
    });
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
}
