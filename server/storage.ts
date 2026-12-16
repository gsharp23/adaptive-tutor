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

/**
 * Your study notes: every .txt or .md file in private/notes.
 * Claude uses them as a reference when it writes supporting questions. They never leave this
 * computer except as part of that request to Claude.
 */
export function loadNotes(): string {
  const dir = path.join(DATA_DIR, 'notes')
  try {
    return fs
      .readdirSync(dir)
      .filter((name) => /\.(txt|md)$/i.test(name))
      .sort()
      .map((name) => fs.readFileSync(path.join(dir, name), 'utf8'))
      .join('\n\n')
      .slice(0, 120_000)
  } catch {
    return ''
  }
}

export function loadState(): AppState {
  return { ...EMPTY_STATE, ...readJson<Partial<AppState>>(STATE_FILE, {}) }
}

export function saveState(state: AppState): void {
  writeJson(STATE_FILE, state)
}
