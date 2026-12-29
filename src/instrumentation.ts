const INDEXNOW_KEY = "c0d3447eddec6385046f371a394a2639";
const BASE_URL = "https://mujaaco.com";

export async function register() {
  // Only submit once the production server is actually running (not during
  // `next build`). Submitting during build happens before the deployment is
  // live, so the search engines can't verify the key file yet and respond 403.
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE === "phase-production-server"
  ) {
    const urls = [
      `${BASE_URL}/sitemap.xml`,
      `${BASE_URL}/feed.xml`,
      `${BASE_URL}/atom.xml`,
      `${BASE_URL}/llms.txt`,
    ];

    const pings = [
      { name: "Bing", url: "https://www.bing.com/indexnow" },
      { name: "Yandex", url: "https://yandex.com/indexnow" },
      { name: "Seznam", url: "https://indexnow.seznam.cz/indexnow" },
      { name: "IndexNow", url: "https://api.indexnow.org/indexnow" },
    ];

    for (const { name, url } of pings) {
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({
            host: "mujaaco.com",
            key: INDEXNOW_KEY,
            urlList: urls,
          }),
          signal: AbortSignal.timeout(5000),
        });
        const body = await r.text().catch(() => "");
        console.log(
          `[auto-index] ${r.ok ? "✅" : "⚠️"} ${name}: ${r.status}${r.ok ? "" : ` — ${body}`}`,
        );
      } catch {
        console.log(
          `[auto-index] ⚠️ ${name} unreachable (site may not be live yet)`,
        );
      }
    }
  }
}
