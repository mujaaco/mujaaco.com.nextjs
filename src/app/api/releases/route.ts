import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOPIC_CHANNEL_ID = "UCN4NnkaqAlCx2yjrIMELdaw";

export async function GET() {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        apiKeyConfigured: false,
        error:
          "YOUTUBE_API_KEY is not set in the environment. Add it in Vercel → Settings → Environment Variables, then redeploy.",
      },
      { status: 500 },
    );
  }

  const params = new URLSearchParams({
    part: "snippet,contentDetails,id",
    channelId: TOPIC_CHANNEL_ID,
    maxResults: "50",
    key: apiKey,
  });

  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/playlists?${params.toString()}`,
    );

    const body = await res.json();

    return NextResponse.json({
      apiKeyConfigured: true,
      httpStatus: res.status,
      totalResults: body?.pageInfo?.totalResults ?? null,
      items: (body?.items ?? []).map(
        (item: { id: string; snippet?: { title?: string } }) => ({
          id: item.id,
          title: item.snippet?.title ?? null,
        }),
      ),
      error: body?.error ?? null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        apiKeyConfigured: true,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
