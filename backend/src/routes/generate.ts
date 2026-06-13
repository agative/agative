import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { GenerateRequestSchema } from '../schemas/generate.js';
import { generateBrandKit } from '../services/agent.js';
import { OpenRouterError } from '../lib/openrouter.js';

export async function generateRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/api/generate',
    {
      // Tighter limit on the expensive endpoint: 10 generations / minute / IP.
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      let prompt: string;
      try {
        ({ prompt } = GenerateRequestSchema.parse(request.body));
      } catch (err) {
        if (err instanceof ZodError) {
          return reply
            .code(400)
            .send({ error: 'invalid_request', issues: err.issues });
        }
        throw err;
      }

      let brandKit;
      try {
        brandKit = await generateBrandKit(prompt);
      } catch (err) {
        if (err instanceof OpenRouterError) {
          request.log.error({ err }, 'OpenRouter call failed');
          const status = err.status === 429 ? 429 : 502;
          return reply
            .code(status)
            .send({ error: 'agent_unavailable', message: 'The design agent is busy. Try again.' });
        }
        // JSON parse / schema validation failure from the model.
        request.log.error({ err }, 'Agent produced invalid output');
        return reply
          .code(502)
          .send({ error: 'agent_bad_output', message: 'The agent returned an unexpected result.' });
      }

      // Persist the generation (best-effort — never block the response on logging).
      try {
        const { data, error } = await app.supabase
          .from('generations')
          .insert({
            prompt,
            result: brandKit,
            model: process.env.OPENROUTER_MODEL ?? 'anthropic/claude-haiku-4.5',
            ip: request.ip,
          })
          .select('id')
          .single();

        if (error) {
          request.log.warn({ error }, 'Failed to persist generation');
          return reply.send({ id: null, brandKit });
        }
        return reply.send({ id: data?.id ?? null, brandKit });
      } catch (err) {
        request.log.warn({ err }, 'Supabase insert threw');
        return reply.send({ id: null, brandKit });
      }
    },
  );
}
