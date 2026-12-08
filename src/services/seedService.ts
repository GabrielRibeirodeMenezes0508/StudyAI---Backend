import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(val?: string | null): val is string {
  return Boolean(val && UUID_REGEX.test(val));
}

export function ensureUuid(val?: string | null): string {
  return isValidUuid(val) ? val : crypto.randomUUID();
}

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
};

const daysFromNowDate = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export function buildDefaultSeedPayload(): StudyState {
  return {
    subjects: [
      { id: 'subj-historia', name: 'História', color: '#f59e0b', icon: 'Landmark' },
      { id: 'subj-programacao', name: 'Programação', color: '#6366f1', icon: 'Code2' },
      { id: 'subj-biologia', name: 'Biologia', color: '#10b981', icon: 'Leaf' },
    ],
    materials: [
      {
        id: 'mat-revolucao',
        subjectId: 'subj-historia',
        title: 'Revolução Francesa — causas e consequências',
        tags: ['revolução', 'frança', 'iluminismo'],
        createdAt: daysAgo(2),
        updatedAt: daysAgo(1),
        content: `A Revolução Francesa foi um período de radical mudança política e social na França que teve início em 1789 e durou até 1799. Suas causas estavam ligadas à crise financeira do Estado, ao descontentamento da população com os impostos e à influência das ideias iluministas, que defendiam liberdade, igualdade e fraternidade.

A sociedade francesa era dividida em três estados: o Primeiro Estado (clero), o Segundo Estado (nobreza) e o Terceiro Estado (povo comum), que pagava a maior parte dos impostos. A crise das colheitas e o aumento do preço do pão agravaram a insatisfação popular.

Em 1789, a Assembleia Nacional foi formada e a Bastilha foi tomada em 14 de julho, data que simboliza o início da revolução. A Declaração dos Direitos do Homem e do Cidadão proclamou a igualdade perante a lei e os direitos fundamentais.

A revolução passou por fases radicais, incluindo o período do Terror, liderado por Robespierre, com execuções em massa na guilhotina. Em 1799, Napoleão Bonaparte tomou o poder, encerrando a experiência revolucionária, mas mantendo parte de suas conquistas, como o Código Civil.

Suas consequências foram profundas: fim do feudalismo, ascensão da burguesia, difusão das ideias democráticas e nacionalismo na Europa. A Revolução Francesa influenciou movimentos liberais e democráticos em todo o mundo.`,
      },
      {
        id: 'mat-react-hooks',
        subjectId: 'subj-programacao',
        title: 'React Hooks — useState, useEffect e useMemo',
        tags: ['react', 'hooks', 'frontend'],
        createdAt: daysAgo(1),
        updatedAt: daysAgo(0),
        content: `Hooks são funções especiais do React que permitem usar estado e outros recursos em componentes funcionais. Eles foram introduzidos na versão 16.8 e revolucionaram a forma de escrever componentes.

O useState é o hook mais básico: ele cria uma variável de estado e uma função para atualizá-la. O estado é preservado entre renderizações e, quando atualizado, dispara uma nova renderização do componente. É ideal para contadores, formulários e qualquer dado que muda com a interação do usuário.

O useEffect sincroniza o componente com sistemas externos, como chamadas de API, timers e manipulação do DOM. Ele recebe uma função e um array de dependências. Se o array for omitido, roda após cada renderização; se for vazio, roda apenas na montagem. A função pode retornar uma função de limpeza, executada antes da próxima execução ou na desmontagem.

O useMemo otimiza o desempenho memorizando o resultado de um cálculo custoso. Ele recalcula apenas quando uma das dependências muda, evitando trabalho desnecessário a cada renderização. Já o useCallback memoriza a função em si, útil para passar callbacks a componentes filhos memoizados.

As regras dos Hooks são essenciais: chame-os sempre no topo do componente, nunca dentro de loops, condições ou funções aninhadas, e apenas em componentes React ou hooks customizados.`,
      },
      {
        id: 'mat-fotossintese',
        subjectId: 'subj-biologia',
        title: 'Fotossíntese — processo e importância',
        tags: ['fotossíntese', 'plantas', 'energia'],
        createdAt: daysAgo(3),
        updatedAt: daysAgo(2),
        content: `A fotossíntese é o processo pelo qual plantas, algas e algumas bactérias convertem luz solar, água e dióxido de carbono em glicose e oxigênio. Ela ocorre principalmente nas folhas, dentro de organelas chamadas cloroplastos, que contêm o pigmento verde clorofila.

A equação geral da fotossíntese é: 6CO2 + 6H2O + luz solar → C6H12O6 + 6O2. Ou seja, seis moléculas de dióxido de carbono mais seis de água, na presença de luz, produzem uma molécula de glicose e seis de oxigênio.

O processo acontece em duas etapas: a fase clara (fotoquímica) e a fase escura (química). Na fase clara, que ocorre nos tilacoides, a luz é absorvida e a água é quebrada (fotólise), liberando oxigênio e produzindo ATP e NADPH. Na fase escura, que ocorre no estroma, o ciclo de Calvin usa o ATP e o NADPH para fixar o carbono e produzir glicose.

A fotossíntese é fundamental para a vida na Terra: produz praticamente todo o oxigênio da atmosfera, forma a base das cadeias alimentares e regula o clima ao absorver dióxido de carbono. Fatores como intensidade de luz, concentração de CO2 e temperatura influenciam sua taxa.`,
      },
    ],
    summaries: [
      {
        id: 'sum-seed-1',
        materialId: 'mat-react-hooks',
        materialTitle: 'React Hooks — useState, useEffect e useMemo',
        style: 'bullets',
        createdAt: daysAgo(0),
        content: `## Tópicos-chave — React Hooks

### Visão Geral
Hooks são funções especiais introduzidas no React 16.8 para gerenciar estado e ciclo de vida em componentes funcionais.

### Pontos Essenciais
• useState cria estado local preservado entre renderizações e dispara re-render ao atualizar.
• useEffect sincroniza o componente com sistemas externos (APIs, timers, DOM) controlado por array de dependências.
• useMemo memoriza o retorno de cálculos pesados; useCallback memoriza referências de funções.
• Regras fundamentais: invocar sempre no topo do componente, nunca dentro de loops ou condicionais.

### Palavras-chave para Revisão
useState · useEffect · useMemo · useCallback · Componentes Funcionais`,
      },
    ],
    attempts: [
      {
        id: 'att-seed-1',
        materialId: 'mat-react-hooks',
        materialTitle: 'React Hooks — useState, useEffect e useMemo',
        total: 5,
        correct: 4,
        percentage: 80,
        difficulty: 'medio',
        date: daysAgo(0),
      },
      {
        id: 'att-seed-2',
        materialId: 'mat-fotossintese',
        materialTitle: 'Fotossíntese — processo e importância',
        total: 5,
        correct: 4,
        percentage: 80,
        difficulty: 'facil',
        date: daysAgo(1),
      },
      {
        id: 'att-seed-3',
        materialId: 'mat-revolucao',
        materialTitle: 'Revolução Francesa — causas e consequências',
        total: 3,
        correct: 3,
        percentage: 100,
        difficulty: 'medio',
        date: daysAgo(2),
      },
    ],
    flashcards: [
      {
        id: 'fc-1',
        subjectId: 'subj-programacao',
        materialId: 'mat-react-hooks',
        front: 'Qual a diferença prática entre useMemo e useCallback no React?',
        back: 'O useMemo memoriza o RESULTADO de um cálculo custoso, enquanto o useCallback memoriza a própria FUNÇÃO para manter estabilidade referencial em filhos memoizados.',
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewAt: daysAgo(0),
        lastReviewedAt: null,
      },
      {
        id: 'fc-2',
        subjectId: 'subj-programacao',
        materialId: 'mat-react-hooks',
        front: 'O que acontece quando passamos um array vazio [] para o useEffect?',
        back: 'O efeito executa apenas uma única vez após a montagem inicial do componente (e sua limpeza roda na desmontagem).',
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewAt: daysAgo(0),
        lastReviewedAt: null,
      },
      {
        id: 'fc-3',
        subjectId: 'subj-biologia',
        materialId: 'mat-fotossintese',
        front: 'Onde ocorrem a Fase Clara e a Fase Escura da fotossíntese?',
        back: 'A Fase Clara (fotoquímica, fotólise da água) ocorre nos tilacoides; a Fase Escura (Ciclo de Calvin, fixação do carbono) ocorre no estroma do cloroplasto.',
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewAt: daysAgo(0),
        lastReviewedAt: null,
      },
      {
        id: 'fc-4',
        subjectId: 'subj-historia',
        materialId: 'mat-revolucao',
        front: 'Como era dividida a sociedade estamental francesa antes de 1789?',
        back: 'Primeiro Estado (clero), Segundo Estado (nobreza) e Terceiro Estado (burguesia, camponeses e trabalhadores urbanos, que arcavam com os impostos).',
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewAt: daysAgo(0),
        lastReviewedAt: null,
      },
      {
        id: 'fc-5',
        subjectId: 'subj-biologia',
        materialId: 'mat-fotossintese',
        front: 'Qual é a equação química geral balanceada da fotossíntese?',
        back: '6CO₂ + 6H₂O + luz solar → C₆H₁₂O₆ (glicose) + 6O₂ (oxigênio).',
        intervalDays: 3,
        easeFactor: 2.6,
        repetitions: 2,
        nextReviewAt: daysAgo(-2),
        lastReviewedAt: daysAgo(1),
      },
    ],
    tasks: [
      {
        id: 'tsk-1',
        subjectId: 'subj-programacao',
        title: 'Praticar quiz difícil sobre regras dos React Hooks',
        status: 'todo',
        priority: 'alta',
        dueDate: daysFromNowDate(1),
        createdAt: daysAgo(1),
      },
      {
        id: 'tsk-2',
        subjectId: 'subj-biologia',
        title: 'Revisar flashcards do Ciclo de Calvin e fotólise',
        status: 'doing',
        priority: 'media',
        dueDate: daysFromNowDate(2),
        createdAt: daysAgo(2),
      },
      {
        id: 'tsk-3',
        subjectId: 'subj-historia',
        title: 'Gerar mapa de conceitos da Revolução Francesa',
        status: 'done',
        priority: 'baixa',
        dueDate: daysFromNowDate(0),
        createdAt: daysAgo(3),
      },
    ],
    focusSessions: [
      {
        id: 'foc-1',
        subjectId: 'subj-programacao',
        subjectName: 'Programação',
        minutes: 25,
        completedAt: daysAgo(0),
      },
      {
        id: 'foc-2',
        subjectId: 'subj-biologia',
        subjectName: 'Biologia',
        minutes: 25,
        completedAt: daysAgo(1),
      },
      {
        id: 'foc-3',
        subjectId: 'subj-historia',
        subjectName: 'História',
        minutes: 50,
        completedAt: daysAgo(2),
      },
    ],
    tutorHistory: {},
    xpBonus: 50,
    settings: { theme: 'light', apiKey: '', aiMode: 'demo' },
  };
}

export async function incrementUserBonusXp(
  supabase: SupabaseClient,
  userId: string,
  deltaXp: number,
): Promise<void> {
  if (deltaXp <= 0) return;
  const { data: profile } = await supabase
    .from('profiles')
    .select('bonus_xp')
    .eq('id', userId)
    .maybeSingle();

  const current = Number(profile?.bonus_xp ?? 0);
  await supabase
    .from('profiles')
    .update({ bonus_xp: current + deltaXp, updated_at: new Date().toISOString() })
    .eq('id', userId);
}

/**
 * Replaces the user's entire workspace in Supabase PostgreSQL with `payload`
 * (used both for initial seeding and `.json` backup restoration), mapping any
 * non-UUID legacy IDs to fresh PostgreSQL UUIDv4s while preserving all foreign keys.
 */
export async function replaceWorkspaceInSupabase(
  supabase: SupabaseClient,
  userId: string,
  payload: Partial<StudyState>,
): Promise<void> {
  // 1. Delete existing user records in dependency order (RLS scopes strictly to userId)
  await Promise.all([
    supabase.from('tutor_messages').delete().eq('user_id', userId),
    supabase.from('focus_sessions').delete().eq('user_id', userId),
    supabase.from('study_tasks').delete().eq('user_id', userId),
    supabase.from('flashcards').delete().eq('user_id', userId),
    supabase.from('quiz_attempts').delete().eq('user_id', userId),
    supabase.from('summaries').delete().eq('user_id', userId),
  ]);
  await supabase.from('materials').delete().eq('user_id', userId);
  await supabase.from('subjects').delete().eq('user_id', userId);

  const subjectIdMap = new Map<string, string>();
  const materialIdMap = new Map<string, string>();

  // 2. Insert Subjects
  const subjects = payload.subjects ?? [];
  if (subjects.length > 0) {
    const subjectRows = subjects.map((s) => {
      const newId = crypto.randomUUID();
      subjectIdMap.set(s.id, newId);
      return {
        id: newId,
        user_id: userId,
        name: s.name,
        color: s.color || '#6366f1',
        icon: s.icon || 'BookOpen',
      };
    });
    const { error } = await supabase.from('subjects').insert(subjectRows);
    if (error) throw new Error(`Erro ao inserir matérias no Supabase: ${error.message}`);
  }

  const fallbackSubjectId = Array.from(subjectIdMap.values())[0] ?? null;

  // 3. Insert Materials
  const materials = payload.materials ?? [];
  if (materials.length > 0 && fallbackSubjectId) {
    const materialRows = materials.map((m) => {
      const newId = crypto.randomUUID();
      materialIdMap.set(m.id, newId);
      return {
        id: newId,
        user_id: userId,
        subject_id: subjectIdMap.get(m.subjectId) ?? fallbackSubjectId,
        title: m.title,
        tags: Array.isArray(m.tags) ? m.tags : [],
        content: m.content,
        created_at: m.createdAt || new Date().toISOString(),
        updated_at: m.updatedAt || new Date().toISOString(),
      };
    });
    const { error } = await supabase.from('materials').insert(materialRows);
    if (error) throw new Error(`Erro ao inserir materiais no Supabase: ${error.message}`);
  }

  // 4. Insert Summaries, Quiz Attempts, Flashcards, Tasks, Focus Sessions, Tutor Messages
  const summaries = payload.summaries ?? [];
  if (summaries.length > 0) {
    const summaryRows = summaries.map((s) => ({
      id: crypto.randomUUID(),
      user_id: userId,
      material_id: s.materialId ? (materialIdMap.get(s.materialId) ?? null) : null,
      subject_id: fallbackSubjectId,
      title: s.materialTitle || 'Resumo de Estudo',
      style: s.style,
      content: s.content,
      created_at: s.createdAt || new Date().toISOString(),
    }));
    await supabase.from('summaries').insert(summaryRows);
  }

  const attempts = payload.attempts ?? [];
  if (attempts.length > 0) {
    const attemptRows = attempts.map((a) => ({
      id: crypto.randomUUID(),
      user_id: userId,
      material_id: a.materialId ? (materialIdMap.get(a.materialId) ?? null) : null,
      subject_id: fallbackSubjectId,
      material_title: a.materialTitle,
      difficulty: a.difficulty,
      score: a.correct,
      total: a.total,
      percentage: a.percentage,
      completed_at: a.date || new Date().toISOString(),
    }));
    await supabase.from('quiz_attempts').insert(attemptRows);
  }

  const flashcards = payload.flashcards ?? [];
  if (flashcards.length > 0 && fallbackSubjectId) {
    const flashcardRows = flashcards.map((f) => ({
      id: crypto.randomUUID(),
      user_id: userId,
      subject_id: subjectIdMap.get(f.subjectId) ?? fallbackSubjectId,
      material_id: f.materialId ? (materialIdMap.get(f.materialId) ?? null) : null,
      front: f.front,
      back: f.back,
      interval_days: f.intervalDays ?? 0,
      ease_factor: f.easeFactor ?? 2.5,
      repetitions: f.repetitions ?? 0,
      next_review_at: f.nextReviewAt || new Date().toISOString(),
      last_reviewed_at: f.lastReviewedAt || null,
    }));
    await supabase.from('flashcards').insert(flashcardRows);
  }

  const tasks = payload.tasks ?? [];
  if (tasks.length > 0) {
    const taskRows = tasks.map((t) => ({
      id: crypto.randomUUID(),
      user_id: userId,
      subject_id: t.subjectId ? (subjectIdMap.get(t.subjectId) ?? null) : null,
      title: t.title,
      priority: t.priority,
      status: t.status,
      due_date: t.dueDate || null,
      created_at: t.createdAt || new Date().toISOString(),
    }));
    await supabase.from('study_tasks').insert(taskRows);
  }

  const focusSessions = payload.focusSessions ?? [];
  if (focusSessions.length > 0) {
    const focusRows = focusSessions.map((f) => ({
      id: crypto.randomUUID(),
      user_id: userId,
      subject_id: f.subjectId ? (subjectIdMap.get(f.subjectId) ?? null) : null,
      subject_name: f.subjectName,
      minutes: f.minutes,
      completed_at: f.completedAt || new Date().toISOString(),
    }));
    await supabase.from('focus_sessions').insert(focusRows);
  }

  const tutorHistory = payload.tutorHistory ?? {};
  const tutorRows: Array<Record<string, unknown>> = [];
  for (const [ctxKey, msgs] of Object.entries(tutorHistory)) {
    const mappedCtx = ctxKey === 'all' ? 'all' : (materialIdMap.get(ctxKey) ?? ctxKey);
    for (const msg of msgs ?? []) {
      tutorRows.push({
        id: crypto.randomUUID(),
        user_id: userId,
        context_key: mappedCtx,
        role: msg.role,
        content: msg.content,
        created_at: msg.timestamp || new Date().toISOString(),
      });
    }
  }
  if (tutorRows.length > 0) {
    await supabase.from('tutor_messages').insert(tutorRows);
  }

  // 5. Update profile bonus_xp and settings
  await supabase
    .from('profiles')
    .update({
      bonus_xp: payload.xpBonus ?? 50,
      theme: payload.settings?.theme ?? 'light',
      ai_mode: payload.settings?.aiMode ?? 'demo',
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);
}

/**
 * Loads the complete StudyState for `userId` from Supabase PostgreSQL.
 */
export async function fetchWorkspaceFromSupabase(
  supabase: SupabaseClient,
  userId: string,
): Promise<StudyState> {
  const [
    profileRes,
    subjectsRes,
    materialsRes,
    summariesRes,
    attemptsRes,
    flashcardsRes,
    tasksRes,
    focusRes,
    tutorRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('subjects').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    supabase.from('materials').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
    supabase.from('summaries').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('quiz_attempts').select('*').eq('user_id', userId).order('completed_at', { ascending: false }),
    supabase.from('flashcards').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('study_tasks').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('focus_sessions').select('*').eq('user_id', userId).order('completed_at', { ascending: false }),
    supabase.from('tutor_messages').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
  ]);

  const tutorHistory: Record<string, ChatMessage[]> = {};
  for (const row of tutorRes.data ?? []) {
    const key = String(row.context_key);
    if (!tutorHistory[key]) tutorHistory[key] = [];
    tutorHistory[key].push({
      id: String(row.id),
      role: row.role as 'user' | 'assistant',
      content: String(row.content),
      timestamp: String(row.created_at),
    });
  }

  return {
    subjects: (subjectsRes.data ?? []).map((s) => ({
      id: String(s.id),
      name: String(s.name),
      color: String(s.color),
      icon: String(s.icon),
    })),
    materials: (materialsRes.data ?? []).map((m) => ({
      id: String(m.id),
      subjectId: String(m.subject_id),
      title: String(m.title),
      tags: Array.isArray(m.tags) ? (m.tags as string[]) : [],
      content: String(m.content),
      createdAt: String(m.created_at),
      updatedAt: String(m.updated_at),
    })),
    summaries: (summariesRes.data ?? []).map((s) => ({
      id: String(s.id),
      materialId: s.material_id ? String(s.material_id) : null,
      materialTitle: String(s.title),
      style: s.style as SummaryStyle,
      content: String(s.content),
      createdAt: String(s.created_at),
    })),
    attempts: (attemptsRes.data ?? []).map((a) => ({
      id: String(a.id),
      materialId: a.material_id ? String(a.material_id) : null,
      materialTitle: String(a.material_title),
      total: Number(a.total),
      correct: Number(a.score),
      percentage: Number(a.percentage ?? (a.total > 0 ? Math.round((a.score / a.total) * 100) : 0)),
      difficulty: a.difficulty as Difficulty,
      date: String(a.completed_at),
    })),
    flashcards: (flashcardsRes.data ?? []).map((f) => ({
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
    tasks: (tasksRes.data ?? []).map((t) => ({
      id: String(t.id),
      subjectId: t.subject_id ? String(t.subject_id) : null,
      title: String(t.title),
      status: t.status as TaskStatus,
      priority: t.priority as TaskPriority,
      dueDate: t.due_date ? String(t.due_date) : '',
      createdAt: String(t.created_at),
    })),
    focusSessions: (focusRes.data ?? []).map((f) => ({
      id: String(f.id),
      subjectId: f.subject_id ? String(f.subject_id) : null,
      subjectName: String(f.subject_name),
      minutes: Number(f.minutes),
      completedAt: String(f.completed_at),
    })),
    tutorHistory,
    xpBonus: Number(profileRes.data?.bonus_xp ?? 0),
    settings: {
      theme: (profileRes.data?.theme as Theme) ?? 'light',
      aiMode: (profileRes.data?.ai_mode as AiMode) ?? 'demo',
      apiKey: '',
      language: (profileRes.data?.preferred_lang as Language) ?? 'pt-BR',
    },
  };
}
