import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { env } from './env.js';
import { registerSupabase } from './plugins/supabase.js';
import { healthRoutes } from './routes/health.js';
import { generateRoutes } from './routes/generate.js';
import { waitlistRoutes } from './routes/waitlist.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport:
        env.NODE_ENV === 'development'
          ? { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' } }
          : undefined,
    },
    trustProxy: true, // Railway sits behind a proxy — needed for correct request.ip.
  });

  // ── Core plugins ──────────────────────────────────────
  await app.register(cors, {
    origin: env.CORS_ORIGINS,
    methods: ['GET', 'POST', 'OPTIONS'],
  });

  await app.register(rateLimit, {
    global: true,
    max: 60, // default ceiling per IP/min; per-route overrides are tighter.
    timeWindow: '1 minute',
  });

  await registerSupabase(app);

  // ── Routes ────────────────────────────────────────────
  await app.register(healthRoutes);
  await app.register(generateRoutes);
  await app.register(waitlistRoutes);

  app.get('/', async () => ({ name: 'Agative API', status: 'ok' }));

  return app;
}
