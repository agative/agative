import { chat } from '../lib/openrouter.js';
import { BrandKitSchema, type BrandKit } from '../schemas/generate.js';

const SYSTEM_PROMPT = `You are Agative, an autonomous AI design agent for Solana / Web3 projects.
Given a short description of a token or project, you design a complete, launch-ready brand kit.

Return ONLY a single JSON object (no prose, no markdown fences) with exactly these keys:
{
  "name": "the project / token name (string)",
  "ticker": "3-6 uppercase letters, no $ prefix",
  "tagline": "one punchy line, max ~8 words",
  "description": "1-2 sentence project description",
  "vibe": "short phrase describing the visual mood (e.g. 'neon cyberpunk', 'clean minimal')",
  "palette": {
    "background": "#hex (deep/dark base)",
    "primary": "#hex (main brand color)",
    "accent": "#hex (highlight/CTA color)",
    "text": "#hex (readable on background)"
  },
  "fonts": { "display": "a real Google Font for headlines", "mono": "a real monospace Google Font" },
  "logoConcept": "1-2 sentences describing a simple, iconic logo",
  "socialBio": "a short X/Twitter bio, max 160 chars",
  "memeIdeas": ["3 short meme/marketing ideas as strings"]
}

Rules:
- All colors MUST be valid 6-digit hex (e.g. "#00FF00").
- Keep it crypto-native and degen-friendly but professional.
- Do not invent contract addresses, prices, or financial claims.
- Output must be valid JSON parseable by JSON.parse.`;

/**
 * Runs the design agent: prompt -> brand kit.
 * Throws if the model output can't be coerced into a valid BrandKit.
 */
export async function generateBrandKit(prompt: string): Promise<BrandKit> {
  const raw = await chat({
    json: true,
    temperature: 0.8,
    maxTokens: 1200,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Project description: ${prompt}` },
    ],
  });

  const parsed = JSON.parse(extractJson(raw)) as unknown;
  return BrandKitSchema.parse(parsed);
}

/**
 * Models occasionally wrap JSON in ```json fences or add stray text.
 * Pull out the first balanced JSON object.
 */
function extractJson(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}
