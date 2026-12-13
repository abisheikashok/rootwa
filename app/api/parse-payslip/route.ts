// Reads one payslip page with the AI and returns its figures for a person to check.
// Nothing is saved here and the image is not stored.
import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase-server";
import { EXTRACT_PROMPT, parseExtraction } from "@/lib/payslip-fields";

const API_URL = "https://api.aiand.com/v1/chat/completions";
const MODEL = "zai-org/glm-5.3-flash";
const MAX_IMAGE_CHARS = 4_000_000;
const MAX_TEXT_CHARS = 6000;

export const maxDuration = 60;

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail(401, "Please log in");
  const { data: profile } = await supabase.from("profiles").select("role").eq("user_id", user.id).single();
  if (!profile || !["staff", "admin", "employer"].includes(profile.role)) return fail(403, "Not allowed");

  const body = await request.json().catch(() => null);
  const image: unknown = body?.image;
  if (typeof image !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(image) || image.length > MAX_IMAGE_CHARS) {
    return fail(400, "Send one PNG, JPEG or WebP image under 3 MB");
  }
  const text = typeof body.text === "string" ? body.text.slice(0, MAX_TEXT_CHARS) : "";

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return fail(503, "AI_API_KEY is not set");

  const content: object[] = [{ type: "image_url", image_url: { url: image } }];
  // A PDF's own text has exact digits; the image shows which cell each one belongs to.
  if (text) content.push({ type: "text", text: `Text layer of the same page, for exact digits:\n${text}` });

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(50000),
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        max_tokens: 8000,
        messages: [{ role: "system", content: EXTRACT_PROMPT }, { role: "user", content }],
      }),
    });
    const result = await response.json();
    const reply = result.choices?.[0]?.message?.content;
    if (!response.ok || !reply) return fail(502, "The AI could not read this file");
    return NextResponse.json({ extracted: parseExtraction(reply) });
  } catch {
    return fail(502, "The AI could not read this file");
  }
}
