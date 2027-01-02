import type { Env } from "./worker.ts";
async function google(env: Env, path: string, body: object) {
  const {
    GOOGLE_CLIENT_ID: client_id,
    GOOGLE_CLIENT_SECRET: client_secret,
    GOOGLE_REFRESH_TOKEN: refresh_token,
  } = env;
  if (!client_id || !client_secret || !refresh_token)
    throw Error("Calendar configuration incomplete");
  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id,
      client_secret,
      refresh_token,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!token.ok) throw Error("Calendar access failed");
  const { access_token } = await token.json();
  return fetch("https://www.googleapis.com/calendar/v3/" + path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + access_token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
}
export async function conflicts(env: Env, date: string) {
  if (!env.GOOGLE_CALENDAR_ID) return [];
  const from = Date.parse(date + "T00:00:00Z");
  const id = env.GOOGLE_CALENDAR_ID;
  const res = await google(env, "freeBusy", {
    timeMin: new Date(from - 86400000).toISOString(),
    timeMax: new Date(from + 2 * 86400000).toISOString(),
    items: [{ id }],
  });
  const calendar = (await res.json()).calendars?.[id];
  if (!res.ok || calendar?.errors?.length || !Array.isArray(calendar?.busy))
    throw Error("Calendar unavailable");
  return calendar.busy.map((b: { start: string; end: string }) => ({
    startUtc: b.start,
    endUtc: b.end,
    bufferMin: 15,
  }));
}
export async function calendarEvent(
  env: Env,
  id: string,
  start: string,
  end: string,
) {
  if (!env.GOOGLE_CALENDAR_ID) return;
  const res = await google(
    env,
    "calendars/" + encodeURIComponent(env.GOOGLE_CALENDAR_ID) + "/events",
    {
      id: id.replaceAll("-", ""),
      summary: "Intervised booking",
      visibility: "private",
      start: { dateTime: start },
      end: { dateTime: end },
    },
  );
  if (!res.ok && res.status !== 409) throw Error("Calendar write failed");
}
