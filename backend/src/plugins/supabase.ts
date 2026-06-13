import type { FastifyInstance } from 'fastify';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../env.js';

// Augment Fastify with our decorator typing.
declare module 'fastify' {
  interface FastifyInstance {
    supabase: SupabaseClient;
  }
}

/**
 * Registers a Supabase client (service-role) on the Fastify instance.
 * Service-role bypasses RLS — keep the key server-side only.
 */
export async function registerSupabase(app: FastifyInstance): Promise<void> {
  const client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  app.decorate('supabase', client);
}
