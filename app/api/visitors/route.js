import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const COUNTER_KEY = "tejasjsolanki_portfolio_visitors";

async function fetchUpstash(inc) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const endpoint = inc ? `${url}/incr/${COUNTER_KEY}` : `${url}/get/${COUNTER_KEY}`;
  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = await res.json();
  const count = typeof data?.result === "number" ? data.result : parseInt(data?.result ?? "0", 10);
  return Number.isNaN(count) ? null : count;
}

async function fetchCounterApi(inc) {
  const url = inc
    ? "https://api.counterapi.dev/v1/tejasjsolanki_portfolio/visitors/up"
    : "https://api.counterapi.dev/v1/tejasjsolanki_portfolio/visitors";

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "TejasSolankiPortfolio/2.0",
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      const count = typeof data.count === "number" ? data.count : parseInt(data.count, 10);
      if (!Number.isNaN(count)) return count;
    }
  } finally {
    clearTimeout(timeoutId);
  }
  return null;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const inc = searchParams.get("inc") === "1" || searchParams.get("inc") === "true";

  try {
    const upstashCount = await fetchUpstash(inc);
    if (upstashCount !== null) {
      return NextResponse.json({ count: upstashCount, source: "upstash" });
    }

    const counterApiCount = await fetchCounterApi(inc);
    if (counterApiCount !== null) {
      return NextResponse.json({ count: counterApiCount, source: "counterapi" });
    }
  } catch {
    // Graceful offline fallback
  }

  return NextResponse.json({ count: null, status: "offline" });
}
