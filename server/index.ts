// The small backend that runs next to the app on your computer.
// It keeps your study history and private questions on disk, and it is the only
// place the Claude API key is used, so the key never reaches the browser.
import 'dotenv/config'
import express from 'express'
import type { AppState, Question, Section, Topic } from '../src/types.ts'
import {
  askTutor,
  explainError,
  hasApiKey,
  importQuestions,
  TutorError,
  deriveFromWrongAnswers,
  writeDrillQuestions,
  writeStepDown,
  writeSupportQuestions,
  type DeriveSource,
  type ChatMessage,
  type MissedQuestion,
} from './ai.ts'
import { catalogFor, productsIn } from '../src/lib/products.ts'
import { addQuestions, loadNotes, loadQuestions, loadState, saveState } from './storage.ts'

const app = express()
app.use(express.json({ limit: '5mb' }))

/** Questions saved before the app had more than one exam belong to this one. */
const FIRST_EXAM_ID = 'cdl'
const FIRST_VENDOR = 'Google Cloud'

/** Which exam and vendor a request is for. Older copies of the app do not send these. */
function examOf(request: object): { examId: string; vendor: string } {
  const body = request as { examId?: unknown; vendor?: unknown }
  return {
    examId: typeof body.examId === 'string' && body.examId ? body.examId : FIRST_EXAM_ID,
    vendor: typeof body.vendor === 'string' && body.vendor ? body.vendor : FIRST_VENDOR,
  }
}

const notesFor = (examId: string) => loadNotes(examId, examId === FIRST_EXAM_ID)

const NO_KEY_MESSAGE =
  'This needs your Claude API key. Add ANTHROPIC_API_KEY to the .env file in the project folder, then restart the app.'

function requireKey() {
  if (!hasApiKey()) throw new TutorError(NO_KEY_MESSAGE, 503)
}

function sendError(res: express.Response, error: unknown) {
  const known = explainError(error)
  if (!(error instanceof TutorError)) console.error(error)
  res.status(known.status).json({ error: known.message })
}

// Everything the app needs when it opens.
app.get('/api/data', (_req, res) => {
  res.json({ questions: loadQuestions(), state: loadState(), hasApiKey: hasApiKey() })
})

// Save your study history after every change.
app.put('/api/state', (req, res) => {
  const state = req.body as AppState
  if (!state || !Array.isArray(state.attempts)) {
    res.status(400).json({ error: 'That does not look like saved study history.' })
    return
  }
  saveState(state)
  res.json({ ok: true })
})

// Turn pasted course questions into structured questions and save them privately.
app.post('/api/import', async (req, res) => {
  try {
    requireKey()
    const { examName, sections, topics, text, from } = req.body as {
      examName: string
      sections: Section[]
      topics: Topic[]
      text: string
      /** Where the pasted questions came from, such as "Udemy mock exam 2". */
      from?: string
    }
    const importedFrom = (from ?? '').trim().slice(0, 80)
    if (!text || text.trim().length < 40) {
      throw new TutorError('Paste at least one full question with its answer choices.', 400)
    }
    const { examId, vendor } = examOf(req.body)
    const imported = await importQuestions({ examName, vendor, sections, topics, text })
    if (imported.length === 0) {
      throw new TutorError(
        'No complete questions were found. Make sure the pasted text includes the answer choices and marks the correct answer.',
        422,
      )
    }

    const existing = loadQuestions()
    const known = new Set(existing.map((q) => q.text.trim().toLowerCase()))
    const fresh = imported.filter((q) => !known.has(q.text.trim().toLowerCase()))

    // Imported questions are numbered from Q-1001.
    let next =
      Math.max(1000, ...existing.filter((q) => q.id.startsWith('Q-')).map((q) => Number(q.id.slice(2)) || 0)) + 1
    const questions: Question[] = fresh.map((q) => ({
      ...q,
      id: `Q-${String(next++).padStart(4, '0')}`,
      examId,
      type: 'exam',
      parentId: null,
      status: 'active',
      origin: 'mine',
      ...(importedFrom ? { importedFrom } : {}),
      sectionId: topics.find((t) => t.id === q.topicId)!.sectionId,
    }))
    addQuestions(questions)
    res.json({ questions, skippedDuplicates: imported.length - fresh.length })
  } catch (error) {
    sendError(res, error)
  }
})

// Write a step-down (explanation plus 3 easier questions) for a weak topic.
app.post('/api/stepdown', async (req, res) => {
  try {
    requireKey()
    const body = req.body as {
      examName: string
      section: Section
      topic: Topic
      accuracy: number
      parentId: string | null
      missed: MissedQuestion[]
      alreadyAsked: string[]
      takenIds: string[]
    }
    const { examId, vendor } = examOf(body)
    const set = await writeStepDown({
      examName: body.examName,
      vendor,
      sectionName: body.section.name,
      topicName: body.topic.name,
      accuracy: body.accuracy,
      missed: body.missed,
      alreadyAsked: body.alreadyAsked,
    })

    // Step-down IDs look like S-0142a: the parent question's number plus a letter.
    const base = body.parentId ? body.parentId.slice(2) : body.topic.id.slice(0, 8)
    const taken = new Set([...body.takenIds, ...loadQuestions().map((q) => q.id)])
    const nextId = () => {
      for (let i = 0; ; i++) {
        const suffix = i < 26 ? 'abcdefghijklmnopqrstuvwxyz'[i] : `z${i - 25}`
        const id = `S-${base}${suffix}`
        if (!taken.has(id)) {
          taken.add(id)
          return id
        }
      }
    }
    const questions: Question[] = set.questions.map((q) => ({
      id: nextId(),
      examId,
      type: 'stepdown',
      sectionId: body.section.id,
      topicId: body.topic.id,
      difficulty: 1,
      parentId: body.parentId,
      text: q.text,
      options: q.options.map((text, k) => ({ text, why: k === q.correctIndex ? q.why : '' })),
      correct: [q.correctIndex],
      source: null,
      tutorHint: '',
      status: 'active',
      origin: 'ai',
    }))
    addQuestions(questions)
    res.json({ explanation: set.explanation, questions })
  } catch (error) {
    sendError(res, error)
  }
})

// Write new exam-level questions for a topic you are under 70% on, using your study notes.
app.post('/api/support', async (req, res) => {
  try {
    requireKey()
    const body = req.body as {
      examName: string
      section: Section
      topic: Topic
      accuracy: number
      missed: MissedQuestion[]
      existing: string[]
      count: number
    }
    const { examId, vendor } = examOf(body)
    const written = await writeSupportQuestions({
      examName: body.examName,
      vendor,
      sectionName: body.section.name,
      topicName: body.topic.name,
      accuracy: body.accuracy,
      missed: body.missed,
      existing: body.existing,
      notes: notesFor(examId),
      count: Math.min(Math.max(Math.round(body.count) || 5, 1), 10),
    })

    const saved = loadQuestions()
    const known = new Set([...body.existing, ...saved.map((q) => q.text)].map((t) => t.trim().toLowerCase()))
    const fresh = written.filter((q) => !known.has(q.text.trim().toLowerCase()))

    // Supporting questions are numbered A-0001 onward, so they never clash with yours (Q-) or step-downs (S-).
    let next = Math.max(0, ...saved.filter((q) => q.id.startsWith('A-')).map((q) => Number(q.id.slice(2)) || 0)) + 1
    const questions: Question[] = fresh.map((q) => ({
      ...q,
      id: `A-${String(next++).padStart(4, '0')}`,
      examId,
      type: 'exam',
      sectionId: body.section.id,
      topicId: body.topic.id,
      parentId: null,
      source: null,
      status: 'active',
      origin: 'ai',
      support: true,
    }))
    addQuestions(questions)
    res.json({ questions })
  } catch (error) {
    sendError(res, error)
  }
})

/** The next free number for IDs with this prefix, such as "D-" or "P-". */
function nextNumber(saved: Question[], prefix: string): number {
  return Math.max(0, ...saved.filter((q) => q.id.startsWith(prefix)).map((q) => Number(q.id.slice(prefix.length)) || 0)) + 1
}

// Turn the wrong answers of some questions into new questions where those answers are right.
app.post('/api/derive', async (req, res) => {
  try {
    requireKey()
    const body = req.body as {
      examName: string
      vendor: string
      sections: Section[]
      topics: Topic[]
      sources: DeriveSource[]
      /** Text of questions already in the bank, so duplicates are dropped. */
      existing: string[]
    }
    const sources = (body.sources ?? []).slice(0, 6)
    if (sources.length === 0) throw new TutorError('Choose at least one question to work from.', 400)

    const { examId, vendor } = examOf(body)
    const written = await deriveFromWrongAnswers({
      examName: body.examName,
      vendor,
      sections: body.sections,
      topics: body.topics,
      sources,
    })

    const saved = loadQuestions()
    const known = new Set([...(body.existing ?? []), ...saved.map((q) => q.text)].map((t) => t.trim().toLowerCase()))
    const fresh = written.filter((q) => {
      const key = q.text.trim().toLowerCase()
      if (known.has(key)) return false
      known.add(key)
      return true
    })

    // These are numbered D-0001 onward, D for "derived".
    let next = nextNumber(saved, 'D-')
    const questions: Question[] = fresh.map(({ sourceId, ...q }) => ({
      ...q,
      id: `D-${String(next++).padStart(4, '0')}`,
      examId,
      type: 'exam',
      sectionId: body.topics.find((t) => t.id === q.topicId)!.sectionId,
      parentId: null,
      source: null,
      status: 'active',
      origin: 'ai',
      derivedFrom: sourceId,
    }))
    addQuestions(questions)
    res.json({ questions })
  } catch (error) {
    sendError(res, error)
  }
})

// Write a set of short "which product fits?" questions for the product drill.
app.post('/api/drill', async (req, res) => {
  try {
    requireKey()
    const body = req.body as {
      examId: string
      examName: string
      vendor: string
      level: number
      count: number
      existing: string[]
      missedProducts: string[]
      seenProducts: string[]
    }
    const level = ([1, 2, 3].includes(body.level) ? body.level : 1) as 1 | 2 | 3
    const { examId, vendor } = examOf(body)
    const catalog = catalogFor(vendor)
    const written = await writeDrillQuestions({
      examName: body.examName,
      vendor,
      level,
      count: Math.min(Math.max(Math.round(body.count) || 10, 1), 15),
      existing: (body.existing ?? []).slice(-150),
      missedProducts: (body.missedProducts ?? []).slice(0, 8),
      seenProducts: (body.seenProducts ?? []).slice(0, 80),
      notes: notesFor(examId),
      catalog,
    })

    // When the vendor has a catalog, keep only questions whose every answer choice is made of
    // catalog products, and rewrite each choice with the catalog's official names.
    const vetted = catalog.length
      ? written.flatMap((q) => {
          const options = q.options.map((option) => {
            const parts = productsIn(vendor, option.text)
            if (parts.length === 0 || parts.some((part) => !part.product)) return null
            return { ...option, text: parts.map((part) => part.product!.name).join(' + ') }
          })
          if (options.some((option) => option === null)) return []
          const clean = options as { text: string; why: string }[]
          // Four different choices are needed for a fair question.
          if (new Set(clean.map((o) => o.text)).size !== clean.length) return []
          return [{ ...q, options: clean, product: clean[q.correctIndex].text }]
        })
      : written
    if (written.length > 0 && vetted.length === 0) {
      throw new TutorError(
        `The questions that came back used products that are not in the ${vendor} product list, so none were kept. Try again.`,
        422,
      )
    }

    const saved = loadQuestions()
    const known = new Set([...(body.existing ?? []), ...saved.map((q) => q.text)].map((t) => t.trim().toLowerCase()))
    const fresh = vetted.filter((q) => !known.has(q.text.trim().toLowerCase()))

    // Product drill questions are numbered P-0001 onward.
    let next = nextNumber(saved, 'P-')
    const questions: Question[] = fresh.map((q) => ({
      id: `P-${String(next++).padStart(4, '0')}`,
      examId,
      type: 'drill',
      sectionId: 'product-drill',
      topicId: 'product-drill',
      difficulty: level,
      parentId: null,
      text: q.text,
      options: q.options,
      correct: [q.correctIndex],
      source: null,
      tutorHint: '',
      status: 'active',
      origin: 'ai',
      drill: { examId, level, product: q.product.trim() || q.options[q.correctIndex].text },
    }))
    addQuestions(questions)
    res.json({ questions })
  } catch (error) {
    sendError(res, error)
  }
})

// Chat with the tutor about one question.
app.post('/api/tutor', async (req, res) => {
  try {
    requireKey()
    const body = req.body as {
      examName: string
      question: { text: string; options: string[]; correct: number[]; whys: string[] }
      submitted: boolean
      selected: number[]
      messages: ChatMessage[]
    }
    if (!body.messages?.length) throw new TutorError('Type a question for the tutor first.', 400)
    res.json({ reply: await askTutor({ ...body, vendor: examOf(body).vendor }) })
  } catch (error) {
    sendError(res, error)
  }
})

const port = Number(process.env.TUTOR_PORT ?? 8787)
app.listen(port, '127.0.0.1', () => {
  console.log(`Tutor backend ready on http://localhost:${port}`)
  if (!hasApiKey()) {
    console.log('No Claude API key found. Importing, step-down generation, and the tutor chat are off until you add one to .env')
  }
})
