// The app's memory: the questions, your study history, and the actions that change it.
// Every change is saved to the backend right away, so it survives a page reload.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { EXAM, examOf, SECTIONS, TOPICS } from './data/exam'
import { QUESTIONS as SAMPLE_QUESTIONS } from './data/questions'
import { TOPIC_EXPLANATIONS } from './data/stepdown'
import { api } from './lib/api'
import { addDays, dayString } from './lib/dates'
import { buildStats, DRILL_SET, drillStats, isPractice, SUPPORT_SET, type Stats } from './lib/stats'
import { PLAN_STEPS, type PlanRun } from './lib/plan'
import type { ScreenId } from './screens'
import {
  EMPTY_STATE,
  type AppState,
  type Attempt,
  type Confidence,
  type DrillLevel,
  type MissReason,
  type Mode,
  type Question,
  type ReviewItem,
} from './types'

/** A practice exam that is in progress. Kept in memory so switching screens does not lose it. */
export interface ExamSession {
  questionIds: string[]
  answers: Record<number, number[]>
  flags: Record<number, boolean>
  current: number
  startedAt: number
  endsAt: number
}

interface Store {
  loading: boolean
  loadError: string | null
  saveError: string | null
  hasApiKey: boolean
  questions: Question[]
  question: (id: string) => Question | undefined
  state: AppState
  stats: Stats
  screen: ScreenId
  go: (screen: ScreenId) => void
  /** The topic the Step-down screen is showing. */
  stepDownTopic: string | null
  openStepDown: (topicId: string) => void
  recordAttempt: (input: {
    question: Question
    selected: number[]
    confidence: Confidence | null
    correct: boolean
    mode: Mode
  }) => string
  setMissReason: (attemptId: string, reason: MissReason) => void
  update: (change: (state: AppState) => AppState) => void
  addQuestions: (questions: Question[]) => void
  startStepDown: (topicId: string, fresh?: boolean) => Promise<void>
  /** Asks Claude for new exam-level questions on a weak topic. Returns the ones added. */
  writeSupport: (topicId: string) => Promise<Question[]>
  /** Asks Claude to turn the wrong answers of these questions into new questions. Returns the ones added. */
  deriveQuestions: (questionIds: string[]) => Promise<Question[]>
  /** Asks Claude for a new set of product drill questions at one level. Returns the ones added. */
  writeDrill: (level: DrillLevel) => Promise<Question[]>
  exam: ExamSession | null
  setExam: (exam: ExamSession | null) => void
  /** Changes each time a new quiz should start. A quiz in progress is kept when you switch screens. */
  quizRun: number
  quizInProgress: React.RefObject<boolean>
  /** Today's plan, when one is under way. */
  plan: PlanRun | null
  startPlan: () => void
  /** Moves the plan to its next step and opens that screen. After the last step the plan is finished. */
  nextPlanStep: () => void
  endPlan: () => void
}

const StoreContext = createContext<Store | null>(null)

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}

const NEXT_INTERVAL: Record<number, 1 | 3 | 7> = { 1: 3, 3: 7, 7: 7 }

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [hasApiKey, setHasApiKey] = useState(false)
  const [privateQuestions, setPrivateQuestions] = useState<Question[]>([])
  const [state, setState] = useState<AppState>(EMPTY_STATE)
  const [screen, setScreen] = useState<ScreenId>('dashboard')
  const [stepDownTopic, setStepDownTopic] = useState<string | null>(null)
  const [exam, setExam] = useState<ExamSession | null>(null)
  const stateRef = useRef(state)
  const [quizRun, setQuizRun] = useState(0)
  const quizInProgress = useRef(false)

  useEffect(() => {
    api
      .loadData()
      .then((data) => {
        // Only the active exam's questions are loaded into the app, so every screen is about that exam alone.
        setPrivateQuestions(data.questions.filter((q) => examOf(q) === EXAM.id))
        stateRef.current = { ...EMPTY_STATE, ...data.state }
        setState(stateRef.current)
        setHasApiKey(data.hasApiKey)
      })
      .catch((error: Error) => setLoadError(error.message))
      .finally(() => setLoading(false))
  }, [])

  const update = useCallback((change: (state: AppState) => AppState) => {
    const next = change(stateRef.current)
    stateRef.current = next
    setState(next)
    api
      .saveState(next)
      .then(() => setSaveError(null))
      .catch((error: Error) => setSaveError(error.message))
  }, [])

  const questions = useMemo(() => [...SAMPLE_QUESTIONS, ...privateQuestions], [privateQuestions])
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions])
  const stats = useMemo(() => buildStats(state, questions), [state, questions])

  const recordAttempt: Store['recordAttempt'] = useCallback(
    ({ question, selected, confidence, correct, mode }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const attempt: Attempt = {
        id,
        questionId: question.id,
        selected,
        confidence,
        correct,
        missReason: null,
        at: new Date().toISOString(),
        mode,
      }
      update((current) => {
        const reviews = { ...current.reviews }
        const today = dayString()
        if (mode !== 'stepdown') {
          if (!correct) {
            // Any miss sends the question back to review tomorrow.
            reviews[question.id] = { interval: 1, due: addDays(today, 1), lastMissed: today }
          } else if (mode === 'review' && reviews[question.id]) {
            // A correct review moves it up one step: 1 day, then 3, then 7.
            const item: ReviewItem = reviews[question.id]
            const interval = NEXT_INTERVAL[item.interval]
            reviews[question.id] = { ...item, interval, due: addDays(today, interval) }
          }
        }
        return { ...current, attempts: [...current.attempts, attempt], reviews }
      })
      return id
    },
    [update],
  )

  const setMissReason = useCallback(
    (attemptId: string, reason: MissReason) =>
      update((current) => {
        const attempts = current.attempts.map((a) => (a.id === attemptId ? { ...a, missReason: reason } : a))
        // "Need to study this" marks the question's topic as a focus topic right away, without waiting for a trend.
        const attempt = current.attempts.find((a) => a.id === attemptId)
        const topicId = attempt && byId.get(attempt.questionId)?.topicId
        if (!topicId) return { ...current, attempts }
        const studyFlags = { ...current.studyFlags }
        if (reason === 'Need to study this') studyFlags[topicId] = dayString()
        else if (attempt.missReason === 'Need to study this') {
          // You changed your mind on this answer. Keep the flag only if another answer still carries it.
          const others = attempts.some(
            (a) => a.id !== attemptId && a.missReason === 'Need to study this' && byId.get(a.questionId)?.topicId === topicId,
          )
          if (!others) delete studyFlags[topicId]
        }
        return { ...current, attempts, studyFlags }
      }),
    [update, byId],
  )

  const addQuestions = useCallback(
    (added: Question[]) => setPrivateQuestions((current) => [...current, ...added]),
    [],
  )

  /**
   * Opens a step-down for a topic. The first time, a ready-made set is used if the bank has one.
   * Otherwise Claude writes one from the questions you missed on that topic.
   */
  const startStepDown = useCallback(
    async (topicId: string, fresh = false) => {
      const current = stateRef.current
      const topic = TOPICS.find((t) => t.id === topicId)!
      const section = SECTIONS.find((s) => s.id === topic.sectionId)!
      const allQuestions = [...SAMPLE_QUESTIONS, ...privateQuestions]
      const topicQuestions = allQuestions.filter((q) => q.topicId === topicId)

      // The missed exam-level answers on this topic are the "pattern" Claude works from.
      const misses = current.attempts.filter(
        (a) => !a.correct && !isPractice(a) && topicQuestions.some((q) => q.id === a.questionId),
      )
      const parentId = misses.length ? misses[misses.length - 1].questionId : null

      const usedIds = new Set(current.attempts.filter((a) => a.mode === 'stepdown').map((a) => a.questionId))
      const ready = topicQuestions.filter(
        (q) => q.type === 'stepdown' && !usedIds.has(q.id) && !current.retired[q.id],
      )
      const readyExplanation = TOPIC_EXPLANATIONS[topicId]

      let explanation: string[]
      let questionIds: string[]
      if (!fresh && ready.length >= 3 && readyExplanation) {
        explanation = readyExplanation
        questionIds = ready.slice(0, 3).map((q) => q.id)
      } else {
        const missedIds = [...new Set(misses.map((a) => a.questionId))].slice(-6)
        const accuracy = buildStats(current, allQuestions).topics.find((t) => t.id === topicId)?.percent ?? 0
        const result = await api.stepDown({
          examName: EXAM.name,
          section,
          topic,
          accuracy,
          parentId,
          missed: missedIds.map((id) => {
            const q = allQuestions.find((x) => x.id === id)!
            const mine = misses.filter((a) => a.questionId === id)
            return {
              text: q.text,
              options: q.options.map((o) => o.text),
              correct: q.correct,
              wrongPicks: mine.map((a) => a.selected),
              reasons: mine.map((a) => a.missReason).filter(Boolean),
            }
          }),
          alreadyAsked: topicQuestions.filter((q) => q.type === 'stepdown').map((q) => q.text),
          takenIds: allQuestions.map((q) => q.id),
        })
        addQuestions(result.questions)
        explanation = result.explanation
        questionIds = result.questions.map((q) => q.id)
      }

      update((latest) => ({
        ...latest,
        stepdowns: {
          ...latest.stepdowns,
          [topicId]: { topicId, fromQuestionId: parentId, step: 1, explanation, questionIds, index: 0, passed: 0 },
        },
      }))
    },
    [privateQuestions, addQuestions, update],
  )

  const writeSupport = useCallback(
    async (topicId: string) => {
      const current = stateRef.current
      const topic = TOPICS.find((t) => t.id === topicId)!
      const section = SECTIONS.find((s) => s.id === topic.sectionId)!
      const allQuestions = [...SAMPLE_QUESTIONS, ...privateQuestions]
      const topicQuestions = allQuestions.filter((q) => q.topicId === topicId && q.type === 'exam')
      const misses = current.attempts.filter(
        (a) => !a.correct && !isPractice(a) && topicQuestions.some((q) => q.id === a.questionId),
      )
      const missedIds = [...new Set(misses.map((a) => a.questionId))].slice(-8)
      const result = await api.support({
        examName: EXAM.name,
        section,
        topic,
        accuracy: buildStats(current, allQuestions).topics.find((t) => t.id === topicId)?.percent ?? 0,
        missed: missedIds.map((id) => {
          const q = allQuestions.find((x) => x.id === id)!
          const mine = misses.filter((a) => a.questionId === id)
          return {
            text: q.text,
            options: q.options.map((o) => o.text),
            correct: q.correct,
            wrongPicks: mine.map((a) => a.selected),
            reasons: mine.map((a) => a.missReason).filter(Boolean),
          }
        }),
        existing: topicQuestions.map((q) => q.text),
        count: SUPPORT_SET,
      })
      addQuestions(result.questions)
      return result.questions
    },
    [privateQuestions, addQuestions],
  )

  const deriveQuestions = useCallback(
    async (questionIds: string[]) => {
      const allQuestions = [...SAMPLE_QUESTIONS, ...privateQuestions]
      const sources = questionIds
        .map((id) => allQuestions.find((q) => q.id === id))
        .filter((q): q is Question => !!q)
        .map((q) => ({ id: q.id, text: q.text, options: q.options, correct: q.correct }))
      const result = await api.derive({
        examName: EXAM.name,
        vendor: EXAM.vendor,
        sections: SECTIONS,
        topics: TOPICS,
        sources,
        existing: allQuestions.filter((q) => q.type === 'exam').map((q) => q.text),
      })
      addQuestions(result.questions)
      return result.questions
    },
    [privateQuestions, addQuestions],
  )

  const writeDrill = useCallback(
    async (level: DrillLevel) => {
      const allQuestions = [...SAMPLE_QUESTIONS, ...privateQuestions]
      const drill = drillStats(stateRef.current, allQuestions, EXAM.id)
      const result = await api.drill({
        examId: EXAM.id,
        examName: EXAM.name,
        vendor: EXAM.vendor,
        level,
        count: DRILL_SET,
        existing: drill.questions.map((q) => q.text),
        missedProducts: drill.missedProducts,
        seenProducts: drill.products.map((p) => p.name),
      })
      addQuestions(result.questions)
      return result.questions
    },
    [privateQuestions, addQuestions],
  )

  const go = useCallback((next: ScreenId) => {
    if (next === 'stepdown') setStepDownTopic(null)
    if (next === 'quiz' && !quizInProgress.current) setQuizRun((run) => run + 1)
    setScreen(next)
    window.scrollTo(0, 0)
  }, [])

  const [plan, setPlan] = useState<PlanRun | null>(null)
  const startPlan = useCallback(() => {
    setPlan({ step: 0, startedAt: Date.now(), stepStartedAt: Date.now() })
    go(PLAN_STEPS[0].screen)
  }, [go])
  const nextPlanStep = useCallback(() => {
    if (!plan) return
    const step = plan.step + 1
    setPlan({ ...plan, step, stepStartedAt: Date.now() })
    if (step < PLAN_STEPS.length) go(PLAN_STEPS[step].screen)
  }, [plan, go])
  const endPlan = useCallback(() => setPlan(null), [])

  const openStepDown = useCallback((topicId: string) => {
    setStepDownTopic(topicId)
    setScreen('stepdown')
    window.scrollTo(0, 0)
  }, [])

  const store: Store = {
    loading,
    loadError,
    saveError,
    hasApiKey,
    questions,
    question: (id) => byId.get(id),
    state,
    stats,
    screen,
    go,
    stepDownTopic,
    openStepDown,
    recordAttempt,
    setMissReason,
    update,
    addQuestions,
    startStepDown,
    writeSupport,
    deriveQuestions,
    writeDrill,
    exam,
    setExam,
    quizRun,
    quizInProgress,
    plan,
    startPlan,
    nextPlanStep,
    endPlan,
  }

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}
