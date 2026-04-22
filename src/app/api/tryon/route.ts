import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * POST /api/tryon — composited try-on via Fal.ai FASHN v1.6.
 *
 * Contract:
 *   - personImage and garmentImage must be reachable from Fal's workers
 *     (public URL or base64 data URL). Localhost URLs are rejected.
 *   - Category values follow the FASHN v1.6 schema: "tops" | "bottoms" |
 *     "one-pieces". The legacy "dresses" / "outerwear" values from the
 *     IDM-VTON era are not forwarded — the client maps them first.
 *
 * Runtime expectation: ~10-20s end-to-end (FASHN v1.6 median is ~15s),
 * well within the 60s Vercel Hobby ceiling. Polls every 1.5s after a 3s
 * warm-up to avoid wasting the budget on early empty status checks.
 */
const Body = z.object({
  personImage: z.string().url().or(z.string().startsWith("data:")),
  garmentImage: z.string().url().or(z.string().startsWith("data:")),
  garmentDescription: z.string().optional(),
  category: z.enum(["tops", "bottoms", "one-pieces"]).optional(),
});

const MODEL_ENDPOINT = "fal-ai/fashn/tryon/v1.6";

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    // Zod's .message is a multi-line JSON dump that's useless in the UI.
    // Surface a plain-English hint that tells the user exactly what's
    // missing (the two common cases: no selfie, no garment).
    const flat = parsed.error.flatten().fieldErrors;
    const missing: string[] = [];
    if (flat.personImage?.length) missing.push("a selfie");
    if (flat.garmentImage?.length) missing.push("a garment");
    const message =
      missing.length > 0
        ? `Try-on needs ${missing.join(" and ")} before it can run.`
        : "That request was missing fields or sent in an unexpected format. Please re-pick the selfie and garment and try again.";
    return NextResponse.json({ error: "bad_request", message }, { status: 400 });
  }
  const key = process.env.FAL_KEY;
  if (!key) {
    return NextResponse.json(
      {
        error: "not_configured",
        message: "Set FAL_KEY in .env.local to enable virtual try-on.",
      },
      { status: 501 }
    );
  }

  for (const label of ["personImage", "garmentImage"] as const) {
    const v = (parsed.data as Record<string, string>)[label];
    if (/^https?:\/\/(localhost|127\.|0\.)/i.test(v)) {
      return NextResponse.json(
        {
          error: "unreachable_url",
          message: `${label} is a localhost URL that Fal.ai cannot fetch — send a base64 data URL or a public URL instead.`,
        },
        { status: 400 }
      );
    }
  }

  try {
    const submit = await fetch(`https://queue.fal.run/${MODEL_ENDPOINT}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${key}`,
      },
      body: JSON.stringify({
        // FASHN v1.6 calls this `model_image` (the person being dressed),
        // not `person_image`. The API rejects the job with a validation
        // error body if the field is missing.
        model_image: parsed.data.personImage,
        garment_image: parsed.data.garmentImage,
        category: parsed.data.category ?? "tops",
      }),
    });
    if (!submit.ok) {
      const errText = await submit.text();
      return NextResponse.json(
        { error: "upstream_submit", status: submit.status, message: errText.slice(0, 400) },
        { status: 502 }
      );
    }
    const queued = (await submit.json()) as {
      request_id: string;
      status_url?: string;
      response_url?: string;
    };

    const statusUrl =
      queued.status_url ?? `https://queue.fal.run/${MODEL_ENDPOINT}/requests/${queued.request_id}/status`;
    const resultUrl =
      queued.response_url ?? `https://queue.fal.run/${MODEL_ENDPOINT}/requests/${queued.request_id}`;

    // 3s warm-up then 1.5s × 30 ≈ 48s of polling. FASHN v1.6 typically
    // completes in one or two of these checks; the extra headroom covers
    // cold-start worst case without blowing the 60s function cap.
    await new Promise((r) => setTimeout(r, 3000));
    for (let i = 0; i < 30; i++) {
      const status = await fetch(statusUrl, { headers: { Authorization: `Key ${key}` } });
      const sj = (await status.json()) as { status?: string };
      if (sj.status === "COMPLETED") {
        const fin = await fetch(resultUrl, { headers: { Authorization: `Key ${key}` } });
        const json = (await fin.json()) as {
          // FASHN v1.6 returns an `images` array; older Fal models return `image`.
          images?: Array<{ url: string }>;
          image?: { url: string };
          // Failures after the queue accepts the job come back as `detail`.
          // Fal returns it as a plain string for things like "User is locked"
          // or "Failed to load model image", and as an array of Pydantic
          // validation objects for schema errors.
          detail?: string | Array<{ msg?: string; loc?: string[] }>;
        };
        const url = json.images?.[0]?.url ?? json.image?.url;
        if (url) return NextResponse.json({ url });
        const modelMsg =
          typeof json.detail === "string"
            ? json.detail
            : Array.isArray(json.detail) && json.detail.length > 0
            ? json.detail.map((d) => d.msg).filter(Boolean).join(" · ")
            : undefined;
        return NextResponse.json(
          {
            error: "model_rejected",
            message:
              modelMsg ??
              "FASHN did not return an image and gave no reason. Try a full-body photo with a clear pose.",
          },
          { status: 422 }
        );
      }
      if (sj.status === "FAILED") {
        return NextResponse.json({ error: "upstream_failed", raw: sj }, { status: 502 });
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    return NextResponse.json(
      {
        error: "timeout",
        message:
          "Fal.ai did not return a result within the 60-second window. Try again or use a smaller image.",
      },
      { status: 504 }
    );
  } catch (err) {
    console.error("tryon error", err);
    return NextResponse.json({ error: "server", message: (err as Error).message }, { status: 500 });
  }
}
