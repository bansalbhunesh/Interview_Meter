import { NextResponse } from "next/server";

function stripHtml(input: string) {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitle(html: string) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1]?.trim() || "Target role";
}

function extractMetaDescription(html: string) {
  const match = html.match(
    /<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']/i,
  );
  return match?.[1]?.trim() || "";
}

function normalizeRoleTitle(rawTitle: string) {
  return rawTitle
    .split("|")[0]
    .split(" - ")[0]
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { url?: string };
    const url = body.url?.trim();

    if (!url) {
      return NextResponse.json(
        { ok: false, error: "Job URL is required." },
        { status: 400 },
      );
    }

    const parsedUrl = new URL(url);

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return NextResponse.json(
        { ok: false, error: "Only http/https URLs are supported." },
        { status: 400 },
      );
    }

    const response = await fetch(url, {
      signal: AbortSignal.timeout(12_000),
      headers: {
        "User-Agent": "InterviewOS/1.0",
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        { ok: false, error: `Could not fetch URL (${response.status}).` },
        { status: 502 },
      );
    }

    const html = await response.text();
    const title = extractTitle(html);
    const description = extractMetaDescription(html);
    const text = stripHtml(html).slice(0, 9000);

    return NextResponse.json({
      ok: true,
      title: normalizeRoleTitle(title),
      jobDescription: `${title}\n\n${description}\n\n${text}`,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Could not import that URL. Some job sites block automated reads.",
      },
      { status: 500 },
    );
  }
}
