import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import WebSocket from 'ws';
import { getEnvConfig } from './env.js';

// Polyfill WebSocket for Node.js < 22 compatibility with @supabase/realtime-js
if (typeof globalThis.WebSocket === 'undefined') {
  (globalThis as unknown as { WebSocket: unknown }).WebSocket = WebSocket;
}

function assertSupabaseConfigured(): { url: string; anonKey: string } {
  const { supabaseUrl, supabaseAnonKey, supabaseServiceRoleKey } = getEnvConfig();
  const effectiveKey = supabaseAnonKey || supabaseServiceRoleKey;
  if (!supabaseUrl || !effectiveKey) {
    throw new Error(
      'SUPABASE_URL ou SUPABASE_ANON_KEY ausentes no arquivo backend/.env. Verifique suas credenciais do Supabase.',
    );
  }
  if (!supabaseUrl.startsWith('http://') && !supabaseUrl.startsWith('https://')) {
    throw new Error(
      `SUPABASE_URL inválida ("${supabaseUrl}"). Use o formato https://seu-projeto.supabase.co`,
    );
  }
  return { url: supabaseUrl, anonKey: effectiveKey };
}

/**
 * Stateless anon client for authentication requests (signUp, signInWithPassword, getUser).
 * Reads fresh env values on each call so editing backend/.env takes effect immediately!
 */
export function createAnonSupabaseClient(): SupabaseClient {
  const { url, anonKey } = assertSupabaseConfigured();
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Per-request user-scoped Supabase client.
 * Passes the user's Supabase Auth JWT in the Authorization header so PostgreSQL
 * Row Level Security (RLS) policies (`auth.uid() = user_id`) are strictly enforced.
 */
export function createUserSupabaseClient(accessToken: string): SupabaseClient {
  const { url, anonKey } = assertSupabaseConfigured();
  // Note: If the user accidentally placed a secret/service_role key into SUPABASE_ANON_KEY,
  // passing Authorization: Bearer <userJwt> still authenticates as the user on PostgREST!
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

/**
 * Dynamic admin/service-role client (available whenever SUPABASE_SERVICE_ROLE_KEY or sb_secret_ is set in .env).
 * Used to auto-confirm new signups (`email_confirm: true`) without SMTP rate limits!
 */
export function getAdminSupabaseClient(): SupabaseClient | null {
  const { supabaseUrl, supabaseServiceRoleKey } = getEnvConfig();
  if (!supabaseUrl || !supabaseServiceRoleKey) return null;
  return createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
