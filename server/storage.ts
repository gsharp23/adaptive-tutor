// Reads and writes the two private data files on this computer.
// Both live in the "private" folder, which is never sent to GitHub.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { EMPTY_STATE, type AppState, type Question } from '../src/types.ts'

const here = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.TUTOR_DATA_DIR ?? path.join(here, '..', 'private')
const QUESTIONS_FILE = path.join(DATA_DIR, 'questions.json')
const STATE_FILE = path.join(DATA_DIR, 'state.json')

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T
  } catch {
    return fallback
  }
}

// Write to a temporary file first, then swap it in, so a crash cannot leave a half-written file.
function writeJson(file: string, value: unknown) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const temp = `${file}.tmp`
  fs.writeFileSync(temp, JSON.stringify(value, null, 2))
  fs.renameSync(temp, file)
}

/** Questions you imported plus step-down questions Claude generated. */
export function loadQuestions(): Question[] {
  return readJson<Question[]>(QUESTIONS_FILE, [])
}

export function addQuestions(added: Question[]): void {
  writeJson(QUESTIONS_FILE, [...loadQuestions(), ...added])
}

/** Reads every .txt or .md file directly inside one folder, in name order. */
function readNotesIn(dir: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((name) => /\.(txt|md)$/i.test(name))
      .sort()
      .map((name) => fs.readFileSync(path.join(dir, name), 'utf8'))
  } catch {
    return []
  }
}

/**
 * Your study notes for one exam: every .txt or .md file in private/notes/<exam id>.
 * Files placed straight in private/notes belong to the first exam, which is where they
 * went before the app had more than one exam. Claude uses the notes as a reference when it
 * writes questions. They never leave this computer except as part of that request to Claude.
 */
export function loadNotes(examId: string, isFirstExam: boolean): string {
  const dir = path.join(DATA_DIR, 'notes')
  const safeId = examId.replace(/[^a-z0-9-]/gi, '')
  const files = [...(isFirstExam ? readNotesIn(dir) : []), ...(safeId ? readNotesIn(path.join(dir, safeId)) : [])]
  return files.join('\n\n').slice(0, 120_000)
}

export function loadState(): AppState {
  return { ...EMPTY_STATE, ...readJson<Partial<AppState>>(STATE_FILE, {}) }
}

export function saveState(state: AppState): void {
  writeJson(STATE_FILE, state)
}
