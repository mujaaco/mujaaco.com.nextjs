import { unstable_cache } from "next/cache";

export interface Release {
  id: string;
  title: string;
}

// Official Artist Channel (@MujaaMusic)
const OAC_CHANNEL_ID = "UC1N2ppS1Ee0v3eBwhOwRR5A";
// Public web key used by YouTube's own web client (keyless, no API key needed)
const INNERTUBE_API_KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
const INNERTUBE_BROWSE_URL = "https://www.youtube.com/youtubei/v1/browse";

interface Title {
  content?: string;
  runs?: { text?: string }[];
}

interface LockupMetadata {
  lockupMetadataViewModel?: {
    title?: Title;
  };
}

function readTitle(title?: Title): string {
  if (title?.content) return title.content;
  if (title?.runs)
    return title.runs
      .map((r) => r.text ?? "")
      .join("")
      .trim();
  return "Release";
}

function extractReleases(data: unknown): Release[] {
  const releases: Release[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (!node || typeof node !== "object") return;

    const obj = node as Record<string, unknown>;
    const contentType = obj.contentType;
    const contentId = obj.contentId;

    if (
      contentType === "LOCKUP_CONTENT_TYPE_ALBUM" &&
      typeof contentId === "string" &&
      contentId.startsWith("OLAK") &&
      !seen.has(contentId)
    ) {
      seen.add(contentId);
      const metadata = (obj.metadata as LockupMetadata | undefined)
        ?.lockupMetadataViewModel;
      releases.push({
        id: contentId,
        title: readTitle(metadata?.title),
      });
    }

    for (const value of Object.values(obj)) walk(value);
  };

  walk(data);
  return releases;
}

async function fetchReleases(): Promise<Release[]> {
  try {
    const res = await fetch(
      `${INNERTUBE_BROWSE_URL}?key=${INNERTUBE_API_KEY}&prettyPrint=false`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: {
            client: {
              clientName: "WEB",
              clientVersion: "2.20240101.00.00",
              hl: "en",
            },
          },
          browseId: OAC_CHANNEL_ID,
        }),
      },
    );

    if (!res.ok) {
      console.error(`Innertube browse error: ${res.status}`);
      return [];
    }

    const data = await res.json();
    const releases = extractReleases(data);
    console.log(
      `getReleases: ${releases.length} releases`,
      releases.map((r) => r.title),
    );
    return releases;
  } catch (error) {
    console.error("Error fetching YouTube releases:", error);
    return [];
  }
}

export const getReleases = unstable_cache(fetchReleases, ["mujaa-releases"], {
  revalidate: 3600,
});
