
import cors from 'cors';
import express from 'express';
import { getEnvConfig } from './config/env.js';
import {
  createAnonSupabaseClient,
  getAdminSupabaseClient,
} from './config/supabase.js';
import { aiRouter } from './routes/ai.js';
import { authRouter } from './routes/auth.js';
import { studyRouter } from './routes/study.js';

const app = express();
const initialEnv = getEnvConfig();

const PORT = initialEnv.port || 3001;
const HOST = '127.0.0.1';

app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);

app.use(express.json({ limit: '5mb' }));

const healthHandler: express.RequestHandler = async (_req, res) => {
  const env = getEnvConfig();
  let dbConnected = false;
  let migrationNeeded = false;
  let dbMessage = '';

  if (env.supabaseUrl && (env.supabaseAnonKey || env.supabaseServiceRoleKey)) {
    try {
      const client = getAdminSupabaseClient() ?? createAnonSupabaseClient();

      const { error } = await client
        .from('profiles')
        .select('id', { head: true, count: 'exact' });

      if (!error) {
        dbConnected = true;
      } else {
        dbMessage = error.message;

        if (
          error.code === 'PGRST205' ||
          error.code === '42P01' ||
          error.message.toLowerCase().includes('could not find the table')
        ) {
          dbConnected = true;
          migrationNeeded = true;
        }
      }
    } catch (err) {
      dbMessage = err instanceof Error ? err.message : 'Connection error';
    }
  }

  res.json({
    service: 'StudyAI Full-Stack Backend API',
    version: '2.1.0',
    status: 'online',
    geminiConfiguredInEnv: Boolean(env.geminiApiKey),
    database: {
      provider: 'Supabase PostgreSQL',
      url: env.supabaseUrl,
      connected: dbConnected,
      migrationNeeded,
      serviceRoleConfigured: Boolean(env.supabaseServiceRoleKey),
      rlsEnabled: true,
      message: dbMessage || undefined,
    },
    endpoints: [
      'POST /api/auth/register',
      'POST /api/auth/login',
      'POST /api/auth/demo',
      'GET /api/auth/me',
      'PATCH /api/auth/profile',
      'GET /api/workspace',
      'POST /api/ai/test | /summary | /questions | /flashcards | /tutor',
    ],
  });
};

app.get('/', healthHandler);
app.get('/api/health', healthHandler);

app.use('/api/auth', authRouter);
app.use('/api/ai', aiRouter);
app.use('/api', studyRouter);

app.listen(PORT, HOST, () => {
  console.log(`[StudyAI Backend] Rodando em http://localhost:${PORT}`);
  console.log(`[StudyAI Backend] Supabase URL: ${initialEnv.supabaseUrl || '(não configurado)'}`);
  console.log(
    `[StudyAI Backend] Gemini API Key: ${
      initialEnv.geminiApiKey ? 'Configurada ✅' : 'Não definida'
    }`,
  );
});
