// The shapes of the data the app works with.

export interface Exam {
  id: string
  name: string
  examDate: string | null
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
  /** "exam" is exam level. "stepdown" is an easier question on the same topic. */
  type: 'exam' | 'stepdown'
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
}
