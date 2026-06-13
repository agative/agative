import { z } from 'zod';

export const GenerateRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(8, 'Describe your token in a little more detail (min 8 chars).')
    .max(1000, 'Prompt is too long (max 1000 chars).'),
});
export type GenerateRequest = z.infer<typeof GenerateRequestSchema>;

/** Shape the agent is asked to produce for a Solana token brand kit. */
export const BrandKitSchema = z.object({
  name: z.string(),
  ticker: z.string(),
  tagline: z.string(),
  description: z.string(),
  vibe: z.string(),
  palette: z.object({
    background: z.string(),
    primary: z.string(),
    accent: z.string(),
    text: z.string(),
  }),
  fonts: z.object({
    display: z.string(),
    mono: z.string(),
  }),
  logoConcept: z.string(),
  socialBio: z.string(),
  memeIdeas: z.array(z.string()),
});
export type BrandKit = z.infer<typeof BrandKitSchema>;

export const WaitlistRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email('A valid email is required.'),
  source: z.string().trim().max(80).optional(),
});
export type WaitlistRequest = z.infer<typeof WaitlistRequestSchema>;
