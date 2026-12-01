import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const GITHUB_USERNAME = "Tejas3545";

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

async function fetchViaGraphQL(token) {
  const query = `
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "TejasSolankiPortfolio/2.0",
    },
    body: JSON.stringify({ query, variables: { login: GITHUB_USERNAME } }),
    cache: "no-store",
  });

  if (!res.ok) return null;
  const json = await res.json();
  const calendar = json?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendar) return null;

  return {
    totalContributions: calendar.totalContributions,
    weeks: calendar.weeks.map((week) =>
      week.contributionDays.map((day) => ({
        date: day.date,
        count: day.contributionCount,
        level: LEVEL_MAP[day.contributionLevel] ?? 0,
      }))
    ),
    source: "github-graphql",
  };
}

async function fetchViaPublicApi() {
  const res = await fetch(
    `https://github-contributions-api.jogruber.de/v4/${GITHUB_USERNAME}?y=last`,
    {
      headers: {
        "User-Agent": "TejasSolankiPortfolio/2.0",
        Accept: "application/json",
      },
      cache: "no-store",
    }
  );

  if (!res.ok) return null;
  const data = await res.json();
  const contributions = Array.isArray(data?.contributions) ? data.contributions : [];
  if (contributions.length === 0) return null;

  // Group flat daily list into 7-day weeks (columns)
  const weeks = [];
  for (let i = 0; i < contributions.length; i += 7) {
    weeks.push(
      contributions.slice(i, i + 7).map((d) => ({
        date: d.date,
        count: d.count ?? 0,
        level: d.level ?? 0,
      }))
    );
  }

  const totalContributions =
    typeof data?.total?.lastYear === "number"
      ? data.total.lastYear
      : contributions.reduce((sum, d) => sum + (d.count || 0), 0);

  return {
    totalContributions,
    weeks: weeks.slice(-53),
    source: "github-public",
  };
}

export async function GET() {
  try {
    const token = process.env.GITHUB_TOKEN;
    let payload = null;

    if (token) {
      payload = await fetchViaGraphQL(token);
    }

    if (!payload) {
      payload = await fetchViaPublicApi();
    }

    if (payload) {
      return NextResponse.json(payload, {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      });
    }
  } catch {
    // Fall through to error response
  }

  return NextResponse.json(
    { error: "Unable to fetch GitHub contributions" },
    { status: 502 }
  );
}
