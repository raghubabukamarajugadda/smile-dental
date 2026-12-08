export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store" };
const json = (payload, status = 200) => Response.json(payload, { status, headers: NO_CACHE });
const attributionKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id", "ad_id", "adset_id", "campaign_id"];

function config() {
  const url = process.env.IMPLANT_LEADS_WEBHOOK_URL;
  const secret = process.env.IMPLANT_LEADS_WEBHOOK_SECRET;
  if (!url || !secret || secret.length < 32) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
    return { url: parsed.href, secret };
  } catch {
    return null;
  }
}

export async function GET() {
  return json({ enabled: !!config() });
}

export async function POST(request) {
  const sink = config();
  if (!sink) return json({ received: false, message: "Callback requests are not yet enabled." }, 503);
  // Require the same origin. This avoids third-party websites calling the form with browser credentials.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  let sameOrigin = false;
  try {
    const parsedOrigin = new URL(origin);
    sameOrigin = !!host && parsedOrigin.host === host && (parsedOrigin.protocol === "https:" || parsedOrigin.hostname === "localhost");
  } catch {}
  if (!sameOrigin) return json({ received: false }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return json({ received: false }, 415);
  }
  const declaredSize = Number(request.headers.get("content-length") || 0);
  if (declaredSize > 4096) return json({ received: false }, 413);
  let body;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 4096) return json({ received: false }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ received: false }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ received: false }, 400);
  if (typeof body.website !== "string" || body.website !== "") return json({ received: false }, 400);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const digits = phone.replace(/[\s()+-]/g, "");
  if (name.length < 2 || name.length > 100 || /[\x00-\x1F\x7F]/.test(name) || phone.length > 18 ||
      !/^(?:91)?[6-9]\d{9}$/.test(digits) || body.consent !== true ||
      !["en", "te"].includes(body.language)) {
    return json({ received: false, message: "Invalid contact details or consent." }, 400);
  }
  const attribution = {};
  if (body.attribution && typeof body.attribution === "object" && !Array.isArray(body.attribution)) {
    for (const key of attributionKeys) {
      if (typeof body.attribution[key] === "string") attribution[key] = body.attribution[key].slice(0, 180);
    }
  }
  const id = typeof body.id === "string" ? body.id : "";
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)) return json({ received: false }, 400);
  // The receiver must authenticate this secret and commit the record to private storage
  // before replying with { accepted: true }. No patient data is logged or sent to Meta.
  try {
    const response = await fetch(sink.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + sink.secret,
        "Idempotency-Key": id,
      },
      redirect: "error",
      body: JSON.stringify({
        id,
        submitted_at: new Date().toISOString(),
        form: "guntur-implant-callback",
        source: "website",
        language: body.language,
        name,
        phone,
        contact_consent: true,
        attribution,
      }),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!response.ok) return json({ received: false }, 502);
    const result = await response.json();
    if (result?.accepted !== true || result?.id !== id) return json({ received: false }, 502);
    return json({ received: true, id });
  } catch {
    return json({ received: false }, 502);
  }
}
