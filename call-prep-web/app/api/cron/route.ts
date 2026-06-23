/**
 * Vercel Cron — runs every Monday at 9am CST (14:00 UTC).
 * Calls the Railway backend's calendar-check endpoint, which runs the full
 * pipeline and posts briefs to ClickUp for any calls in the trigger window.
 *
 * Vercel automatically passes Authorization: Bearer <CRON_SECRET>.
 * The Railway app validates the same secret via x-cron-secret header.
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const railwayUrl = process.env.RAILWAY_URL;
  if (!railwayUrl) {
    return Response.json({ error: "RAILWAY_URL not configured" }, { status: 500 });
  }

  try {
    const res = await fetch(`${railwayUrl}/api/cron/calendar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-cron-secret": cronSecret ?? "",
      },
    });

    const body = await res.json().catch(() => ({}));
    return Response.json({ triggered: true, upstream: body }, { status: res.ok ? 200 : res.status });
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
}
