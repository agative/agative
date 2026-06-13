import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { WaitlistRequestSchema } from '../schemas/generate.js';

export async function waitlistRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/api/waitlist',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      let email: string;
      let source: string | undefined;
      try {
        ({ email, source } = WaitlistRequestSchema.parse(request.body));
      } catch (err) {
        if (err instanceof ZodError) {
          return reply
            .code(400)
            .send({ error: 'invalid_request', issues: err.issues });
        }
        throw err;
      }

      const { error } = await app.supabase
        .from('waitlist')
        .upsert({ email, source: source ?? null }, { onConflict: 'email' });

      if (error) {
        request.log.error({ error }, 'Waitlist upsert failed');
        return reply
          .code(502)
          .send({ error: 'storage_unavailable', message: 'Could not save your email. Try again.' });
      }

      return reply.code(201).send({ ok: true });
    },
  );
}
