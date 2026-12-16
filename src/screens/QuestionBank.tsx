import { useEffect, useState } from 'react'
import { SECTIONS, TOPICS } from '../data/exam'
import { QUESTIONS } from '../data/questions'

// Which questions are retired is remembered in the browser, so it survives a page reload.
const RETIRED_KEY = 'adaptive-tutor.retired'

function loadRetired(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(RETIRED_KEY) ?? '{}')
  } catch {
    return {}
  }
}

const DEFAULT_FILTERS = {
  search: '',
  section: 'all',
  topic: 'all',
  difficulty: 'all',
  type: 'all',
  status: 'active',
}

const sectionName = (id: string) => SECTIONS.find((s) => s.id === id)?.name ?? id
const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name ?? id
const typeLabel = (type: string) => (type === 'exam' ? 'Exam level' : 'Step-down')

export default function QuestionBank() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [openId, setOpenId] = useState<string | null>(null)
  const [retired, setRetired] = useState<Record<string, boolean>>(loadRetired)

  useEffect(() => {
    localStorage.setItem(RETIRED_KEY, JSON.stringify(retired))
  }, [retired])

  const setFilter = (key: keyof typeof DEFAULT_FILTERS) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => setFilters({ ...filters, [key]: event.target.value })

  // Topics offered in the filter follow the chosen section.
  const topicChoices = TOPICS.filter(
    (t) => filters.section === 'all' || t.sectionId === filters.section,
  )

  const needle = filters.search.trim().toLowerCase()
  const rows = QUESTIONS.filter((q) => {
    const isRetired = !!retired[q.id]
    if (filters.status === 'active' && isRetired) return false
    if (filters.status === 'retired' && !isRetired) return false
    if (filters.section !== 'all' && q.sectionId !== filters.section) return false
    if (filters.topic !== 'all' && q.topicId !== filters.topic) return false
    if (filters.difficulty !== 'all' && String(q.difficulty) !== filters.difficulty) return false
    if (filters.type !== 'all' && q.type !== filters.type) return false
    if (needle) {
      const haystack = `${q.text} ${q.id} ${topicName(q.topicId)}`.toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  })

  const openParent = (parentId: string) => {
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
        <button type="button" className="btn-link" onClick={() => setFilters(DEFAULT_FILTERS)}>
          Clear filters
        </button>
      </div>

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
          </select>
          <select aria-label="Status" value={filters.status} onChange={setFilter('status')}>
            <option value="active">Active</option>
            <option value="retired">Retired</option>
            <option value="all">Active and retired</option>
          </select>
        </div>
      </div>

      {rows.length === 0 && <div className="card empty">No questions match these filters.</div>}

      <div className="rows">
        {rows.map((q) => {
          const isRetired = !!retired[q.id]
          const isOpen = openId === q.id
          return (
            <div key={q.id} className="card row">
              <div className="row-tags">
                <span className="mono">{q.id}</span>
                <span className="tag">{typeLabel(q.type)}</span>
                <span className="tag">Level {q.difficulty}</span>
                <span className="tag">{isRetired ? 'Retired' : 'Active'}</span>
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
                <span>{sectionName(q.sectionId)}</span>
                <span>{topicName(q.topicId)}</span>
                <span>
                  My accuracy <b>No attempts</b>
                </span>
                <span>Last attempted Never</span>
              </div>
              {isOpen && (
                <div className="row-full">
                  <div className="row-full-text">{q.text}</div>
                  {q.options.map((option, index) => (
                    <div key={index}>
                      {'ABCD'[index]}. {option.text}
                      {q.correct.includes(index) ? '  (correct)' : ''}
                    </div>
                  ))}
                </div>
              )}
              <div className="row-actions">
                <button type="button" className="btn" onClick={() => setOpenId(isOpen ? null : q.id)}>
                  {isOpen ? 'Hide question' : 'View full question'}
                </button>
                <button
                  type="button"
                  className="btn-quiet"
                  onClick={() => setRetired({ ...retired, [q.id]: !isRetired })}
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
