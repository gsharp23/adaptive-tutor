// Calls to the small tutor backend that runs next to the app.
import { EXAM } from '../data/exam'
import type { AppState, Question } from '../types'

async function call<T>(path: string, method: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('The tutor backend is not running. Stop the app and start it again with "npm run dev".')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.error ?? 'The tutor backend is not responding. Restart the app with "npm run dev".')
  }
  return data as T
}

/** Adds the active exam to a request, so the backend files new questions under it and writes about its vendor. */
const forExam = (body: unknown) => ({ ...(body as object), examId: EXAM.id, vendor: EXAM.vendor })

export const api = {
  loadData: () => call<{ questions: Question[]; state: AppState; hasApiKey: boolean }>('/api/data', 'GET'),
  saveState: (state: AppState) => call<{ ok: true }>('/api/state', 'PUT', state),
  importQuestions: (body: unknown) =>
    call<{ questions: Question[]; skippedDuplicates: number }>('/api/import', 'POST', forExam(body)),
  stepDown: (body: unknown) => call<{ explanation: string[]; questions: Question[] }>('/api/stepdown', 'POST', forExam(body)),
  support: (body: unknown) => call<{ questions: Question[] }>('/api/support', 'POST', forExam(body)),
  derive: (body: unknown) => call<{ questions: Question[] }>('/api/derive', 'POST', forExam(body)),
  drill: (body: unknown) => call<{ questions: Question[] }>('/api/drill', 'POST', forExam(body)),
  tutor: (body: unknown) => call<{ reply: string }>('/api/tutor', 'POST', forExam(body)),
}
