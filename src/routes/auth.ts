import { Router } from 'express';
import { getEnvConfig } from '../config/env.js';
import {
  createAnonSupabaseClient,
  createUserSupabaseClient,
  getAdminSupabaseClient,
} from '../config/supabase.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { buildDefaultSeedPayload, replaceWorkspaceInSupabase } from '../services/seedService.js';
import type { Language, User } from '../types/study.js';

export const authRouter = Router();

const DEMO_EMAIL = 'demo@studyai.com';
const DEMO_PASSWORD = '123456';

function localizeAuthError(msg: string, lang: Language = 'pt-BR'): string {
  const lower = msg.toLowerCase();
  const en = lang === 'en';

  if (lower.includes('invalid api key') || lower.includes('invalid jwt') || lower.includes('apikey')) {
    return en
      ? 'Invalid Supabase API key in backend/.env. Check SUPABASE_URL and SUPABASE_ANON_KEY.'
      : 'Chave de API do Supabase inválida no backend/.env. Verifique SUPABASE_URL e SUPABASE_ANON_KEY.';
  }
  if (lower.includes('forbidden use of secret api key')) {
    return en
      ? 'You placed a Secret key (sb_secret_) inside SUPABASE_ANON_KEY. Put your Publishable/anon key in SUPABASE_ANON_KEY and the Secret key in SUPABASE_SERVICE_ROLE_KEY.'
      : 'Você colocou uma chave secreta (sb_secret_) em SUPABASE_ANON_KEY. Coloque a chave Publishable/anon em SUPABASE_ANON_KEY e a chave secreta em SUPABASE_SERVICE_ROLE_KEY.';
  }
  if (lower.includes('email not confirmed')) {
    return en
      ? 'Email not confirmed yet in Supabase. Confirm via your inbox, disable "Confirm email" in Supabase (Authentication → Providers → Email), or set SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
      : 'E-mail ainda não confirmado no Supabase. Confirme pelo link no seu e-mail, desative "Confirm email" no painel Supabase (Authentication → Providers → Email) ou preencha SUPABASE_SERVICE_ROLE_KEY no backend/.env.';
  }
  if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
    return en
      ? 'Supabase free email rate limit reached (max 2/hour). Disable "Confirm email" in Supabase Dashboard (Authentication → Providers → Email) or add SUPABASE_SERVICE_ROLE_KEY in backend/.env to bypass email limits.'
      : 'Limite de envio de e-mails gratuitos do Supabase atingido. Desative "Confirm email" no painel do Supabase (Authentication → Providers → Email) ou adicione SUPABASE_SERVICE_ROLE_KEY no backend/.env.';
  }
  if (lower.includes('invalid login credentials')) {
    return en
      ? 'Invalid email or password. Please verify your credentials.'
      : 'E-mail ou senha incorretos. Verifique suas credenciais.';
  }
  if (lower.includes('already registered') || lower.includes('already exists') || lower.includes('already been registered')) {
    return en
      ? 'An account is already registered with this email. Please sign in instead.'
      : 'Já existe uma conta cadastrada com este e-mail. Use a aba Entrar.';
  }
  if (lower.includes('password should be at least')) {
    return en
      ? 'Password must be at least 6 characters long.'
      : 'A senha deve conter pelo menos 6 caracteres.';
  }
  return msg;
}

async function ensureUserProfileSafe(
  accessToken: string,
  authUser: {
    id: string;
    email?: string;
    created_at?: string;
    user_metadata?: Record<string, unknown>;
  },
  fallbackName?: string,
  fallbackGoal?: string,
): Promise<{ user: User; isBrandNew: boolean; tablesReady: boolean }> {
  const metaName = String(
    authUser.user_metadata?.name ??
      fallbackName ??
      (authUser.email ? authUser.email.split('@')[0] : 'Estudante'),
  );
  const metaGoal = String(
    authUser.user_metadata?.study_goal ?? fallbackGoal ?? 'Faculdade / Graduação',
  );
  const email = String(authUser.email ?? '');
  const defaultAiMode = getEnvConfig().geminiApiKey ? 'gemini' : 'demo';

  const fallbackUser: User = {
    id: authUser.id,
    name: metaName,
    email,
    studyGoal: metaGoal,
    createdAt: String(authUser.created_at ?? new Date().toISOString()),
  };

  try {
    const userClient = createUserSupabaseClient(accessToken);
    const { data: existing, error: selectErr } = await userClient
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (selectErr) {
      console.warn(
        `[StudyAI Auth] Aviso ao consultar public.profiles (${selectErr.code}): ${selectErr.message}. Execute supabase/migrations/001_init_studyai_schema.sql no SQL Editor do seu Supabase se ainda não executou.`,
      );
      return { user: fallbackUser, isBrandNew: false, tablesReady: false };
    }

    if (!existing) {
      const { data: inserted, error: insertErr } = await userClient
        .from('profiles')
        .upsert({
          id: authUser.id,
          name: metaName,
          email,
          study_goal: metaGoal,
          ai_mode: defaultAiMode,
        })
        .select('*')
        .single();

      if (insertErr) {
        console.warn('[StudyAI Auth] Aviso ao criar profile:', insertErr.message);
        return { user: fallbackUser, isBrandNew: true, tablesReady: true };
      }

      return {
        isBrandNew: true,
        tablesReady: true,
        user: {
          id: authUser.id,
          name: String(inserted?.name ?? metaName),
          email,
          studyGoal: String(inserted?.study_goal ?? metaGoal),
          createdAt: String(inserted?.created_at ?? fallbackUser.createdAt),
        },
      };
    }

    const { count } = await userClient
      .from('subjects')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', authUser.id);

    return {
      isBrandNew: (count ?? 0) === 0,
      tablesReady: true,
      user: {
        id: authUser.id,
        name: String(existing.name || metaName),
        email: String(existing.email || email),
        studyGoal: String(existing.study_goal || metaGoal),
        createdAt: String(existing.created_at || fallbackUser.createdAt),
      },
    };
  } catch (err) {
    console.warn('[StudyAI Auth] Erro não-fatal ao sincronizar profile:', err);
    return { user: fallbackUser, isBrandNew: false, tablesReady: false };
  }
}

async function seedIfReadySafe(accessToken: string, userId: string): Promise<void> {
  try {
    const userClient = createUserSupabaseClient(accessToken);
    const seed = buildDefaultSeedPayload();
    if (getEnvConfig().geminiApiKey) {
      seed.settings.aiMode = 'gemini';
    }
    await replaceWorkspaceInSupabase(userClient, userId, seed);
  } catch (err) {
    console.warn(
      '[StudyAI Auth] Aviso ao popular dados iniciais no Supabase (verifique se a migration SQL foi executada):',
      err instanceof Error ? err.message : err,
    );
  }
}

authRouter.post('/register', async (req, res) => {
  try {
    const { name, email, password, studyGoal, lang = 'pt-BR' } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      studyGoal?: string;
      lang?: Language;
    };
    const en = lang === 'en';
    const cleanName = (name ?? '').trim();
    const cleanEmail = (email ?? '').trim().toLowerCase();
    const cleanGoal =
      (studyGoal ?? '').trim() || (en ? 'College / University' : 'Faculdade / Graduação');

    if (cleanName.length < 2) {
      res.status(400).json({
        error: en ? 'Enter your name (min 2 characters).' : 'Informe seu nome (mínimo 2 caracteres).',
      });
      return;
    }
    if (!cleanEmail.includes('@')) {
      res.status(400).json({
        error: en ? 'Enter a valid email address.' : 'Informe um e-mail válido.',
      });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({
        error: en
          ? 'Password must be at least 6 characters.'
          : 'A senha deve conter no mínimo 6 caracteres.',
      });
      return;
    }

    const anon = createAnonSupabaseClient();
    const admin = getAdminSupabaseClient();

    // Path A: If SUPABASE_SERVICE_ROLE_KEY is configured, create user with email_confirm: true
    // so registration works immediately even when "Confirm email" is enabled in Supabase!
    if (admin) {
      const adminRes = await admin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: {
          name: cleanName,
          study_goal: cleanGoal,
        },
      });

      if (!adminRes.error && adminRes.data.user) {
        const signInAfterAdmin = await anon.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (!signInAfterAdmin.error && signInAfterAdmin.data.session && signInAfterAdmin.data.user) {
          const { user, tablesReady } = await ensureUserProfileSafe(
            signInAfterAdmin.data.session.access_token,
            signInAfterAdmin.data.user,
            cleanName,
            cleanGoal,
          );
          if (tablesReady) {
            await seedIfReadySafe(
              signInAfterAdmin.data.session.access_token,
              signInAfterAdmin.data.user.id,
            );
          }
          res.status(201).json({
            user,
            accessToken: signInAfterAdmin.data.session.access_token,
            refreshToken: signInAfterAdmin.data.session.refresh_token,
          });
          return;
        }
      } else if (adminRes.error) {
        const errLower = adminRes.error.message.toLowerCase();
        // If user already exists, return clear error immediately instead of falling through
        if (errLower.includes('already') || errLower.includes('exists')) {
          res.status(400).json({ error: localizeAuthError(adminRes.error.message, lang) });
          return;
        }
        // Otherwise (e.g. SUPABASE_SERVICE_ROLE_KEY was accidentally set to anon key), fall through to anon.auth.signUp
        console.warn('[StudyAI Auth] admin.createUser fallback to signUp:', adminRes.error.message);
      }
    }

    // Path B: Standard Supabase Auth signUp
    const { data, error } = await anon.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          name: cleanName,
          study_goal: cleanGoal,
        },
      },
    });

    if (error) {
      res.status(400).json({ error: localizeAuthError(error.message, lang) });
      return;
    }

    // Detect duplicate email obfuscated by Supabase when Confirm Email is ON (identities === [])
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      res.status(400).json({
        error: localizeAuthError('User already registered', lang),
      });
      return;
    }

    let session = data.session;
    let authUser = data.user;

    // If session is null (e.g. Confirm Email is enabled in Supabase project), attempt direct signIn check
    if (authUser && !session) {
      const trySignIn = await anon.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (!trySignIn.error && trySignIn.data.session) {
        session = trySignIn.data.session;
        authUser = trySignIn.data.user;
      } else {
        res.status(400).json({
          error: en
            ? 'Account created in Supabase, but "Confirm email" is enabled on your Supabase project! Either click the confirmation link sent to your email, disable "Confirm email" in Supabase Dashboard (Authentication → Providers → Email), or add SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
            : 'Conta criada no Supabase, porém seu projeto está com "Confirm email" ativado! Confirme o link enviado ao seu e-mail, OU desative "Confirm email" no painel do Supabase (Authentication → Providers → Email), OU adicione SUPABASE_SERVICE_ROLE_KEY no arquivo backend/.env para liberar cadastro imediato.',
        });
        return;
      }
    }

    if (!authUser || !session) {
      res.status(400).json({
        error: en ? 'Failed to create account.' : 'Não foi possível criar a conta.',
      });
      return;
    }

    const { user, tablesReady } = await ensureUserProfileSafe(
      session.access_token,
      authUser,
      cleanName,
      cleanGoal,
    );

    if (tablesReady) {
      await seedIfReadySafe(session.access_token, authUser.id);
    }

    res.status(201).json({
      user,
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
    });
  } catch (err) {
    console.error('[StudyAI Auth] Erro em /api/auth/register:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro interno ao registrar usuário.',
    });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const { email, password, lang = 'pt-BR' } = req.body as {
      email?: string;
      password?: string;
      lang?: Language;
    };
    const cleanEmail = (email ?? '').trim().toLowerCase();

    const anon = createAnonSupabaseClient();
    let { data, error } = await anon.auth.signInWithPassword({
      email: cleanEmail,
      password: password ?? '',
    });

    // Auto-confirm unconfirmed user if SUPABASE_SERVICE_ROLE_KEY is present!
    if (error && error.message.toLowerCase().includes('email not confirmed')) {
      const admin = getAdminSupabaseClient();
      if (admin) {
        const listRes = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
        const target = listRes.data?.users?.find(
          (u) => (u.email ?? '').toLowerCase() === cleanEmail,
        );
        if (target) {
          await admin.auth.admin.updateUserById(target.id, { email_confirm: true });
          const retry = await anon.auth.signInWithPassword({
            email: cleanEmail,
            password: password ?? '',
          });
          data = retry.data;
          error = retry.error;
        }
      }
    }

    if (error || !data.user || !data.session) {
      res.status(401).json({
        error: localizeAuthError(error?.message ?? 'Invalid login credentials', lang),
      });
      return;
    }

    const { user, isBrandNew, tablesReady } = await ensureUserProfileSafe(
      data.session.access_token,
      data.user,
    );
    if (isBrandNew && tablesReady) {
      await seedIfReadySafe(data.session.access_token, data.user.id);
    }

    res.json({
      user,
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
    });
  } catch (err) {
    console.error('[StudyAI Auth] Erro em /api/auth/login:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro interno ao autenticar.',
    });
  }
});

authRouter.post('/demo', async (req, res) => {
  try {
    const { lang = 'pt-BR' } = (req.body ?? {}) as { lang?: Language };
    const en = lang === 'en';
    const anon = createAnonSupabaseClient();
    const admin = getAdminSupabaseClient();

    let signInRes = await anon.auth.signInWithPassword({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
    });

    let authUser = signInRes.data.user;
    let authSession = signInRes.data.session;
    let authError = signInRes.error;
    let justCreated = false;

    if (authError || !authSession) {
      if (admin) {
        await admin.auth.admin.createUser({
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
          email_confirm: true,
          user_metadata: {
            name: en ? 'Demo Student' : 'Estudante Demo',
            study_goal: en ? 'College & Coding' : 'Faculdade & Programação',
          },
        });
        signInRes = await anon.auth.signInWithPassword({
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
        });
        authUser = signInRes.data.user;
        authSession = signInRes.data.session;
        authError = signInRes.error;
        justCreated = true;
      }

      if (authError || !authSession) {
        const signUpRes = await anon.auth.signUp({
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
          options: {
            data: {
              name: en ? 'Demo Student' : 'Estudante Demo',
              study_goal: en ? 'College & Coding' : 'Faculdade & Programação',
            },
          },
        });
        authUser = signUpRes.data.user;
        authSession = signUpRes.data.session;
        authError = signUpRes.error;
        justCreated = true;
      }
    }

    if (authError || !authUser || !authSession) {
      res.status(400).json({
        error: localizeAuthError(
          authError?.message ??
            (en
              ? 'Could not sign in to Demo account. Disable "Confirm email" in Supabase or add SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
              : 'Não foi possível autenticar a Conta Demo. Desative "Confirm email" no painel do Supabase ou adicione SUPABASE_SERVICE_ROLE_KEY no backend/.env.'),
          lang,
        ),
      });
      return;
    }

    const token = authSession.access_token;
    const { user, isBrandNew, tablesReady } = await ensureUserProfileSafe(
      token,
      authUser,
      en ? 'Demo Student' : 'Estudante Demo',
      en ? 'College & Coding' : 'Faculdade & Programação',
    );

    if ((justCreated || isBrandNew) && tablesReady) {
      await seedIfReadySafe(token, authUser.id);
    }

    res.json({
      user,
      accessToken: token,
      refreshToken: authSession.refresh_token,
    });
  } catch (err) {
    console.error('[StudyAI Auth] Erro em /api/auth/demo:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao iniciar conta demo.',
    });
  }
});

authRouter.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body as { refreshToken?: string };
    if (!refreshToken) {
      res.status(400).json({ error: 'Refresh token ausente.' });
      return;
    }
    const anon = createAnonSupabaseClient();
    const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) {
      res.status(401).json({ error: error?.message ?? 'Sessão expirada.' });
      return;
    }
    res.json({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao renovar sessão.',
    });
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { user } = await ensureUserProfileSafe(req.accessToken!, req.authUser!);
    res.json({ user });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao buscar perfil.',
    });
  }
});

authRouter.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { name, studyGoal } = req.body as { name?: string; studyGoal?: string };
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof name === 'string' && name.trim().length >= 2) updates.name = name.trim();
    if (typeof studyGoal === 'string' && studyGoal.trim().length > 0) {
      updates.study_goal = studyGoal.trim();
    }

    const { data, error } = await req
      .supabase!.from('profiles')
      .update(updates)
      .eq('id', req.authUser!.id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.json({
      user: {
        id: String(data.id),
        name: String(data.name),
        email: String(data.email),
        studyGoal: String(data.study_goal),
        createdAt: String(data.created_at),
      },
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao atualizar perfil.',
    });
  }
});
