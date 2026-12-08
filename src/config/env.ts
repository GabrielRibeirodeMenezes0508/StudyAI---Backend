import fs from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const backendEnvPath = resolve(__dirname, '../../.env');
const rootEnvPath = resolve(__dirname, '../../../.env');

let cachedMtimeBackend = -1;
let cachedMtimeRoot = -1;
let parsedFileVars: Record<string, string> = {};

function cleanVal(val?: string): string {
  if (!val) return '';
  return val.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function reloadEnvFilesIfChanged(): void {
  let mBackend = 0;
  let mRoot = 0;
  try {
    if (fs.existsSync(backendEnvPath)) mBackend = fs.statSync(backendEnvPath).mtimeMs;
  } catch {
    // ignore
  }
  try {
    if (fs.existsSync(rootEnvPath)) mRoot = fs.statSync(rootEnvPath).mtimeMs;
  } catch {
    // ignore
  }

  if (mBackend === cachedMtimeBackend && mRoot === cachedMtimeRoot) {
    return;
  }

  cachedMtimeBackend = mBackend;
  cachedMtimeRoot = mRoot;

  const merged: Record<string, string> = {};
  if (mRoot > 0) {
    try {
      Object.assign(merged, dotenv.parse(fs.readFileSync(rootEnvPath, 'utf8')));
    } catch {
      // ignore
    }
  }
  if (mBackend > 0) {
    try {
      Object.assign(merged, dotenv.parse(fs.readFileSync(backendEnvPath, 'utf8')));
    } catch {
      // ignore
    }
  }
  parsedFileVars = merged;
}

function pickVar(...keys: string[]): string {
  reloadEnvFilesIfChanged();
  for (const k of keys) {
    const fromFile = cleanVal(parsedFileVars[k]);
    if (fromFile) return fromFile;
    const fromProc = cleanVal(process.env[k]);
    if (fromProc) return fromProc;
  }
  return '';
}

export interface EnvConfig {
  port: number;
  host: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  geminiApiKey: string;
  geminiModel: string;
}

export function getEnvConfig(): EnvConfig {
  const rawUrl = pickVar('SUPABASE_URL', 'VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL');
  const supabaseUrl = rawUrl.replace(/\/+$/, '');

  const supabaseAnonKey = pickVar(
    'SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_KEY',
    'VITE_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  );

  const supabaseServiceRoleKey = pickVar(
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SECRET_KEY',
    'SERVICE_ROLE_KEY',
  );

  const geminiApiKey = pickVar(
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'GOOGLE_GEMINI_API_KEY',
    'VITE_GEMINI_API_KEY',
  );

  const geminiModel = pickVar('GEMINI_MODEL');

  const port = Number(pickVar('PORT') || 3001);
  const host = pickVar('HOST') || '0.0.0.0';

  return {
    port,
    host,
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
    geminiApiKey,
    geminiModel,
  };
}
