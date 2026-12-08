import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  askTutor,
  generateFlashcards,
  generateQuestions,
  generateSummary,
  testGeminiConnection,
} from '../services/aiService.js';
import type {
  AiMode,
  ChatMessage,
  Difficulty,
  Language,
  SummaryStyle,
} from '../types/study.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.post('/test', async (req, res) => {
  try {
    const { apiKey, lang } = (req.body ?? {}) as { apiKey?: string; lang?: Language };
    const result = await testGeminiConnection({ apiKey, lang });
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Falha ao testar conexão com Gemini.',
    });
  }
});

aiRouter.post('/summary', async (req, res) => {
  try {
    const { text, title, style, mode, apiKey, lang } = req.body as {
      text: string;
      title: string;
      style: SummaryStyle;
      mode: AiMode;
      apiKey?: string;
      lang?: Language;
    };
    const summary = await generateSummary({
      text,
      title,
      style,
      mode,
      apiKey: apiKey ?? '',
      lang,
    });
    res.json({ content: summary });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Erro ao gerar resumo com IA.',
    });
  }
});

aiRouter.post('/questions', async (req, res) => {
  try {
    const { text, title, count, difficulty, mode, apiKey, lang } = req.body as {
      text: string;
      title: string;
      count: number;
      difficulty: Difficulty;
      mode: AiMode;
      apiKey?: string;
      lang?: Language;
    };
    const questions = await generateQuestions({
      text,
      title,
      count,
      difficulty,
      mode,
      apiKey: apiKey ?? '',
      lang,
    });
    res.json({ questions });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Erro ao gerar questões com IA.',
    });
  }
});

aiRouter.post('/flashcards', async (req, res) => {
  try {
    const { text, title, count, mode, apiKey, lang } = req.body as {
      text: string;
      title: string;
      count: number;
      mode: AiMode;
      apiKey?: string;
      lang?: Language;
    };
    const flashcards = await generateFlashcards({
      text,
      title,
      count,
      mode,
      apiKey: apiKey ?? '',
      lang,
    });
    res.json({ flashcards });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Erro ao gerar flashcards com IA.',
    });
  }
});

aiRouter.post('/tutor', async (req, res) => {
  try {
    const { text, title, userMessage, history, mode, apiKey, lang } = req.body as {
      text: string;
      title: string;
      userMessage: string;
      history: ChatMessage[];
      mode: AiMode;
      apiKey?: string;
      lang?: Language;
    };
    const reply = await askTutor({
      text,
      title,
      userMessage,
      history: history ?? [],
      mode,
      apiKey: apiKey ?? '',
      lang,
    });
    res.json({ reply });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Erro ao consultar Tutor IA.',
    });
  }
});
