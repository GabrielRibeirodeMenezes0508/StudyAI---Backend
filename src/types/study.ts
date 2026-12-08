export type SummaryStyle = 'bullets' | 'feynman' | 'concepts';
export type Difficulty = 'facil' | 'medio' | 'dificil';
export type AiMode = 'demo' | 'gemini';
export type Theme = 'light' | 'dark';
export type Language = 'pt-BR' | 'en';

export type FlashcardRating = 'errei' | 'dificil' | 'bom' | 'facil';
export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'baixa' | 'media' | 'alta';

export interface User {
  id: string;
  name: string;
  email: string;
  studyGoal: string;
  createdAt: string;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface Material {
  id: string;
  subjectId: string;
  title: string;
  tags: string[];
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface Summary {
  id: string;
  materialId: string | null;
  materialTitle: string;
  style: SummaryStyle;
  content: string;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExerciseAttempt {
  id: string;
  materialId: string | null;
  materialTitle: string;
  total: number;
  correct: number;
  percentage: number;
  difficulty: Difficulty;
  date: string;
}

export interface Flashcard {
  id: string;
  subjectId: string;
  materialId: string | null;
  front: string;
  back: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: string;
  lastReviewedAt: string | null;
}

export interface StudyTask {
  id: string;
  subjectId: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  subjectId: string | null;
  subjectName: string;
  minutes: number;
  completedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface Settings {
  theme: Theme;
  apiKey: string;
  aiMode: AiMode;
  language?: Language;
  serverHasGeminiKey?: boolean;
}

export interface StudyState {
  subjects: Subject[];
  materials: Material[];
  summaries: Summary[];
  attempts: ExerciseAttempt[];
  flashcards: Flashcard[];
  tasks: StudyTask[];
  focusSessions: FocusSession[];
  tutorHistory: Record<string, ChatMessage[]>;
  xpBonus: number;
  settings: Settings;
}
