// The shapes of the data the app works with.

export interface Exam {
  id: string
  name: string
  /** Whose products the exam is about, such as "Google Cloud" or "AWS". Used when Claude writes questions. */
  vendor: string
  /** One or two sentences about the real exam's passing score, shown with practice exam results. */
  passNote?: string
}

/** One product in a vendor's catalog. */
export interface Product {
  /** The current official name. */
  name: string
  /** The part of the vendor's lineup it belongs to, such as "Databases". */
  area: string
  /** One plain sentence on what it is for. */
  purpose: string
  /** Earlier or alternative names it is also known by. */
  aka?: string[]
}

export interface Section {
  id: string
  name: string
  /** Share of the real exam, in percent. */
  weight: number
}

export interface Topic {
  id: string
  name: string
  sectionId: string
}

export interface QuestionOption {
  text: string
  /** Why this option is right or wrong. May be empty on step-down questions. */
  why: string
}

export interface Question {
  id: string
  /** The exam this question belongs to, such as "aws-clf". Questions without it belong to the first exam. */
  examId?: string
  /**
   * "exam" is exam level. "stepdown" is an easier question on the same topic.
   * "drill" is a short product drill question, kept apart from quizzes and exam scores.
   */
  type: 'exam' | 'stepdown' | 'drill'
  sectionId: string
  topicId: string
  difficulty: 1 | 2 | 3
  /** For step-down questions: the exam question that triggered it. */
  parentId: string | null
  text: string
  options: QuestionOption[]
  /** Positions of the correct options, counting from 0. Two entries means "Choose two". */
  correct: number[]
  source: { title: string; url: string } | null
  tutorHint: string
  status: 'active' | 'retired'
  /**
   * Who wrote it. "mine" is a question you supplied through Import.
   * "ai" is one Claude wrote. Older saved questions may not have this set.
   */
  origin?: QuestionOrigin
  /** For questions you imported: where they came from, such as "Udemy mock exam 2". */
  importedFrom?: string
  /** True for exam-level questions Claude wrote to support a topic you were under 70% on. */
  support?: boolean
  /** For questions Claude wrote from a wrong answer's explanation: the question that answer came from. */
  derivedFrom?: string
  /** For product drill questions: the exam they were written for, 1 (easy) to 3 (hard), and the right product. */
  drill?: { examId: string; level: DrillLevel; product: string }
}

export type QuestionOrigin = 'mine' | 'ai'
export type QuizBank = QuestionOrigin | 'both'

export type Confidence = 'Confident' | 'Educated guess' | 'Guess'
/** "Careless" is no longer offered, but older answers may still carry it. */
export type MissReason = 'Did not know' | 'Guess' | 'Need to study this' | 'Careless'
export type Mode = 'quiz' | 'review' | 'stepdown' | 'exam' | 'drill' | 'repeat'
export type DrillLevel = 1 | 2 | 3
/** Where a repetition stack draws its cards from. */
export type RepeatSource = 'missed' | 'stepdown' | 'mine' | 'ai' | 'all'

/** One answer to one question. */
export interface Attempt {
  id: string
  questionId: string
  selected: number[]
  confidence: Confidence | null
  correct: boolean
  missReason: MissReason | null
  /** When it was answered, as an ISO timestamp. */
  at: string
  mode: Mode
}

/** A missed question waiting in the spaced review queue. */
export interface ReviewItem {
  interval: 1 | 3 | 7
  /** The day it is next due, as YYYY-MM-DD. */
  due: string
  /** The day it was last missed, as YYYY-MM-DD. */
  lastMissed: string
}

/** Progress through a step-down for one topic. */
export interface StepDown {
  topicId: string
  /** The missed exam question that opened it, if any. */
  fromQuestionId: string | null
  /** 1 = explanation, 2 = easier questions, 3 = result. */
  step: 1 | 2 | 3
  explanation: string[]
  questionIds: string[]
  /** Which easier question is showing, counting from 0. */
  index: number
  passed: number
}

/** A finished practice exam. */
export interface ExamResult {
  at: string
  questionIds: string[]
  correctIds: string[]
  minutesUsed: number
}

/** Everything the app remembers about your study history. */
export interface AppState {
  attempts: Attempt[]
  reviews: Record<string, ReviewItem>
  stepdowns: Record<string, StepDown>
  retired: Record<string, boolean>
  /** Exam date and last practice exam for the first exam. Other exams use the two maps below. */
  examDate: string | null
  lastExam: ExamResult | null
  /** Per exam id: your exam date, and your last finished practice exam. */
  examDates?: Record<string, string | null>
  lastExams?: Record<string, ExamResult>
  /** How many questions you chose to do in one quiz set. */
  quizLength: number
  /** Which bank quizzes draw from: your own questions, AI-generated ones, or both. */
  quizBank: QuizBank
  /** Practice exam: how many questions, and which bank they come from. */
  examLength?: number
  examBank?: QuizBank
  /** Topics you marked "Need to study this", with the day you marked them. They become focus topics right away. */
  studyFlags?: Record<string, string>
  /** Repetition drill: how many cards in a stack, and where they come from. */
  repeatLength?: number
  repeatSource?: RepeatSource
  /** Product drill difficulty: "auto" moves up as you improve, or a level you fixed yourself. */
  drillLevel: 'auto' | DrillLevel
}

export const EMPTY_STATE: AppState = {
  attempts: [],
  reviews: {},
  stepdowns: {},
  retired: {},
  examDate: null,
  lastExam: null,
  quizLength: 10,
  quizBank: 'both',
  drillLevel: 'auto',
}
