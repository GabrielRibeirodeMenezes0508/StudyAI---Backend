import type { NextFunction, Request, Response } from 'express';
import type { SupabaseClient, User as SupabaseAuthUser } from '@supabase/supabase-js';
import { createAnonSupabaseClient, createUserSupabaseClient } from '../config/supabase.js';

export interface AuthenticatedRequest extends Request {
  authUser?: SupabaseAuthUser;
  accessToken?: string;
  supabase?: SupabaseClient;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Token de autenticação ausente. Faça login novamente.',
      });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({
        error: 'Token de autenticação inválido.',
      });
      return;
    }

    const anonClient = createAnonSupabaseClient();
    const { data, error } = await anonClient.auth.getUser(token);

    if (error || !data?.user) {
      res.status(401).json({
        error: 'Sessão expirada ou inválida no Supabase Auth.',
      });
      return;
    }

    req.authUser = data.user;
    req.accessToken = token;
    req.supabase = createUserSupabaseClient(token);
    next();
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro interno de autenticação.',
    });
  }
}
