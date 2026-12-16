// The parts of your study history that are kept separately for each exam.
import { DEFAULT_EXAM_ID, EXAM } from '../data/exam'
import type { AppState, ExamResult } from '../types'

const isFirstExam = EXAM.id === DEFAULT_EXAM_ID

/** Your exam date for the active exam. */
export function examDateOf(state: AppState): string | null {
  return isFirstExam ? state.examDate : (state.examDates?.[EXAM.id] ?? null)
}

export function withExamDate(state: AppState, date: string | null): AppState {
  return isFirstExam ? { ...state, examDate: date } : { ...state, examDates: { ...state.examDates, [EXAM.id]: date } }
}

/** Your last finished practice exam for the active exam. */
export function lastExamOf(state: AppState): ExamResult | null {
  return isFirstExam ? state.lastExam : (state.lastExams?.[EXAM.id] ?? null)
}

export function withLastExam(state: AppState, result: ExamResult): AppState {
  return isFirstExam ? { ...state, lastExam: result } : { ...state, lastExams: { ...state.lastExams, [EXAM.id]: result } }
}
