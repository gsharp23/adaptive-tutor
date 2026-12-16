import type { QuizBank } from '../types'

/** The set sizes you can choose from, for quizzes and practice exams. */
export const SET_SIZES = [10, 25, 50]

export const BANK_CHOICES: { id: QuizBank; label: string }[] = [
  { id: 'both', label: 'Both' },
  { id: 'mine', label: 'My questions' },
  { id: 'ai', label: 'AI-generated' },
]
