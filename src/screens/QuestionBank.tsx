import { useState } from 'react'
import { EXAM, SECTIONS, TOPICS } from '../data/exam'
import { api } from '../lib/api'
import { shortDate } from '../lib/dates'
import { questionHistory, questionOrigin } from '../lib/stats'
import { statusFor } from '../lib/status'
import { useStore } from '../store'
import type { Question, QuestionOrigin } from '../types'

const DEFAULT_FILTERS = {
  search: '',
  section: 'all',
  topic: 'all',
  difficulty: 'all',
  type: 'all',
  status: 'active',
  from: 'all',
}

const sectionName = (id: string) => SECTIONS.find((s) => s.id === id)?.name ?? id
const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name ?? id
const typeLabel = (type: string) =>
  type === 'exam' ? 'Exam level' : type === 'drill' ? 'Product drill' : 'Step-down'

/** How many source questions go to Claude in one request when writing questions from wrong answers. */
const DERIVE_BATCH = 4

/** A question can be "reverse engineered" when it is exam level and a wrong answer has an explanation. */
const canDerive = (q: Question) =>
  q.type === 'exam' && q.options.some((option, index) => !q.correct.includes(index) && option.why.trim())

const BANKS: { id: QuestionOrigin; label: string; about: string }[] = [
  { id: 'mine', label: 'My questions', about: 'Questions you supplied through Import.' },
  {
    id: 'ai',
    label: 'AI-generated',
    about:
      'Questions Claude wrote: the built-in samples, step-down questions, extra questions for weak topics, questions made from wrong answers, and product drill questions.',
  },
]

export default function QuestionBank() {
  const [bank, setBank] = useState<QuestionOrigin>('mine')
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [openId, setOpenId] = useState<string | null>(null)
  const { questions: QUESTIONS, state, update, addQuestions, deriveQuestions, hasApiKey } = useStore()
  const retired = state.retired
  const [importOpen, setImportOpen] = useState(false)
  const [pasted, setPasted] = useState('')
  const [pastedFrom, setPastedFrom] = useState('')
  const [importing, setImporting] = useState(false)
  const [importNote, setImportNote] = useState<{ ok: boolean; text: string } | null>(null)

  // Writing new questions from wrong answers: what is running, and the last result.
  const [deriving, setDeriving] = useState<{ ids: string[]; done: number } | null>(null)
  const [deriveNote, setDeriveNote] = useState<{ ok: boolean; text: string } | null>(null)
  /** The questions from the latest import, offered for "write questions from the wrong answers". */
  const [justImported, setJustImported] = useState<string[]>([])

  // Questions that already had new questions written from their wrong answers.
  const derivedSources = new Set(QUESTIONS.map((q) => q.derivedFrom).filter((id): id is string => !!id))

  /** Sends questions to Claude a few at a time and adds what comes back to the AI-generated bank. */
  const runDerive = async (ids: string[]) => {
    if (deriving || ids.length === 0) return
    setDeriveNote(null)
    setDeriving({ ids, done: 0 })
    let added = 0
    try {
      for (let start = 0; start < ids.length; start += DERIVE_BATCH) {
        const written = await deriveQuestions(ids.slice(start, start + DERIVE_BATCH))
        added += written.length
        setDeriving({ ids, done: Math.min(start + DERIVE_BATCH, ids.length) })
      }
      setDeriveNote({
        ok: true,
        text: `Wrote ${added} new ${added === 1 ? 'question' : 'questions'} from the wrong answers of ${ids.length} ${ids.length === 1 ? 'question' : 'questions'}. They are under AI-generated, tagged with the question they came from.`,
      })
    } catch (e) {
      setDeriveNote({
        ok: false,
        text: `${added ? `Wrote ${added} new questions, then stopped. ` : ''}${(e as Error).message}`,
      })
    } finally {
      setDeriving(null)
      setJustImported([])
    }
  }

  const runImport = async () => {
    setImporting(true)
    setImportNote(null)
    try {
      const result = await api.importQuestions({ examName: EXAM.name, sections: SECTIONS, topics: TOPICS, text: pasted, from: pastedFrom })
      addQuestions(result.questions)
      setBank('mine')
      setJustImported(result.questions.filter(canDerive).map((q) => q.id))
      setPasted('')
      const added = result.questions.length
      const skipped = result.skippedDuplicates
      setImportNote({
        ok: true,
        text:
          `Added ${added} ${added === 1 ? 'question' : 'questions'}.` +
          (skipped ? ` Skipped ${skipped} already in your bank.` : ''),
      })
    } catch (e) {
      setImportNote({ ok: false, text: (e as Error).message })
    } finally {
      setImporting(false)
    }
  }

  const setFilter = (key: keyof typeof DEFAULT_FILTERS) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => setFilters({ ...filters, [key]: event.target.value })

  // Topics offered in the filter follow the chosen section.
  const topicChoices = TOPICS.filter(
    (t) => filters.section === 'all' || t.sectionId === filters.section,
  )

  // The places your imported questions came from, for the Source filter.
  const sources = [...new Set(QUESTIONS.map((q) => q.importedFrom).filter((name): name is string => !!name))].sort()

  const needle = filters.search.trim().toLowerCase()
  const counts = { mine: 0, ai: 0 }
  for (const q of QUESTIONS) counts[questionOrigin(q)]++
  const rows = QUESTIONS.filter((q) => {
    if (questionOrigin(q) !== bank) return false
    const isRetired = !!retired[q.id]
    if (filters.status === 'active' && isRetired) return false
    if (filters.status === 'retired' && !isRetired) return false
    if (filters.section !== 'all' && q.sectionId !== filters.section) return false
    if (filters.topic !== 'all' && q.topicId !== filters.topic) return false
    if (filters.difficulty !== 'all' && String(q.difficulty) !== filters.difficulty) return false
    if (filters.type !== 'all' && q.type !== filters.type) return false
    if (filters.from !== 'all' && (q.importedFrom ?? '') !== filters.from) return false
    if (needle) {
      const haystack = `${q.text} ${q.id} ${topicName(q.topicId)}`.toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  })

  const openParent = (parentId: string) => {
    // The parent may live in the other bank, so switch to wherever it is.
    const parent = QUESTIONS.find((q) => q.id === parentId)
    if (parent) setBank(questionOrigin(parent))
    setFilters({ ...DEFAULT_FILTERS, search: parentId, status: 'all' })
    setOpenId(parentId)
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Question bank</div>
          <h1 className="page-title small">
            {rows.length} {rows.length === 1 ? 'question' : 'questions'}
          </h1>
        </div>
        <div className="button-row">
          <button type="button" className="btn-link" onClick={() => setFilters(DEFAULT_FILTERS)}>
            Clear filters
          </button>
          <button type="button" className="btn" aria-expanded={importOpen} onClick={() => setImportOpen(!importOpen)}>
            Import questions
          </button>
        </div>
      </div>

      <div className="bank-tabs" role="tablist" aria-label="Question banks">
        {BANKS.map((b) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            className="bank-tab"
            aria-selected={bank === b.id}
            onClick={() => {
              setBank(b.id)
              setOpenId(null)
              // The Source filter only applies to My questions, so clear it when switching banks.
              setFilters({ ...filters, from: 'all' })
            }}
          >
            {b.label}
            <span className="count">{counts[b.id]}</span>
          </button>
        ))}
      </div>
      <p className="footnote">{BANKS.find((b) => b.id === bank)!.about}</p>

      {importOpen && (
        <div className="card filters">
          <label className="import-label" htmlFor="import-text">
            Paste practice questions from your course
          </label>
          <p className="footnote">
            Include the answer choices and the marked correct answer for each question. Claude cleans them up
            and tags each one with a section and topic. About 20 questions at a time works best. Imported
            questions are saved only on this computer, never to GitHub.
          </p>
          <input
            className="search"
            aria-label="Where these questions are from"
            placeholder="Where are these from? For example: Udemy mock exam 2"
            value={pastedFrom}
            maxLength={80}
            onChange={(e) => setPastedFrom(e.target.value)}
          />
          <textarea
            id="import-text"
            className="import-box"
            rows={10}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder="Paste questions here"
          />
          {importing && <p className="footnote">Claude is reading your questions. This can take a minute or two.</p>}
          {importNote && <div className={importNote.ok ? 'notice' : 'notice error'}>{importNote.text}</div>}
          {justImported.length > 0 && !deriving && (
            <div className="notice derive-offer">
              <span>
                Each wrong answer in these questions explains why it is wrong. Claude can turn those into new
                questions where that answer is the right one, about 3 per question.
              </span>
              <button type="button" className="btn" disabled={!hasApiKey} onClick={() => runDerive(justImported)}>
                Write questions from the wrong answers
              </button>
            </div>
          )}
          <div>
            <button type="button" className="btn-primary" disabled={importing || pasted.trim().length < 40} onClick={runImport}>
              {importing ? 'Importing...' : 'Import'}
            </button>
          </div>
        </div>
      )}

      {deriving && (
        <div className="notice" role="status">
          Claude is writing new questions from wrong answers: {deriving.done} of {deriving.ids.length}{' '}
          {deriving.ids.length === 1 ? 'question' : 'questions'} done. This can take a minute or two.
        </div>
      )}
      {deriveNote && <div className={deriveNote.ok ? 'notice' : 'notice error'}>{deriveNote.text}</div>}

      <div className="card filters">
        <input
          className="search"
          aria-label="Search questions"
          placeholder="Search question text, ID, or topic"
          value={filters.search}
          onChange={setFilter('search')}
        />
        <div className="filter-grid">
          <select
            aria-label="Section"
            value={filters.section}
            onChange={(e) => setFilters({ ...filters, section: e.target.value, topic: 'all' })}
          >
            <option value="all">All sections</option>
            {SECTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select aria-label="Topic" value={filters.topic} onChange={setFilter('topic')}>
            <option value="all">All topics</option>
            {topicChoices.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select aria-label="Difficulty" value={filters.difficulty} onChange={setFilter('difficulty')}>
            <option value="all">Any difficulty</option>
            <option value="1">Level 1</option>
            <option value="2">Level 2</option>
            <option value="3">Level 3</option>
          </select>
          <select aria-label="Type" value={filters.type} onChange={setFilter('type')}>
            <option value="all">All types</option>
            <option value="exam">Exam level</option>
            <option value="stepdown">Step-down</option>
            <option value="drill">Product drill</option>
          </select>
          {bank === 'mine' && sources.length > 0 && (
            <select aria-label="Source" value={filters.from} onChange={setFilter('from')}>
              <option value="all">Any source</option>
              {sources.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="">No source recorded</option>
            </select>
          )}
          <select aria-label="Status" value={filters.status} onChange={setFilter('status')}>
            <option value="active">Active</option>
            <option value="retired">Retired</option>
            <option value="all">Active and retired</option>
          </select>
        </div>
      </div>

      {rows.length === 0 && (
        <div className="card empty">
          {counts[bank] > 0
            ? 'No questions match these filters.'
            : bank === 'mine'
              ? 'You have not added any questions yet. Use Import questions to paste in your own.'
              : 'No AI-generated questions yet.'}
        </div>
      )}

      <div className="rows">
        {rows.map((q) => {
          const isRetired = !!retired[q.id]
          const isOpen = openId === q.id
          const history = questionHistory(state, q.id)
          return (
            <div key={q.id} className="card row">
              <div className="row-tags">
                <span className="mono">{q.id}</span>
                <span className="tag">{typeLabel(q.type)}</span>
                <span className="tag">Level {q.difficulty}</span>
                <span className="tag">{isRetired ? 'Retired' : 'Active'}</span>
                {q.importedFrom && <span className="tag">From {q.importedFrom}</span>}
                {q.support && <span className="tag">Written for a weak topic</span>}
                {q.derivedFrom && (
                  <span className="muted">
                    From a wrong answer in{' '}
                    <button type="button" className="mono-link" onClick={() => openParent(q.derivedFrom!)}>
                      {q.derivedFrom}
                    </button>
                  </span>
                )}
                {derivedSources.has(q.id) && <span className="tag">Wrong answers turned into questions</span>}
                {q.parentId && (
                  <span className="muted">
                    Triggered by{' '}
                    <button type="button" className="mono-link" onClick={() => openParent(q.parentId!)}>
                      {q.parentId}
                    </button>
                  </span>
                )}
              </div>
              <div className="row-text">{q.text}</div>
              <div className="row-meta">
                {q.type === 'drill' ? (
                  <span>Right product: {q.drill?.product}</span>
                ) : (
                  <>
                    <span>{sectionName(q.sectionId)}</span>
                    <span>{topicName(q.topicId)}</span>
                  </>
                )}
                <span>
                  My accuracy{' '}
                  <b style={{ color: statusFor(history.percent).fg }}>
                    {history.percent === null ? 'No attempts' : `${history.percent}%`}
                  </b>
                </span>
                <span>Last attempted {history.last ? shortDate(history.last) : 'Never'}</span>
              </div>
              {isOpen && (
                <div className="row-full">
                  <div className="row-full-text">{q.text}</div>
                  {q.options.map((option, index) => (
                    <div key={index}>
                      {'ABCDEF'[index]}. {option.text}
                      {q.correct.includes(index) ? '  (correct)' : ''}
                    </div>
                  ))}
                </div>
              )}
              <div className="row-actions">
                <button type="button" className="btn" onClick={() => setOpenId(isOpen ? null : q.id)}>
                  {isOpen ? 'Hide question' : 'View full question'}
                </button>
                {canDerive(q) && !q.derivedFrom && !derivedSources.has(q.id) && (
                  <button
                    type="button"
                    className="btn"
                    disabled={!!deriving || !hasApiKey}
                    title={hasApiKey ? undefined : 'Needs your Claude API key'}
                    onClick={() => runDerive([q.id])}
                  >
                    {deriving?.ids.includes(q.id) ? 'Writing...' : 'Make questions from wrong answers'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn-quiet"
                  onClick={() => update((s) => ({ ...s, retired: { ...s.retired, [q.id]: !isRetired } }))}
                >
                  {isRetired ? 'Restore' : 'Retire'}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <p className="footnote">Retired questions are hidden from quizzes but keep their history.</p>
    </div>
  )
}
