// Turns the raw list of attempts into the numbers shown on screen.
import { SECTIONS, TOPICS } from '../data/exam'
import type { AppState, Attempt, DrillLevel, Question, QuestionOrigin, QuizBank, RepeatSource, StepDown } from '../types'
import { addDays, dayString } from './dates'

/** A topic needs a step-down when it is under this percent... */
export const STEPDOWN_LINE = 70
/** ...after at least this many answers. */
export const STEPDOWN_MIN_ANSWERS = 5
/** Easier questions needed to pass a step-down set of 3. */
export const STEPDOWN_PASS = 2

export interface Accuracy {
  answered: number
  correct: number
  /** Whole-number percent, or null when nothing has been answered. */
  percent: number | null
}

function accuracyOf(attempts: Attempt[]): Accuracy {
  const answered = attempts.length
  const correct = attempts.filter((a) => a.correct).length
  return { answered, correct, percent: answered ? Math.round((correct / answered) * 100) : null }
}

/** Step-down, product drill and repetition answers are practice. They do not count toward accuracy. */
export const isPractice = (attempt: Attempt) =>
  attempt.mode === 'stepdown' || attempt.mode === 'drill' || attempt.mode === 'repeat'

/** Only exam-level answers count toward accuracy. */
export function examLevelAttempts(state: AppState): Attempt[] {
  return state.attempts.filter((a) => !isPractice(a))
}

/** A topic you marked "Need to study this" stays flagged until it reaches 80% over at least 5 answers. */
export function isFlagged(state: AppState, topic: Accuracy & { id: string }): boolean {
  if (!state.studyFlags?.[topic.id]) return false
  return !(topic.answered >= STEPDOWN_MIN_ANSWERS && topic.percent !== null && topic.percent >= 80)
}

export function buildStats(state: AppState, questions: Question[]) {
  const byId = new Map(questions.map((q) => [q.id, q]))
  const attempts = examLevelAttempts(state).filter((a) => byId.has(a.questionId))

  const sections = SECTIONS.map((section) => ({
    ...section,
    ...accuracyOf(attempts.filter((a) => byId.get(a.questionId)!.sectionId === section.id)),
  }))

  const topics = TOPICS.map((topic) => ({
    ...topic,
    ...accuracyOf(attempts.filter((a) => byId.get(a.questionId)!.topicId === topic.id)),
  }))

  // Readiness: section accuracy weighted by each section's share of the exam.
  // Sections with no answers yet are left out until they have some.
  const started = sections.filter((s) => s.percent !== null)
  const weightTotal = started.reduce((sum, s) => sum + s.weight, 0)
  const readiness = weightTotal
    ? Math.round(started.reduce((sum, s) => sum + s.weight * s.percent!, 0) / weightTotal)
    : null

  const today = dayString()
  const reviewItems = Object.entries(state.reviews).filter(([id]) => byId.has(id) && !state.retired[id])
  const dueToday = reviewItems.filter(([, r]) => r.due <= today).map(([id]) => id)
  const dueIn3 = reviewItems.filter(([, r]) => r.due <= addDays(today, 3)).length
  const dueIn7 = reviewItems.filter(([, r]) => r.due <= addDays(today, 7)).length
  const nextDue = reviewItems
    .map(([, r]) => r.due)
    .filter((due) => due > today)
    .sort()[0]

  const missReasons = {
    'Did not know': attempts.filter((a) => a.missReason === 'Did not know').length,
    Guess: attempts.filter((a) => a.missReason === 'Guess').length,
    'Need to study this': attempts.filter((a) => a.missReason === 'Need to study this').length,
    Careless: attempts.filter((a) => a.missReason === 'Careless').length,
  }

  // Topics that need a step-down: under the line, or ones you marked "Need to study this".
  // Lowest accuracy first. A flagged topic with no answers yet counts as lowest.
  const focus = topics
    .filter((t) => needsStepDown(t) || isFlagged(state, t))
    .sort((a, b) => (a.percent ?? -1) - (b.percent ?? -1))
    .map((t) => ({ ...t, flagged: isFlagged(state, t), stepdown: state.stepdowns[t.id] ?? null }))

  return {
    answered: attempts.length,
    topicsTouched: topics.filter((t) => t.answered > 0).length,
    sections,
    sectionsStarted: started.length,
    sectionsOnTrack: sections.filter((s) => s.percent !== null && s.percent >= 80).length,
    topics,
    readiness,
    dueToday,
    dueIn3,
    dueIn7,
    nextDue: nextDue ?? null,
    nextDueCount: nextDue ? reviewItems.filter(([, r]) => r.due === nextDue).length : 0,
    missReasons,
    focus,
  }
}

export type Stats = ReturnType<typeof buildStats>

export function needsStepDown(topic: Accuracy): boolean {
  return (
    topic.percent !== null && topic.answered >= STEPDOWN_MIN_ANSWERS && topic.percent < STEPDOWN_LINE
  )
}

/** The short status line shown for a topic in "Focus now". */
export function stepDownStatus(stepdown: StepDown | null): { label: string; detail: string; cta: string } {
  if (!stepdown) {
    return {
      label: 'Not started',
      detail: 'Begins with a plain-language explanation',
      cta: 'Start step-down',
    }
  }
  if (stepdown.step === 3 && stepdown.passed >= STEPDOWN_PASS) {
    return {
      label: 'Stepping back up',
      detail: 'Easier set passed. Next: exam-level questions',
      cta: 'Step back up',
    }
  }
  if (stepdown.step === 3) {
    return { label: 'In progress', detail: 'Another easier set is next', cta: 'Continue' }
  }
  return {
    label: 'In progress',
    detail: `${stepdown.passed} of ${stepdown.questionIds.length} easier questions passed`,
    cta: 'Continue',
  }
}

/** Accuracy and last attempt for one question, for the Question bank. */
export function questionHistory(state: AppState, questionId: string) {
  const attempts = state.attempts.filter((a) => a.questionId === questionId)
  const last = attempts.length ? attempts[attempts.length - 1].at : null
  return { ...accuracyOf(attempts), last }
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** Active exam-level questions: the pool for quizzes and practice exams. */
export function examPool(questions: Question[], state: AppState): Question[] {
  return questions.filter((q) => q.type === 'exam' && !state.retired[q.id])
}

/**
 * Picks questions for a quiz at random, leaning toward where you are weakest.
 * Every question has a chance, but the chance grows when its topic has low accuracy,
 * when the topic is under the step-down line or stepping back up, when you have never
 * seen the question, and when you got it wrong last time.
 * `bank` limits the draw to your own questions or to AI-generated ones.
 */
export function pickQuizQuestions(
  questions: Question[],
  state: AppState,
  count: number,
  bank: QuizBank = 'both',
): Question[] {
  const stats = buildStats(state, questions)
  const topics = new Map(stats.topics.map((t) => [t.id, t]))
  const lastCorrect = new Map<string, boolean>()
  for (const attempt of examLevelAttempts(state)) lastCorrect.set(attempt.questionId, attempt.correct)
  const steppingUp = new Set(
    Object.values(state.stepdowns)
      .filter((s) => s.step === 3 && s.passed >= STEPDOWN_PASS)
      .map((s) => s.topicId),
  )
  const weight = (q: Question) => {
    const topic = topics.get(q.topicId)
    // From 1 for a topic you always get right up to 4 for one you always miss. Untested topics sit in between.
    let w = topic && topic.percent !== null ? 1 + 3 * (1 - topic.percent / 100) : 2
    if (topic && (needsStepDown(topic) || isFlagged(state, topic))) w *= 1.5
    if (steppingUp.has(q.topicId)) w *= 1.5
    const last = lastCorrect.get(q.id)
    if (last === undefined) w *= 2
    else if (!last) w *= 1.5
    return w
  }
  // Weighted draw without repeats: each question gets a random key that favors higher weights.
  const drawn = examPool(questions, state)
    .filter((q) => bank === 'both' || questionOrigin(q) === bank)
    .map((q) => ({ q, key: Math.pow(Math.random(), 1 / weight(q)) }))
    .sort((x, y) => y.key - x.key)
    .slice(0, count)
    .map((entry) => entry.q)
  return shuffle(drawn)
}

/** How many supporting questions Claude writes for a weak topic at a time. */
export const SUPPORT_SET = 5

/**
 * Topics that should get new supporting questions now, weakest first: those under the
 * step-down line that have fewer than 2 supporting questions you have not tried yet.
 * Waiting until the last batch is used keeps the bank from filling with unseen questions.
 */
export function topicsNeedingSupport(questions: Question[], state: AppState): string[] {
  const seen = new Set(state.attempts.map((a) => a.questionId))
  return buildStats(state, questions).focus
    .filter(
      (topic) =>
        questions.filter((q) => q.support && q.topicId === topic.id && !state.retired[q.id] && !seen.has(q.id))
          .length < 2,
    )
    .map((topic) => topic.id)
}

/**
 * Picks questions for a practice exam, matching the section weights as closely as the bank allows.
 * Uses the largest-remainder method so the counts add up exactly.
 */
export function pickExamQuestions(
  questions: Question[],
  state: AppState,
  count: number,
  bank: QuizBank = 'both',
): Question[] {
  const pool = examPool(questions, state).filter((q) => bank === 'both' || questionOrigin(q) === bank)
  const total = Math.min(count, pool.length)
  const weightTotal = SECTIONS.reduce((sum, s) => sum + s.weight, 0)
  const shares = SECTIONS.map((section) => {
    const exact = (total * section.weight) / weightTotal
    return { section, whole: Math.floor(exact), remainder: exact - Math.floor(exact) }
  })
  let left = total - shares.reduce((sum, s) => sum + s.whole, 0)
  for (const share of [...shares].sort((a, b) => b.remainder - a.remainder)) {
    if (left <= 0) break
    share.whole += 1
    left -= 1
  }
  const picked: Question[] = []
  for (const share of shares) {
    picked.push(...shuffle(pool.filter((q) => q.sectionId === share.section.id)).slice(0, share.whole))
  }
  // If a section did not have enough questions, fill the gap from the others.
  if (picked.length < total) {
    const used = new Set(picked.map((q) => q.id))
    picked.push(...shuffle(pool.filter((q) => !used.has(q.id))).slice(0, total - picked.length))
  }
  return shuffle(picked)
}

export function isCorrect(question: Question, selected: number[]): boolean {
  return (
    selected.length === question.correct.length && selected.every((i) => question.correct.includes(i))
  )
}

/**
 * Says which bank a question belongs to: "mine" for questions you supplied through Import,
 * "ai" for ones Claude wrote (step-down, weak-topic, wrong-answer and product drill questions).
 * Questions saved before this label existed are sorted by their ID: imports start at Q-1001.
 */
export function questionOrigin(q: Question): QuestionOrigin {
  if (q.origin) return q.origin
  if (q.type === 'exam' && Number(q.id.slice(2)) > 1000) return 'mine'
  return 'ai'
}

/** Turns a number of seconds into a clock like 4:07 or 1:02:30. */
export function clockText(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

// ---------- Product drill ----------

/** Questions in one product drill set. */
export const DRILL_SET = 10
/** In automatic mode you move up a level after this many answers at a level... */
export const DRILL_LEVEL_UP_ANSWERS = 10
/** ...when at least this percent of the most recent ones were right. */
export const DRILL_LEVEL_UP_PERCENT = 80

export const DRILL_LEVEL_NAMES: Record<DrillLevel, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' }

/** Everything the Product drill screen needs to know about your drill history for one exam. */
export function drillStats(state: AppState, questions: Question[], examId: string) {
  const drillQuestions = questions.filter((q) => q.type === 'drill' && q.drill?.examId === examId)
  const byId = new Map(drillQuestions.map((q) => [q.id, q]))
  const attempts = state.attempts.filter((a) => a.mode === 'drill' && byId.has(a.questionId))

  const levels = ([1, 2, 3] as DrillLevel[]).map((level) => {
    const mine = attempts.filter((a) => byId.get(a.questionId)!.drill!.level === level)
    const recent = mine.slice(-DRILL_LEVEL_UP_ANSWERS)
    const recentPercent = recent.length ? Math.round((recent.filter((a) => a.correct).length / recent.length) * 100) : null
    return {
      level,
      ...accuracyOf(mine),
      recentPercent,
      passed: recent.length >= DRILL_LEVEL_UP_ANSWERS && recentPercent! >= DRILL_LEVEL_UP_PERCENT,
    }
  })
  // The automatic level is the first one you have not passed yet.
  const autoLevel: DrillLevel = !levels[0].passed ? 1 : !levels[1].passed ? 2 : 3

  // Per product: how often you met it as the right answer and how often you got it.
  const products = new Map<string, { answered: number; correct: number; lastCorrect: boolean }>()
  for (const attempt of attempts) {
    const name = byId.get(attempt.questionId)!.drill!.product
    const entry = products.get(name) ?? { answered: 0, correct: 0, lastCorrect: true }
    entry.answered++
    if (attempt.correct) entry.correct++
    entry.lastCorrect = attempt.correct
    products.set(name, entry)
  }
  const productList = [...products.entries()].map(([name, p]) => ({ name, ...p }))

  return {
    questions: drillQuestions,
    ...accuracyOf(attempts),
    levels,
    autoLevel,
    products: productList,
    /** Products you got wrong the last time you met them, most misses first. */
    missedProducts: productList
      .filter((p) => !p.lastCorrect)
      .sort((a, b) => b.answered - b.correct - (a.answered - a.correct))
      .map((p) => p.name),
  }
}

/** A new set holds at most this many repeats of questions you missed last time... */
const DRILL_MISSED_PER_SET = 3
/** ...and about this many you have never seen. The rest come back from ones you got right before. */
const DRILL_NEW_PER_SET = 5

/** Active drill questions at one level: the drill's own bank. */
function drillPool(questions: Question[], state: AppState, examId: string, level: DrillLevel): Question[] {
  return questions.filter(
    (q) => q.type === 'drill' && q.drill?.examId === examId && q.drill.level === level && !state.retired[q.id],
  )
}

/** How many questions at this level you have not been asked yet. When it runs low, Claude writes more. */
export function drillUnseen(questions: Question[], state: AppState, examId: string, level: DrillLevel): number {
  const seen = new Set(state.attempts.filter((a) => a.mode === 'drill').map((a) => a.questionId))
  return drillPool(questions, state, examId, level).filter((q) => !seen.has(q.id)).length
}

/**
 * Picks a product drill set from the drill's own bank at one level. Each set is a mix: a few
 * questions you missed last time, some you have never seen, and some you got right before
 * (the ones you have not met for the longest come back first). Where the bank allows, no two
 * questions in a set have the same right answer.
 */
export function pickDrillQuestions(questions: Question[], state: AppState, examId: string, level: DrillLevel): Question[] {
  const last = new Map<string, { correct: boolean; at: number }>()
  state.attempts.forEach((a, i) => {
    if (a.mode === 'drill') last.set(a.questionId, { correct: a.correct, at: i })
  })
  const pool = drillPool(questions, state, examId, level)
  const missed = shuffle(pool.filter((q) => last.get(q.id)?.correct === false))
  const unseen = shuffle(pool.filter((q) => !last.has(q.id)))
  const known = shuffle(pool.filter((q) => last.get(q.id)?.correct === true)).sort(
    (a, b) => last.get(a.id)!.at - last.get(b.id)!.at,
  )
  // Preferred order: the planned mix first, then whatever is left to fill the set.
  const order = [
    ...missed.slice(0, DRILL_MISSED_PER_SET),
    ...unseen.slice(0, DRILL_NEW_PER_SET),
    ...known,
    ...unseen.slice(DRILL_NEW_PER_SET),
    ...missed.slice(DRILL_MISSED_PER_SET),
  ]
  const picked: Question[] = []
  const answers = new Set<string>()
  const held: Question[] = []
  for (const q of order) {
    if (picked.length >= DRILL_SET) break
    const answer = (q.drill?.product ?? q.id).toLowerCase()
    if (answers.has(answer)) held.push(q)
    else {
      answers.add(answer)
      picked.push(q)
    }
  }
  // Only when the bank is too small to avoid it does a right answer repeat within a set.
  picked.push(...held.slice(0, DRILL_SET - picked.length))
  return shuffle(picked)
}

/** A random order for a question's answer choices, so a repeated question does not keep its answer in the same spot. */
export function shuffledOrder(count: number): number[] {
  return shuffle(Array.from({ length: count }, (_, i) => i))
}

// ---------- Repetition drill ----------

export const REPEAT_SOURCES: { id: RepeatSource; label: string }[] = [
  { id: 'missed', label: 'Questions I missed' },
  { id: 'stepdown', label: 'Step-down questions' },
  { id: 'mine', label: 'My questions' },
  { id: 'ai', label: 'AI-generated' },
  { id: 'all', label: 'Everything' },
]

/** The cards a repetition stack can draw from. Product drill questions have their own screen. */
export function repeatPool(questions: Question[], state: AppState, source: RepeatSource): Question[] {
  const lastCorrect = new Map<string, boolean>()
  for (const attempt of state.attempts) lastCorrect.set(attempt.questionId, attempt.correct)
  const cards = questions.filter((q) => q.type !== 'drill' && !state.retired[q.id])
  if (source === 'missed') return cards.filter((q) => lastCorrect.get(q.id) === false || !!state.reviews[q.id])
  if (source === 'stepdown') return cards.filter((q) => q.type === 'stepdown')
  if (source === 'all') return cards
  return cards.filter((q) => q.type === 'exam' && questionOrigin(q) === source)
}

/** Picks a repetition stack: cards you got wrong last time first, then ones you have never seen, then the rest. */
export function pickRepeatStack(questions: Question[], state: AppState, source: RepeatSource, count: number): Question[] {
  const lastCorrect = new Map<string, boolean>()
  for (const attempt of state.attempts) lastCorrect.set(attempt.questionId, attempt.correct)
  const pool = repeatPool(questions, state, source)
  const order = [
    ...shuffle(pool.filter((q) => lastCorrect.get(q.id) === false)),
    ...shuffle(pool.filter((q) => !lastCorrect.has(q.id))),
    ...shuffle(pool.filter((q) => lastCorrect.get(q.id) === true)),
  ]
  return shuffle(order.slice(0, count))
}
