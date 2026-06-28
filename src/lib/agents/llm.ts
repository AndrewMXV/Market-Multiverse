import OpenAI from "openai";

const DELIM = "===DATA===";

export function simulationMode(): boolean {
  if (process.env.FORCE_SIMULATION === "1") return true;
  return !process.env.CEREBRAS_API_KEY;
}

export function modelName(): string {
  return process.env.CEREBRAS_MODEL || "llama-3.3-70b";
}

let _client: OpenAI | null = null;
function client(): OpenAI {
  if (!_client) {
    _client = new OpenAI({
      apiKey: process.env.CEREBRAS_API_KEY,
      baseURL: process.env.CEREBRAS_BASE_URL || "https://api.cerebras.ai/v1",
    });
  }
  return _client;
}

export interface VisionPart {
  type: "image_url";
  image_url: { url: string };
}

export interface StreamResult {
  /** prose narrative shown to the user (everything before ===DATA===) */
  prose: string;
  /** raw text after ===DATA=== to be JSON-parsed */
  data: string;
  /** full raw text */
  raw: string;
}

/**
 * Stream a chat completion. `onProse` is invoked for prose tokens only (before
 * the ===DATA=== delimiter) so the UI shows clean live reasoning, not raw JSON.
 */
export async function streamAgent(
  system: string,
  user: string,
  onProse: (token: string) => void,
  images?: string[],
  maxTokens = 1400
): Promise<StreamResult> {
  const userContent: any = images?.length
    ? [
        { type: "text", text: user },
        ...images.map((url) => ({ type: "image_url", image_url: { url } })),
      ]
    : user;

  const stream = await client().chat.completions.create({
    model: modelName(),
    temperature: 0.6,
    max_tokens: maxTokens,
    stream: true,
    messages: [
      { role: "system", content: system },
      { role: "user", content: userContent },
    ],
  });

  let raw = "";
  let proseDone = false;
  let proseBuf = "";

  for await (const chunk of stream) {
    const delta = chunk.choices?.[0]?.delta?.content ?? "";
    if (!delta) continue;
    raw += delta;

    if (proseDone) continue;

    proseBuf += delta;
    const idx = proseBuf.indexOf(DELIM);
    if (idx !== -1) {
      // emit prose up to the delimiter, then stop streaming prose
      const remaining = proseBuf.slice(0, idx);
      if (remaining) onProse(remaining);
      proseDone = true;
    } else {
      // hold back a tail in case the delimiter is split across chunks
      const safe = proseBuf.length - DELIM.length;
      if (safe > 0) {
        onProse(proseBuf.slice(0, safe));
        proseBuf = proseBuf.slice(safe);
      }
    }
  }

  const { prose, data } = splitProseData(raw);
  return { prose, data, raw };
}

export function splitProseData(raw: string): { prose: string; data: string } {
  const idx = raw.indexOf(DELIM);
  if (idx === -1) return { prose: raw.trim(), data: raw.trim() };
  return { prose: raw.slice(0, idx).trim(), data: raw.slice(idx + DELIM.length).trim() };
}

/** Tolerant JSON extraction — grabs the first {...} block and repairs common issues. */
export function parseJson<T = any>(text: string): T | null {
  if (!text) return null;
  // strip code fences
  let s = text.replace(/```(?:json)?/gi, "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  s = s.slice(start, end + 1);
  try {
    return JSON.parse(s) as T;
  } catch {
    // remove trailing commas and retry
    try {
      return JSON.parse(s.replace(/,\s*([}\]])/g, "$1")) as T;
    } catch {
      return null;
    }
  }
}
