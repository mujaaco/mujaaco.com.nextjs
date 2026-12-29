export interface Release {
  id: string;
  title: string;
  itemCount?: number;
  publishedAt?: string;
}

// Official Artist Channel (@MujaaMusic)
const OAC_CHANNEL_ID = "UC1N2ppS1Ee0v3eBwhOwRR5A";
// Auto-generated "Mujaa - Topic" channel (owns the OLAK release playlists)
const TOPIC_CHANNEL_ID = "UCN4NnkaqAlCx2yjrIMELdaw";

interface YouTubePlaylistItem {
  id: string;
  snippet?: {
    title?: string;
    publishedAt?: string;
  };
  contentDetails?: {
    itemCount?: number;
  };
}

interface YouTubePlaylistsResponse {
  items?: YouTubePlaylistItem[];
}

interface YouTubeSearchItem {
  id?: {
    playlistId?: string;
  };
  snippet?: {
    title?: string;
    publishedAt?: string;
  };
}

interface YouTubeSearchResponse {
  items?: YouTubeSearchItem[];
}

function toRelease(
  id: string,
  snippet?: { title?: string; publishedAt?: string },
  itemCount?: number,
): Release | null {
  if (!id.startsWith("OLAK5uy")) return null;
  return {
    id,
    title: snippet?.title ?? "Release",
    itemCount,
    publishedAt: snippet?.publishedAt,
  };
}

async function fetchChannelPlaylists(
  apiKey: string,
  channelId: string,
): Promise<Release[]> {
  const params = new URLSearchParams({
    part: "snippet,contentDetails",
    channelId,
    maxResults: "50",
    key: apiKey,
  });

  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/playlists?${params.toString()}`,
    { next: { revalidate: 3600 } },
  );

  if (!res.ok) {
    console.error(
      `YouTube playlists.list error (${channelId}): ${res.status} ${await res.text()}`,
    );
    return [];
  }

  const data = (await res.json()) as YouTubePlaylistsResponse;
  return (data.items ?? [])
    .map((item) =>
      toRelease(item.id, item.snippet, item.contentDetails?.itemCount),
    )
    .filter((r): r is Release => r !== null);
}

async function searchChannelPlaylists(
  apiKey: string,
  channelId: string,
): Promise<Release[]> {
  const params = new URLSearchParams({
    part: "snippet",
    channelId,
    type: "playlist",
    order: "date",
    maxResults: "50",
    key: apiKey,
  });

  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
    { next: { revalidate: 3600 } },
  );

  if (!res.ok) {
    console.error(
      `YouTube search.list error (${channelId}): ${res.status} ${await res.text()}`,
    );
    return [];
  }

  const data = (await res.json()) as YouTubeSearchResponse;
  return (data.items ?? [])
    .map((item) =>
      item.id?.playlistId ? toRelease(item.id.playlistId, item.snippet) : null,
    )
    .filter((r): r is Release => r !== null);
}

export async function getReleases(): Promise<Release[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    console.warn("YOUTUBE_API_KEY is not configured — releases will be empty.");
    return [];
  }

  const collected = new Map<string, Release>();

  const add = (releases: Release[]) => {
    for (const release of releases) {
      if (!collected.has(release.id)) {
        collected.set(release.id, release);
      }
    }
  };

  const [oac, topic, searched] = await Promise.all([
    fetchChannelPlaylists(apiKey, OAC_CHANNEL_ID),
    fetchChannelPlaylists(apiKey, TOPIC_CHANNEL_ID),
    searchChannelPlaylists(apiKey, OAC_CHANNEL_ID),
  ]);

  add(oac);
  add(topic);
  add(searched);

  return [...collected.values()].sort((a, b) =>
    (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""),
  );
}
