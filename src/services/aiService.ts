import { getEnvConfig } from '../config/env.js';
import type {
  AiMode,
  ChatMessage,
  Difficulty,
  Language,
  QuizQuestion,
  SummaryStyle,
} from '../types/study.js';

const STOPWORDS = new Set([
  'para', 'como', 'mais', 'pelo', 'pela', 'pelos', 'pelas', 'seus', 'suas', 'este', 'esta',
  'esse', 'essa', 'isso', 'isto', 'entre', 'sobre', 'quando', 'onde', 'muito', 'muita',
  'cada', 'apenas', 'durante', 'parte', 'forma', 'foram', 'estavam', 'estava', 'seria',
  'pode', 'podem', 'fazer', 'feito', 'feita', 'sendo', 'seja', 'também', 'assim', 'então',
  'depois', 'antes', 'desde', 'mesmo', 'mesma', 'outro', 'outra', 'outros', 'outras',
  'todos', 'todas', 'todo', 'toda', 'algum', 'alguma', 'alguns', 'algumas', 'qual', 'quais',
  'porque', 'porém', 'contudo', 'entretanto', 'além', 'disso', 'dessa', 'desse', 'neste',
  'nesta', 'nesse', 'nessa', 'através', 'dentro', 'fora', 'após', 'contra', 'sempre', 'nunca',
  'maior', 'menor', 'grande', 'grandes', 'novo', 'nova', 'novos', 'novas', 'dois', 'duas',
  'três', 'seis', 'são', 'foi', 'era', 'eram', 'tem', 'têm', 'teve', 'tinha', 'uma', 'umas',
  'uns', 'dos', 'das', 'nos', 'nas', 'aos', 'com', 'sem', 'por', 'que', 'não', 'sim',
  'with', 'from', 'that', 'this', 'have', 'been', 'were', 'they', 'their', 'what', 'when',
  'where', 'which', 'into', 'only', 'also', 'more', 'most', 'some', 'such', 'than', 'then',
  'about', 'after', 'before', 'between', 'during', 'through', 'under', 'over', 'very',
]);

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const uid = () => Math.random().toString(36).slice(2, 10);

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length > 20);
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 35 && s.length <= 280);
}

function extractKeyTerms(text: string, limit = 12): string[] {
  const tokens = text.match(/[A-Za-zÀ-ÿ0-9]{4,}/g) ?? [];
  const scores = new Map<string, { display: string; score: number }>();

  for (const raw of tokens) {
    const lower = raw.toLowerCase();
    if (STOPWORDS.has(lower) || /^\d+$/.test(raw)) continue;
    const isCamelOrAcronym = /[a-z][A-Z]/.test(raw) || /^[A-Z0-9]{2,}$/.test(raw);
    const isCapitalized = /^[A-ZÀ-Ý]/.test(raw);
    const bonus = isCamelOrAcronym ? 3 : isCapitalized ? 1.6 : 1;
    const prev = scores.get(lower);
    if (prev) {
      prev.score += bonus;
      if (isCamelOrAcronym) prev.display = raw;
    } else {
      scores.set(lower, { display: raw, score: bonus });
    }
  }

  return Array.from(scores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.display);
}

function shuffleWithIndex<T>(items: T[], correctOriginalIdx: number): { options: T[]; correctIndex: number } {
  const tagged = items.map((item, i) => ({ item, isCorrect: i === correctOriginalIdx }));
  for (let i = tagged.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }
  return {
    options: tagged.map((t) => t.item),
    correctIndex: tagged.findIndex((t) => t.isCorrect),
  };
}

function buildDemoSummary(text: string, title: string, style: SummaryStyle, lang: Language): string {
  const paragraphs = splitParagraphs(text);
  const sentences = splitSentences(text);
  const terms = extractKeyTerms(text, 8);
  const lead = sentences[0] ?? text.slice(0, 180);
  const en = lang === 'en';

  const scoredSentences = sentences
    .map((sentence, idx) => {
      const lower = sentence.toLowerCase();
      const hits = terms.reduce((acc, t) => (lower.includes(t.toLowerCase()) ? acc + 1 : acc), 0);
      return { sentence, idx, score: hits + (idx === 0 ? 1.5 : 0) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(6, Math.max(3, sentences.length)))
    .sort((a, b) => a.idx - b.idx)
    .map((s) => s.sentence);

  if (style === 'bullets') {
    const bullets = scoredSentences.map((s) => `• ${s}`).join('\n');
    const termList = terms.length
      ? terms.join(' · ')
      : en
        ? 'Core concepts from the text'
        : 'Conceitos gerais do texto';
    return [
      en ? `## Key Bullet Points — ${title}` : `## Tópicos-chave — ${title}`,
      '',
      en ? '### Overview' : '### Visão Geral',
      lead,
      '',
      en ? '### Essential Points' : '### Pontos Essenciais',
      bullets,
      '',
      en ? '### Review Keywords' : '### Palavras-chave para Revisão',
      termList,
    ].join('\n');
  }

  if (style === 'feynman') {
    const steps = (paragraphs.length ? paragraphs : scoredSentences)
      .slice(0, 4)
      .map((p, idx) => {
        const firstSentence = splitSentences(p)[0] ?? p;
        return `${idx + 1}. ${firstSentence}`;
      })
      .join('\n');

    const t1 = terms[0] ?? (en ? 'the core topic' : 'o tema principal');
    const t2 = terms[1] ?? (en ? 'its practical application' : 'sua aplicação prática');

    return en
      ? [
          `## Simplified Explanation (Feynman Style) — ${title}`,
          '',
          '### 1. In plain language',
          `Imagine explaining this topic to someone seeing it for the very first time: ${lead}`,
          '',
          '### 2. Step-by-step breakdown',
          steps,
          '',
          '### 3. Quick Feynman Self-Check',
          `• Try explaining out loud, without looking at your notes, the role of **${t1}** and how it connects to **${t2}**.`,
          '• If you get stuck on technical jargon, revisit that paragraph and rephrase it with an everyday example.',
        ].join('\n')
      : [
          `## Explicação Simplificada (Estilo Feynman) — ${title}`,
          '',
          '### 1. Em linguagem simples',
          `Imagine explicar este assunto para alguém que nunca viu o tema: ${lead}`,
          '',
          '### 2. Como funciona passo a passo',
          steps,
          '',
          '### 3. Autoavaliação rápida (Método Feynman)',
          `• Tente explicar em voz alta, sem olhar o material, qual é o papel de **${t1}** e como ele se conecta com **${t2}**.`,
          '• Se travar em algum termo técnico, volte ao parágrafo correspondente e simplifique com um exemplo próprio.',
        ].join('\n');
  }

  const conceptLines = terms.slice(0, 6).map((term) => {
    const matching =
      sentences.find((s) => s.toLowerCase().includes(term.toLowerCase())) ??
      (en ? 'Key concept discussed throughout the material.' : 'Conceito relevante abordado ao longo do material.');
    return `• **${term}:** ${matching}`;
  });

  const chain = terms.slice(0, 4).join(' ➔ ') || title;

  return [
    en ? `## Concept Map & Definitions — ${title}` : `## Mapa de Conceitos e Definições — ${title}`,
    '',
    en ? '### Conceptual Axis' : '### Eixo Conceitual',
    chain,
    '',
    en ? '### Contextual Definitions' : '### Definições no Contexto',
    conceptLines.join('\n'),
    '',
    en ? '### Integrative Synthesis' : '### Síntese Integradora',
    scoredSentences[scoredSentences.length - 1] ?? lead,
  ].join('\n');
}

function buildDemoQuestions(
  text: string,
  title: string,
  count: number,
  difficulty: Difficulty,
  lang: Language,
): QuizQuestion[] {
  const en = lang === 'en';
  const sentences = splitSentences(text);
  const terms = extractKeyTerms(text, 14);
  const fallbackPool = en
    ? ['Complementary context', 'External variable', 'Static structure', 'Isolated process']
    : ['Contexto complementar', 'Variável externa', 'Estrutura estática', 'Processo isolado'];
  const termPool = terms.length >= 4 ? terms : [...terms, ...fallbackPool];

  const questions: QuizQuestion[] = [];
  const baseSentences = sentences.length > 0 ? sentences : [text.trim().slice(0, 200)];

  for (const sentence of baseSentences) {
    if (questions.length >= count) break;
    const matchedTerm = termPool.find((t) => {
      const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`, 'i').test(sentence);
    });
    if (!matchedTerm) continue;

    const escaped = matchedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const masked = sentence.replace(new RegExp(`\\b${escaped}\\b`, 'i'), '________');
    const distractors = termPool
      .filter((t) => t.toLowerCase() !== matchedTerm.toLowerCase())
      .slice(0, 6)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    while (distractors.length < 3) {
      distractors.push(fallbackPool[distractors.length % fallbackPool.length]);
    }

    const { options, correctIndex } = shuffleWithIndex([matchedTerm, ...distractors], 0);
    questions.push({
      id: `q-${uid()}`,
      question: en
        ? difficulty === 'facil'
          ? `Fill in the blank according to "${title}":\n"${masked}"`
          : `Based on the concepts studied in "${title}", which term accurately completes the statement below?\n"${masked}"`
        : difficulty === 'facil'
          ? `Complete a lacuna de acordo com o material "${title}":\n"${masked}"`
          : `Considerando os conceitos estudados em "${title}", qual termo preenche corretamente a afirmação a seguir?\n"${masked}"`,
      options,
      correctIndex,
      explanation: en
        ? `In the source material: "${sentence}" — therefore, the exact term is "${matchedTerm}".`
        : `No texto original: "${sentence}" — portanto, o termo exato é "${matchedTerm}".`,
    });
  }

  for (let i = 0; i < baseSentences.length && questions.length < count; i += 1) {
    const truth = baseSentences[(i + 1) % baseSentences.length];
    const tA = termPool[i % termPool.length] ?? (en ? 'the central concept' : 'o conceito central');
    const tB = termPool[(i + 2) % termPool.length] ?? (en ? 'secondary elements' : 'os elementos secundários');
    const tC = termPool[(i + 3) % termPool.length] ?? (en ? 'the final outcome' : 'o resultado final');

    const falseStatements = en
      ? [
          `The material states that ${tA} acts independently, completely canceling out ${tB}.`,
          `According to the text, ${tB} was permanently replaced and has zero influence on ${tC}.`,
          `The passage claims that ${tA} occurs exclusively in the total absence of ${tC}, without exceptions.`,
        ]
      : [
          `O material estabelece que ${tA} atua de modo independente, anulando qualquer participação de ${tB}.`,
          `Segundo o texto, ${tB} foi completamente substituído e não exerce influência sobre ${tC}.`,
          `O conteúdo afirma que ${tA} ocorre exclusivamente na ausência total de ${tC}, sem exceções.`,
        ];

    const { options, correctIndex } = shuffleWithIndex([truth, ...falseStatements], 0);
    questions.push({
      id: `q-${uid()}`,
      question: en
        ? difficulty === 'dificil'
          ? `Critically analyze the statements about "${title}" and select the ONLY option fully supported by the text:`
          : `According to your study material "${title}", select the CORRECT statement:`
        : difficulty === 'dificil'
          ? `Analise criticamente as proposições sobre "${title}" e assinale a única alternativa integralmente sustentada pelo texto:`
          : `De acordo com o estudo de "${title}", assinale a afirmação CORRETA:`,
      options,
      correctIndex,
      explanation: en
        ? `This option accurately reflects the source text: "${truth}". The other options introduce false negations or absolute restrictions.`
        : `Esta alternativa reproduz fielmente a ideia apresentada no material: "${truth}". As demais introduzem restrições ou negações inexistentes no texto.`,
    });
  }

  let round = 0;
  while (questions.length < count) {
    const s1 = baseSentences[round % baseSentences.length];
    const s2 = baseSentences[(round + 1) % baseSentences.length];
    const s3 = baseSentences[(round + 2) % baseSentences.length];
    const term1 = termPool[round % termPool.length] ?? (en ? 'the topic' : 'o tema');
    const term2 = termPool[(round + 1) % termPool.length] ?? (en ? 'the process' : 'o processo');

    const wrongClaim = en
      ? `According to the material, ${term1} permanently blocks ${term2} and makes studying this process obsolete.`
      : `Segundo o material, ${term1} impede permanentemente ${term2} e torna o estudo desse processo obsoleto.`;
    const distinctTruths = [
      s1,
      s2 !== s1
        ? s2
        : en
          ? `Studying "${title}" highlights the role of ${term1} in understanding the overall topic.`
          : `O estudo de "${title}" destaca o papel de ${term1} na compreensão global do tema.`,
      s3 !== s1 && s3 !== s2
        ? s3
        : en
          ? `The content connects ${term2} to the core principles presented in the text.`
          : `O conteúdo relaciona ${term2} aos fundamentos centrais apresentados no texto.`,
    ];

    const { options, correctIndex } = shuffleWithIndex([wrongClaim, ...distinctTruths], 0);
    questions.push({
      id: `q-${uid()}`,
      question: en
        ? `Regarding "${title}", all statements below align with the studied material EXCEPT (select the INCORRECT one):`
        : `Sobre "${title}", todas as alternativas abaixo estão alinhadas ao material estudado, EXCETO (assinale a INCORRETA):`,
      options,
      correctIndex,
      explanation: en
        ? `This statement is incorrect because it contradicts the material, where "${term1}" and "${term2}" are complementary parts of the topic rather than mutually exclusive.`
        : `A alternativa assinalada é incorreta porque contradiz o texto. O material demonstra que "${term1}" e "${term2}" fazem parte relevante do assunto estudado, e não se anulam.`,
    });
    round += 1;
  }

  if (difficulty === 'dificil') {
    return questions.reverse().slice(0, count);
  }
  return questions.slice(0, count);
}

function buildDemoFlashcards(
  text: string,
  title: string,
  count: number,
  lang: Language,
): Array<{ front: string; back: string }> {
  const en = lang === 'en';
  const sentences = splitSentences(text);
  const terms = extractKeyTerms(text, 10);
  const cards: Array<{ front: string; back: string }> = [];

  for (const term of terms) {
    if (cards.length >= count) break;
    const match = sentences.find((s) => s.toLowerCase().includes(term.toLowerCase()));
    if (!match) continue;
    cards.push({
      front: en
        ? `In "${title}", what is the definition or role of ${term}?`
        : `Em "${title}", qual é o conceito ou papel de ${term}?`,
      back: match,
    });
  }

  let idx = 0;
  while (cards.length < count && sentences.length > 0) {
    const s = sentences[idx % sentences.length];
    cards.push({
      front: en
        ? `Explain key takeaway #${idx + 1} about "${title}" in your own words:`
        : `Explique com suas palavras o ponto-chave nº ${idx + 1} sobre "${title}":`,
      back: s,
    });
    idx += 1;
  }

  return cards.slice(0, count);
}

function buildDemoTutorReply(
  text: string,
  title: string,
  userMessage: string,
  lang: Language,
): string {
  const en = lang === 'en';
  const lowerQ = userMessage.toLowerCase();
  const sentences = splitSentences(text);
  const terms = extractKeyTerms(text, 8);
  const lead = sentences[0] ?? text.slice(0, 220);

  if (
    lowerQ.includes('analogia') ||
    lowerQ.includes('analogy') ||
    lowerQ.includes('simples') ||
    lowerQ.includes('simple') ||
    lowerQ.includes('exemplo') ||
    lowerQ.includes('example')
  ) {
    const t1 = terms[0] ?? (en ? 'the core concept' : 'o conceito principal');
    const t2 = terms[1] ?? (en ? 'the supporting elements' : 'os elementos de apoio');
    return en
      ? [
          `Great request! Here is an **everyday analogy** to help you lock in **${title}**:`,
          '',
          `Think of **${t1}** as the conductor of an orchestra and **${t2}** as the instruments responding right on cue.`,
          '',
          `• **Connection to your notes:** ${lead}`,
          '• **What to notice:** Observe how each stage in your material depends on the previous step to achieve the final result.',
          '',
          `**Quick challenge:** How would you explain the role of **${t1}** in one plain sentence without technical jargon?`,
        ].join('\n')
      : [
          `Ótima pedida! Vamos criar uma **analogia prática** para fixar **${title}**:`,
          '',
          `Pense em **${t1}** como o maestro de uma orquestra e em **${t2}** como os instrumentos que respondem no momento exato.`,
          '',
          `• **Conexão com o seu material:** ${lead}`,
          '• **Onde focar:** Repare como cada etapa descrita no texto depende da anterior para produzir o resultado esperado.',
          '',
          `**Desafio rápido:** como você explicaria o papel de **${t1}** em uma única frase sem usar jargões?`,
        ].join('\n');
  }

  if (
    lowerQ.includes('pegadinha') ||
    lowerQ.includes('prova') ||
    lowerQ.includes('pitfall') ||
    lowerQ.includes('exam') ||
    lowerQ.includes('trick')
  ) {
    const t1 = terms[0] ?? (en ? 'Concept A' : 'conceito A');
    const t2 = terms[1] ?? (en ? 'Concept B' : 'conceito B');
    const sLast = sentences[sentences.length - 1] ?? lead;
    return en
      ? [
          `Smart exam strategy! On tests covering **${title}**, watch out for these 3 classic pitfalls:`,
          '',
          `1. **Swapping the roles of ${t1} and ${t2}:** pay close attention to the exact action verbs linked to each term.`,
          '2. **Extreme absolutes:** be skeptical of options using words like *"exclusively"*, *"never"*, or *"independently"* when the text describes interdependence.',
          `3. **Cause vs. Effect:** keep this key passage in mind: *"${sLast}"*`,
          '',
          'Would you like me to quiz you with a trick question right now?',
        ].join('\n')
      : [
          `Excelente visão estratégica! Em provas sobre **${title}**, as bancas costumam cobrar 3 armadilhas clássicas:`,
          '',
          `1. **Inversão de papéis entre ${t1} e ${t2}:** leia atentamente os verbos de ação de cada termo no material.`,
          '2. **Generalizações absolutas:** desconfie de alternativas com palavras como *"exclusivamente"*, *"nunca"* ou *"independentemente"* quando o texto mostra interdependência.',
          `3. **Causa vs. Consequência:** lembre-se deste trecho crucial: *"${sLast}"*`,
          '',
          'Quer que eu formule uma questão estilo pegadinha agora mesmo para você testar?',
        ].join('\n');
  }

  if (
    lowerQ.includes('socrática') ||
    lowerQ.includes('socratic') ||
    lowerQ.includes('pergunta') ||
    lowerQ.includes('question') ||
    lowerQ.includes('teste')
  ) {
    const targetTerm =
      terms[Math.floor(Math.random() * Math.max(1, Math.min(4, terms.length)))] ?? title;
    const refSentence =
      sentences.find((s) => s.toLowerCase().includes(targetTerm.toLowerCase())) ?? lead;
    return en
      ? [
          "Let's practice with the **Socratic Method**!",
          '',
          `**Reflective question:** What would happen to the entire system described in **${title}** if **${targetTerm}** stopped working or were removed?`,
          '',
          `• *Guiding hint:* Recall from your notes: "${refSentence.slice(0, 95)}...".`,
          '',
          'Reply in your own words here in the chat and I will review your reasoning!',
        ].join('\n')
      : [
          'Vamos praticar com o **Método Socrático**!',
          '',
          `**Pergunta reflexiva:** O que aconteceria com todo o sistema descrito em **${title}** se **${targetTerm}** deixasse de atuar ou fosse removido?`,
          '',
          `• *Dica de orientação:* Relembre que no material temos a base relacionada a "${refSentence.slice(0, 95)}...".`,
          '',
          'Responda com suas palavras aqui no chat e eu avalio seu raciocínio!',
        ].join('\n');
  }

  if (
    lowerQ.includes('plano') ||
    lowerQ.includes('plan') ||
    lowerQ.includes('roteiro') ||
    lowerQ.includes('revis') ||
    lowerQ.includes('review')
  ) {
    return en
      ? [
          `Here is a **3-Step Active Study Plan** to master **${title}**:`,
          '',
          `1. **Structured Reading (10 min):** Review the core terms (${terms.slice(0, 5).join(', ') || title}).`,
          '2. **Active Recall (10 min):** Head to **Flashcards** and practice spaced repetition.',
          '3. **Pressure Test (5 min):** Generate a 5-question Hard Quiz and study every explanation.',
        ].join('\n')
      : [
          `Aqui está um **Plano de Estudo Ativo em 3 Etapas** para dominar **${title}**:`,
          '',
          `1. **Leitura Estruturada (10 min):** Revise os termos centrais (${terms.slice(0, 5).join(', ') || title}).`,
          '2. **Recuperação Ativa (10 min):** Vá até a aba **Flashcards** e revise os cartões usando repetição espaçada.',
          '3. **Validação sob Pressão (5 min):** Gere um Quiz de 5 questões no nível Difícil e analise as justificativas.',
        ].join('\n');
  }

  const queryWords = (userMessage.match(/[A-Za-zÀ-ÿ0-9]{4,}/g) ?? []).map((w) => w.toLowerCase());
  const relevant = sentences
    .map((s) => {
      const sl = s.toLowerCase();
      const score = queryWords.reduce((acc, w) => (sl.includes(w) ? acc + 2 : acc), 0);
      return { s, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => x.s);

  if (relevant.length > 0) {
    return en
      ? [
          `Looking through your material **"${title}"**, here are the passages directly related to your question:`,
          '',
          ...relevant.map((r) => `• "${r}"`),
          '',
          `**Tutor Synthesis:** Notice how **${terms.slice(0, 3).join(' and ')}** connect here. Would you like an example or a practice question on this?`,
        ].join('\n')
      : [
          `Analisando seu material **"${title}"**, encontrei pontos diretamente ligados à sua dúvida:`,
          '',
          ...relevant.map((r) => `• "${r}"`),
          '',
          `**Síntese do Tutor:** Esses trechos mostram como **${terms.slice(0, 3).join(' e ')}** se articulam no tema. Gostaria que eu aprofundasse algum desses termos com um exemplo?`,
        ].join('\n');
  }

  return en
    ? [
        `Based on **"${title}"**, the central idea starts from this foundation:`,
        '',
        `• ${lead}`,
        '',
        `Key concepts in this topic: **${terms.slice(0, 5).join(', ') || title}**.`,
        'You can ask me for an **analogy**, **exam pitfalls**, a **3-step review plan**, or ask about any specific term!',
      ].join('\n')
    : [
        `Com base em **"${title}"**, a ideia central parte do seguinte fundamento:`,
        '',
        `• ${lead}`,
        '',
        `Os conceitos mais importantes deste tópico são: **${terms.slice(0, 5).join(', ') || title}**.`,
        'Você pode me pedir uma **analogia**, **pegadinhas de prova**, um **plano de revisão** ou perguntar sobre qualquer termo específico do texto!',
      ].join('\n');
}

const DEFAULT_GEMINI_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
];

const workingModelCache = new Map<string, string>();

async function discoverAvailableFlashModel(apiKey: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };
    const candidates = (data.models ?? [])
      .filter((m) => {
        const name = (m.name ?? '').toLowerCase();
        const supportsGen = (m.supportedGenerationMethods ?? []).includes('generateContent');
        if (!supportsGen || !name.includes('gemini')) return false;
        if (
          name.includes('embedding') ||
          name.includes('tts') ||
          name.includes('image') ||
          name.includes('imagen') ||
          name.includes('live') ||
          name.includes('veo') ||
          name.includes('audio')
        ) {
          return false;
        }
        return true;
      })
      .map((m) => String(m.name).replace(/^models\//, ''));

    // Prefer flash-lite or flash models first for speed and free-tier availability
    const flashLite = candidates.find((c) => c.includes('flash-lite'));
    if (flashLite) return flashLite;
    const flash = candidates.find((c) => c.includes('flash'));
    if (flash) return flash;
    return candidates[0] ?? null;
  } catch {
    return null;
  }
}

function extractTextFromGeminiPayload(data: {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
}): string {
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const nonThought = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text!.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
  if (nonThought) return nonThought;

  // Fallback to last part with text
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    if (typeof parts[i]?.text === 'string' && parts[i].text!.trim()) {
      return parts[i].text!.trim();
    }
  }
  return '';
}

function extractJsonArrayString(raw: string): string {
  const stripped = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
  const start = stripped.indexOf('[');
  const end = stripped.lastIndexOf(']');
  if (start !== -1 && end !== -1 && end > start) {
    return stripped.slice(start, end + 1);
  }
  return stripped;
}

async function callGeminiInternal(
  apiKey: string,
  prompt: string,
  lang: Language,
  jsonMode = false,
): Promise<{ output: string; model: string }> {
  const envCfg = getEnvConfig();
  const effectiveKey = apiKey.trim().replace(/^['"]+|['"]+$/g, '') || envCfg.geminiApiKey;
  if (!effectiveKey) {
    throw new Error(
      lang === 'en'
        ? 'Gemini API key is missing. Add GEMINI_API_KEY in backend/.env or paste your key in Settings.'
        : 'Chave da API Gemini não configurada. Adicione GEMINI_API_KEY no arquivo backend/.env ou informe sua chave em Configurações.',
    );
  }

  const keyFingerprint = effectiveKey.slice(0, 12);
  const cachedModel = workingModelCache.get(keyFingerprint);

  const modelsToTry = Array.from(
    new Set(
      [envCfg.geminiModel, cachedModel, ...DEFAULT_GEMINI_MODELS].filter(
        (m): m is string => Boolean(m && m.trim()),
      ),
    ),
  );

  let lastErrorStatus = 0;
  let lastErrorBody = '';

  const trySingleModel = async (
    modelName: string,
  ): Promise<{ ok: true; text: string } | { ok: false; status: number; body: string; fatalKeyError: boolean }> => {
    const cleanModel = modelName.replace(/^models\//, '');
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(effectiveKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: jsonMode
          ? { temperature: 0.4, responseMimeType: 'application/json' }
          : { temperature: 0.5 },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      const lower = errBody.toLowerCase();
      const fatalKeyError =
        lower.includes('api_key_invalid') ||
        lower.includes('api key not valid') ||
        lower.includes('api_key_expired') ||
        response.status === 401;
      return { ok: false, status: response.status, body: errBody, fatalKeyError };
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const text = extractTextFromGeminiPayload(data);
    if (!text) {
      return { ok: false, status: 502, body: 'Empty candidate response', fatalKeyError: false };
    }
    return { ok: true, text };
  };

  for (const candidateModel of modelsToTry) {
    const attempt = await trySingleModel(candidateModel);
    if (attempt.ok) {
      workingModelCache.set(keyFingerprint, candidateModel);
      return { output: attempt.text, model: candidateModel };
    }

    lastErrorStatus = attempt.status;
    lastErrorBody = attempt.body;

    if (attempt.fatalKeyError) {
      throw new Error(
        lang === 'en'
          ? 'Invalid Gemini API Key. Verify your key from Google AI Studio (aistudio.google.com).'
          : 'Chave da API Gemini inválida. Verifique sua chave gerada no Google AI Studio (aistudio.google.com).',
      );
    }
  }

  // Dynamic fallback: query /v1beta/models for this exact key and use the first active Flash/Gemini model
  const discovered = await discoverAvailableFlashModel(effectiveKey);
  if (discovered && !modelsToTry.includes(discovered)) {
    const attempt = await trySingleModel(discovered);
    if (attempt.ok) {
      workingModelCache.set(keyFingerprint, discovered);
      return { output: attempt.text, model: discovered };
    }
    lastErrorStatus = attempt.status;
    lastErrorBody = attempt.body;
  }

  let parsedDetail = lastErrorBody.slice(0, 180);
  try {
    const errJson = JSON.parse(lastErrorBody) as { error?: { message?: string } };
    if (errJson?.error?.message) parsedDetail = errJson.error.message;
  } catch {
    // ignore
  }

  throw new Error(
    lang === 'en'
      ? `Gemini API error (${lastErrorStatus}): ${parsedDetail}`
      : `Falha na API Gemini (${lastErrorStatus}): ${parsedDetail}`,
  );
}

async function callGemini(
  apiKey: string,
  prompt: string,
  lang: Language,
  jsonMode = false,
): Promise<string> {
  const res = await callGeminiInternal(apiKey, prompt, lang, jsonMode);
  return res.output;
}

export async function testGeminiConnection(params: {
  apiKey?: string;
  lang?: Language;
}): Promise<{ ok: true; model: string }> {
  const lang = params.lang ?? 'pt-BR';
  const res = await callGeminiInternal(
    params.apiKey ?? '',
    'Reply with the single word: OK',
    lang,
    false,
  );
  return { ok: true, model: res.model };
}

export async function generateSummary(params: {
  text: string;
  title: string;
  style: SummaryStyle;
  mode: AiMode;
  apiKey: string;
  lang?: Language;
}): Promise<string> {
  const { text, title, style, mode, apiKey, lang = 'pt-BR' } = params;
  const en = lang === 'en';
  if (!text.trim()) {
    throw new Error(
      en ? 'Please provide text content to summarize.' : 'Forneça um conteúdo textual para gerar o resumo.',
    );
  }

  if (mode === 'demo') {
    await delay(1050);
    return buildDemoSummary(text, title || (en ? 'Study Material' : 'Material de Estudo'), style, lang);
  }

  const langName = en ? 'English' : 'Português do Brasil';
  const styleInstructions: Record<SummaryStyle, string> = {
    bullets: 'Create a structured Key Bullet Points summary using "•" and Markdown headings (## and ###).',
    feynman: 'Create a Simplified Feynman-Style Explanation with plain language, an intuitive analogy, numbered steps, and a self-check question.',
    concepts: 'Create a structured Concept Map & Definitions highlighting bold key terms, contextual definitions, and relationships.',
  };

  const prompt = `You are the StudyAI educational assistant. Respond strictly in ${langName}.\n${styleInstructions[style]}\n\nTitle: ${title}\n\nSource Content:\n${text}`;
  return callGemini(apiKey, prompt, lang, false);
}

export async function generateQuestions(params: {
  text: string;
  title: string;
  count: number;
  difficulty: Difficulty;
  mode: AiMode;
  apiKey: string;
  lang?: Language;
}): Promise<QuizQuestion[]> {
  const { text, title, count, difficulty, mode, apiKey, lang = 'pt-BR' } = params;
  const en = lang === 'en';
  if (!text.trim()) {
    throw new Error(
      en
        ? 'Select a material with valid content to generate questions.'
        : 'Selecione um material com conteúdo válido para gerar exercícios.',
    );
  }

  if (mode === 'demo') {
    await delay(1150);
    return buildDemoQuestions(
      text,
      title || (en ? 'Study Material' : 'Material de Estudo'),
      count,
      difficulty,
      lang,
    );
  }

  const langName = en ? 'English' : 'Português (Brasil)';
  const diffLabel: Record<Difficulty, string> = {
    facil: 'Easy (direct concepts and definitions)',
    medio: 'Medium (comprehension and application)',
    dificil: 'Hard (critical analysis and inference)',
  };

  const prompt = `Generate exactly ${count} multiple-choice questions in ${langName} at ${diffLabel[difficulty]} difficulty based exclusively on the text below.
Return ONLY a valid JSON array in this exact shape:
[
  {
    "question": "clear question stem",
    "options": ["option A", "option B", "option C", "option D"],
    "correctIndex": 0,
    "explanation": "clear justification explaining why the answer is correct according to the text"
  }
]

Title: ${title}
Text:
${text}`;

  const raw = await callGemini(apiKey, prompt, lang, true);
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(
      en ? 'Could not parse questions returned by the API.' : 'Não foi possível interpretar as questões geradas pela API.',
    );
  }

  return parsed.slice(0, count).map((item) => ({
    id: `q-${uid()}`,
    question: String(item.question),
    options: Array.isArray(item.options) ? item.options.slice(0, 4).map(String) : ['A', 'B', 'C', 'D'],
    correctIndex:
      typeof item.correctIndex === 'number' && item.correctIndex >= 0 && item.correctIndex < 4
        ? item.correctIndex
        : 0,
    explanation: String(
      item.explanation ||
        (en ? 'Answer supported by the study material.' : 'Resposta fundamentada no material de estudo.'),
    ),
  }));
}

export async function generateFlashcards(params: {
  text: string;
  title: string;
  count: number;
  mode: AiMode;
  apiKey: string;
  lang?: Language;
}): Promise<Array<{ front: string; back: string }>> {
  const { text, title, count, mode, apiKey, lang = 'pt-BR' } = params;
  const en = lang === 'en';
  if (!text.trim()) {
    throw new Error(
      en ? 'Select a valid material to generate flashcards.' : 'Selecione um material válido para gerar flashcards.',
    );
  }

  if (mode === 'demo') {
    await delay(950);
    return buildDemoFlashcards(
      text,
      title || (en ? 'Study Material' : 'Material de Estudo'),
      count,
      lang,
    );
  }

  const langName = en ? 'English' : 'Português (Brasil)';
  const prompt = `Create exactly ${count} active-recall flashcards (front: concise question, back: direct answer) in ${langName} based on the text below.
Return ONLY a valid JSON array:
[
  { "front": "question or concept", "back": "clear concise answer" }
]

Title: ${title}
Text:
${text}`;

  const raw = await callGemini(apiKey, prompt, lang, true);
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Array<{ front: string; back: string }>;
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(
      en ? 'Could not generate flashcards from the API.' : 'Não foi possível gerar os flashcards pela API.',
    );
  }
  return parsed.slice(0, count).map((c) => ({
    front: String(c.front),
    back: String(c.back),
  }));
}

export async function askTutor(params: {
  text: string;
  title: string;
  userMessage: string;
  history: ChatMessage[];
  mode: AiMode;
  apiKey: string;
  lang?: Language;
}): Promise<string> {
  const { text, title, userMessage, history, mode, apiKey, lang = 'pt-BR' } = params;
  const en = lang === 'en';
  if (!userMessage.trim()) {
    throw new Error(en ? 'Type a message for the AI Tutor.' : 'Digite uma mensagem para o Tutor IA.');
  }

  if (mode === 'demo') {
    await delay(800);
    return buildDemoTutorReply(
      text,
      title || (en ? 'Study Library' : 'Biblioteca de Estudos'),
      userMessage,
      lang,
    );
  }

  const langName = en ? 'English' : 'Português do Brasil';
  const recentTurns = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Student' : 'StudyAI Tutor'}: ${m.content}`)
    .join('\n');

  const prompt = `You are the Socratic AI Tutor of StudyAI. Respond strictly in ${langName} in a clear, encouraging, pedagogical tone, grounded in the material below.

Material Title: ${title}
Material Content:
${text}

Recent Conversation:
${recentTurns}

Student's New Question: ${userMessage}`;

  return callGemini(apiKey, prompt, lang, false);
}
