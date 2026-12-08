import { Router } from 'express';
import { getEnvConfig } from '../config/env.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import {
  buildDefaultSeedPayload,
  ensureUuid,
  fetchWorkspaceFromSupabase,
  incrementUserBonusXp,
  isValidUuid,
  replaceWorkspaceInSupabase,
} from '../services/seedService.js';
import type {
  AiMode,
  ChatMessage,
  Difficulty,
  Language,
  StudyState,
  SummaryStyle,
  TaskPriority,
  TaskStatus,
  Theme,
} from '../types/study.js';

export const studyRouter = Router();

studyRouter.use(requireAuth);

// ---- Full Workspace Load / Seed / Import ----
studyRouter.get('/workspace', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const serverHasGeminiKey = Boolean(getEnvConfig().geminiApiKey);
    let workspace = await fetchWorkspaceFromSupabase(req.supabase!, userId);

    // Auto-seed if account has 0 subjects and 0 materials
    if (workspace.subjects.length === 0 && workspace.materials.length === 0) {
      try {
        const seed = buildDefaultSeedPayload();
        if (serverHasGeminiKey) seed.settings.aiMode = 'gemini';
        await replaceWorkspaceInSupabase(req.supabase!, userId, seed);
        workspace = await fetchWorkspaceFromSupabase(req.supabase!, userId);
      } catch {
        // If tables haven't been created yet on a custom Supabase project, return seed payload safely
        const fallback = buildDefaultSeedPayload();
        fallback.settings.serverHasGeminiKey = serverHasGeminiKey;
        if (serverHasGeminiKey) fallback.settings.aiMode = 'gemini';
        res.json(fallback);
        return;
      }
    }

    workspace.settings.serverHasGeminiKey = serverHasGeminiKey;
    if (serverHasGeminiKey && workspace.settings.aiMode !== 'gemini') {
      // Auto-enable Gemini mode when GEMINI_API_KEY is configured in backend/.env
      workspace.settings.aiMode = 'gemini';
    }

    res.json(workspace);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao carregar dados do Supabase.',
    });
  }
});

studyRouter.post('/workspace/seed', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    await replaceWorkspaceInSupabase(req.supabase!, userId, buildDefaultSeedPayload());
    const workspace = await fetchWorkspaceFromSupabase(req.supabase!, userId);
    res.json(workspace);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao restaurar dados de exemplo.',
    });
  }
});

studyRouter.post('/workspace/import', async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.authUser!.id;
    const payload = req.body as Partial<StudyState>;
    if (!payload || !Array.isArray(payload.subjects) || !Array.isArray(payload.materials)) {
      res.status(400).json({ error: 'Formato de backup JSON inválido.' });
      return;
    }
    await replaceWorkspaceInSupabase(req.supabase!, userId, payload);
    const workspace = await fetchWorkspaceFromSupabase(req.supabase!, userId);
    res.json(workspace);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao importar backup no Supabase.',
    });
  }
});

// ---- Settings ----
studyRouter.patch('/settings', async (req: AuthenticatedRequest, res) => {
  try {
    const { theme, aiMode, language } = req.body as {
      theme?: Theme;
      aiMode?: AiMode;
      language?: Language;
    };
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (theme === 'light' || theme === 'dark') patch.theme = theme;
    if (aiMode === 'demo' || aiMode === 'gemini') patch.ai_mode = aiMode;
    if (language === 'pt-BR' || language === 'en') patch.preferred_lang = language;

    const { error } = await req
      .supabase!.from('profiles')
      .update(patch)
      .eq('id', req.authUser!.id);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao salvar ajustes.' });
  }
});

// ---- Subjects ----
studyRouter.post('/subjects', async (req: AuthenticatedRequest, res) => {
  try {
    const { id, name, color, icon } = req.body as {
      id?: string;
      name: string;
      color: string;
      icon: string;
    };
    const row = {
      id: ensureUuid(id),
      user_id: req.authUser!.id,
      name: name.trim(),
      color: color || '#6366f1',
      icon: icon || 'BookOpen',
    };
    const { data, error } = await req.supabase!.from('subjects').insert(row).select('*').single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({
      id: String(data.id),
      name: String(data.name),
      color: String(data.color),
      icon: String(data.icon),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao criar matéria.' });
  }
});

studyRouter.patch('/subjects/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { name, color, icon } = req.body as { name?: string; color?: string; icon?: string };
    const patch: Record<string, unknown> = {};
    if (typeof name === 'string') patch.name = name.trim();
    if (typeof color === 'string') patch.color = color;
    if (typeof icon === 'string') patch.icon = icon;

    const { error } = await req
      .supabase!.from('subjects')
      .update(patch)
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao editar matéria.' });
  }
});

studyRouter.delete('/subjects/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { error } = await req
      .supabase!.from('subjects')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao excluir matéria.' });
  }
});

// ---- Materials ----
studyRouter.post('/materials', async (req: AuthenticatedRequest, res) => {
  try {
    const { id, subjectId, title, tags, content } = req.body as {
      id?: string;
      subjectId: string;
      title: string;
      tags?: string[];
      content: string;
    };
    const now = new Date().toISOString();
    const row = {
      id: ensureUuid(id),
      user_id: req.authUser!.id,
      subject_id: subjectId,
      title: title.trim(),
      tags: Array.isArray(tags) ? tags : [],
      content,
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await req.supabase!.from('materials').insert(row).select('*').single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await incrementUserBonusXp(req.supabase!, req.authUser!.id, 25);

    res.status(201).json({
      id: String(data.id),
      subjectId: String(data.subject_id),
      title: String(data.title),
      tags: Array.isArray(data.tags) ? data.tags : [],
      content: String(data.content),
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao criar material.' });
  }
});

studyRouter.patch('/materials/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { subjectId, title, tags, content } = req.body as {
      subjectId?: string;
      title?: string;
      tags?: string[];
      content?: string;
    };
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof subjectId === 'string') patch.subject_id = subjectId;
    if (typeof title === 'string') patch.title = title.trim();
    if (Array.isArray(tags)) patch.tags = tags;
    if (typeof content === 'string') patch.content = content;

    const { error } = await req
      .supabase!.from('materials')
      .update(patch)
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao editar material.' });
  }
});

studyRouter.delete('/materials/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { error } = await req
      .supabase!.from('materials')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao excluir material.' });
  }
});

// ---- Summaries ----
studyRouter.post('/summaries', async (req: AuthenticatedRequest, res) => {
  try {
    const { id, materialId, materialTitle, style, content } = req.body as {
      id?: string;
      materialId: string | null;
      materialTitle: string;
      style: SummaryStyle;
      content: string;
    };

    const row = {
      id: ensureUuid(id),
      user_id: req.authUser!.id,
      material_id: isValidUuid(materialId) ? materialId : null,
      title: materialTitle || 'Resumo',
      style,
      content,
    };

    const { data, error } = await req.supabase!.from('summaries').insert(row).select('*').single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await incrementUserBonusXp(req.supabase!, req.authUser!.id, 30);

    res.status(201).json({
      id: String(data.id),
      materialId: data.material_id ? String(data.material_id) : null,
      materialTitle: String(data.title),
      style: data.style as SummaryStyle,
      content: String(data.content),
      createdAt: String(data.created_at),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao salvar resumo.' });
  }
});

studyRouter.patch('/summaries/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { content } = req.body as { content: string };
    const { error } = await req
      .supabase!.from('summaries')
      .update({ content })
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao editar resumo.' });
  }
});

studyRouter.delete('/summaries/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { error } = await req
      .supabase!.from('summaries')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao excluir resumo.' });
  }
});

// ---- Quiz Attempts ----
studyRouter.post('/quiz-attempts', async (req: AuthenticatedRequest, res) => {
  try {
    const { id, materialId, materialTitle, total, correct, percentage, difficulty } = req.body as {
      id?: string;
      materialId: string | null;
      materialTitle: string;
      total: number;
      correct: number;
      percentage: number;
      difficulty: Difficulty;
    };

    const row = {
      id: ensureUuid(id),
      user_id: req.authUser!.id,
      material_id: isValidUuid(materialId) ? materialId : null,
      material_title: materialTitle,
      difficulty,
      score: correct,
      total,
      percentage,
    };

    const { data, error } = await req
      .supabase!.from('quiz_attempts')
      .insert(row)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await incrementUserBonusXp(req.supabase!, req.authUser!.id, Math.max(0, correct * 15));

    res.status(201).json({
      id: String(data.id),
      materialId: data.material_id ? String(data.material_id) : null,
      materialTitle: String(data.material_title),
      total: Number(data.total),
      correct: Number(data.score),
      percentage: Number(data.percentage),
      difficulty: data.difficulty as Difficulty,
      date: String(data.completed_at),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao registrar simulado.',
    });
  }
});

// ---- Flashcards (SM-2) ----
studyRouter.post('/flashcards/batch', async (req: AuthenticatedRequest, res) => {
  try {
    const { items } = req.body as {
      items: Array<{
        id?: string;
        subjectId: string;
        materialId: string | null;
        front: string;
        back: string;
      }>;
    };
    const now = new Date().toISOString();
    const rows = (items ?? []).map((item) => ({
      id: ensureUuid(item.id),
      user_id: req.authUser!.id,
      subject_id: item.subjectId,
      material_id: isValidUuid(item.materialId) ? item.materialId : null,
      front: item.front,
      back: item.back,
      interval_days: 0,
      ease_factor: 2.5,
      repetitions: 0,
      next_review_at: now,
      last_reviewed_at: null,
    }));

    const { data, error } = await req.supabase!.from('flashcards').insert(rows).select('*');
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await incrementUserBonusXp(req.supabase!, req.authUser!.id, rows.length * 10);

    res.status(201).json({
      items: (data ?? []).map((f) => ({
        id: String(f.id),
        subjectId: String(f.subject_id),
        materialId: f.material_id ? String(f.material_id) : null,
        front: String(f.front),
        back: String(f.back),
        intervalDays: Number(f.interval_days),
        easeFactor: Number(f.ease_factor),
        repetitions: Number(f.repetitions),
        nextReviewAt: String(f.next_review_at),
        lastReviewedAt: f.last_reviewed_at ? String(f.last_reviewed_at) : null,
      })),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao criar flashcards.',
    });
  }
});

studyRouter.patch('/flashcards/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { intervalDays, easeFactor, repetitions, nextReviewAt, lastReviewedAt, xpGain } =
      req.body as {
        intervalDays: number;
        easeFactor: number;
        repetitions: number;
        nextReviewAt: string;
        lastReviewedAt: string | null;
        xpGain?: number;
      };

    const { error } = await req
      .supabase!.from('flashcards')
      .update({
        interval_days: intervalDays,
        ease_factor: easeFactor,
        repetitions,
        next_review_at: nextReviewAt,
        last_reviewed_at: lastReviewedAt,
      })
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    if (xpGain && xpGain > 0) {
      await incrementUserBonusXp(req.supabase!, req.authUser!.id, xpGain);
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao atualizar flashcard.',
    });
  }
});

studyRouter.delete('/flashcards/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { error } = await req
      .supabase!.from('flashcards')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao excluir flashcard.',
    });
  }
});

// ---- Kanban Study Tasks ----
studyRouter.post('/tasks', async (req: AuthenticatedRequest, res) => {
  try {
    const { id, subjectId, title, status, priority, dueDate } = req.body as {
      id?: string;
      subjectId: string | null;
      title: string;
      status: TaskStatus;
      priority: TaskPriority;
      dueDate: string;
    };
    const row = {
      id: ensureUuid(id),
      user_id: req.authUser!.id,
      subject_id: isValidUuid(subjectId) ? subjectId : null,
      title: title.trim(),
      status,
      priority,
      due_date: dueDate || null,
    };

    const { data, error } = await req
      .supabase!.from('study_tasks')
      .insert(row)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json({
      id: String(data.id),
      subjectId: data.subject_id ? String(data.subject_id) : null,
      title: String(data.title),
      status: data.status as TaskStatus,
      priority: data.priority as TaskPriority,
      dueDate: data.due_date ? String(data.due_date) : '',
      createdAt: String(data.created_at),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao criar tarefa.' });
  }
});

studyRouter.patch('/tasks/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { status } = req.body as { status: TaskStatus };
    const { error } = await req
      .supabase!.from('study_tasks')
      .update({ status })
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    if (status === 'done') {
      await incrementUserBonusXp(req.supabase!, req.authUser!.id, 20);
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao mover tarefa.' });
  }
});

studyRouter.delete('/tasks/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const { error } = await req
      .supabase!.from('study_tasks')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.authUser!.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao excluir tarefa.' });
  }
});

// ---- Pomodoro Focus Sessions ----
studyRouter.post('/focus-sessions', async (req: AuthenticatedRequest, res) => {
  try {
    const { id, subjectId, subjectName, minutes } = req.body as {
      id?: string;
      subjectId: string | null;
      subjectName: string;
      minutes: number;
    };

    const row = {
      id: ensureUuid(id),
      user_id: req.authUser!.id,
      subject_id: isValidUuid(subjectId) ? subjectId : null,
      subject_name: subjectName,
      minutes,
    };

    const { data, error } = await req
      .supabase!.from('focus_sessions')
      .insert(row)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await incrementUserBonusXp(
      req.supabase!,
      req.authUser!.id,
      Math.max(15, Math.round(minutes * 1.6)),
    );

    res.status(201).json({
      id: String(data.id),
      subjectId: data.subject_id ? String(data.subject_id) : null,
      subjectName: String(data.subject_name),
      minutes: Number(data.minutes),
      completedAt: String(data.completed_at),
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao salvar sessão Pomodoro.',
    });
  }
});

// ---- Socratic AI Tutor History ----
studyRouter.post('/tutor-messages', async (req: AuthenticatedRequest, res) => {
  try {
    const { contextKey, messages } = req.body as {
      contextKey: string;
      messages: ChatMessage[];
    };

    const rows = (messages ?? []).map((m) => ({
      id: ensureUuid(m.id),
      user_id: req.authUser!.id,
      context_key: contextKey,
      role: m.role,
      content: m.content,
      created_at: m.timestamp || new Date().toISOString(),
    }));

    if (rows.length > 0) {
      const { error } = await req.supabase!.from('tutor_messages').insert(rows);
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
    }

    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao salvar conversa com o Tutor IA.',
    });
  }
});

studyRouter.delete('/tutor-messages/:contextKey', async (req: AuthenticatedRequest, res) => {
  try {
    const { error } = await req
      .supabase!.from('tutor_messages')
      .delete()
      .eq('user_id', req.authUser!.id)
      .eq('context_key', req.params.contextKey);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erro ao limpar histórico do Tutor IA.',
    });
  }
});
