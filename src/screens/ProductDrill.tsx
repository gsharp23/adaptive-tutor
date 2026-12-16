import { useRef, useState } from 'react'
import { EXAM } from '../data/exam'
import {
  clockText,
  DRILL_LEVEL_NAMES,
  DRILL_LEVEL_UP_ANSWERS,
  DRILL_LEVEL_UP_PERCENT,
  DRILL_SET,
  drillStats,
  drillUnseen,
  pickDrillQuestions,
  shuffledOrder,
} from '../lib/stats'
import { catalogFor, productsIn } from '../lib/products'
import { GREEN, RED, statusFor } from '../lib/status'
import { useStopwatch } from '../lib/useStopwatch'
import { useStore } from '../store'
import type { Attempt, DrillLevel, Question } from '../types'

const LEVEL_ABOUT: Record<DrillLevel, string> = {
  1: 'One short line with one need. Which product fits?',
  2: 'Two needs. Which pair of products covers both?',
  3: 'A longer scenario with three needs. Which three products work together?',
}

/** After you answer: what each product in an answer choice is, in one line, from the catalog. */
function ProductLines({ optionText }: { optionText: string }) {
  const parts = productsIn(EXAM.vendor, optionText).filter((part) => part.product)
  if (parts.length === 0) return null
  return (
    <span className="product-lines">
      {parts.map(({ product }) => (
        <span key={product!.name} className="product-line">
          <b>{product!.name}</b>
          {product!.aka?.length ? <span className="muted"> (also called {product!.aka[0]})</span> : null}: {product!.purpose}
        </span>
      ))}
    </span>
  )
}

/**
 * The product drill: short "which product fits?" questions where every answer is a real product
 * of the exam's vendor. It is practice only, so it does not change your exam scores or review queue.
 */
export default function ProductDrill() {
  const { questions, state, update, hasApiKey, writeDrill, screen, go } = useStore()
  const stats = drillStats(state, questions, EXAM.id)
  const level: DrillLevel = state.drillLevel === 'auto' ? stats.autoLevel : state.drillLevel

  const [set, setSet] = useState<Question[] | null>(null)
  /** For each question in the set, the order its answer choices are shown in. */
  const [orders, setOrders] = useState<number[][]>([])
  const toppingUp = useRef(false)
  const [setLevel, setSetLevel] = useState<DrillLevel>(1)
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [log, setLog] = useState<{ question: Question; correct: boolean }[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const catalog = catalogFor(EXAM.vendor)
  const areas = [...new Set(catalog.map((product) => product.area))]

  const inSet = set !== null && log.length < set.length
  const [seconds, resetClock] = useStopwatch(screen === 'drill' && inSet)

  const begin = (questionsForSet: Question[], atLevel: DrillLevel) => {
    setSet(questionsForSet)
    setOrders(questionsForSet.map((q) => shuffledOrder(q.options.length)))
    setSetLevel(atLevel)
    setIndex(0)
    setSelected(null)
    setLog([])
    resetClock()
  }

  /** Starts a set at the current level. Claude writes more questions first when the bank is running low. */
  const start = async () => {
    setError(null)
    const ready = pickDrillQuestions(questions, state, EXAM.id, level)
    if (ready.length >= DRILL_SET) {
      begin(ready, level)
      // Keep the bank growing: when few unseen questions are left, Claude writes more while you play.
      const answeredIds = new Set(state.attempts.filter((a) => a.mode === 'drill').map((a) => a.questionId))
      const newInThisSet = ready.filter((q) => !answeredIds.has(q.id)).length
      if (hasApiKey && !toppingUp.current && drillUnseen(questions, state, EXAM.id, level) - newInThisSet < DRILL_SET) {
        toppingUp.current = true
        void writeDrill(level)
          .catch(() => {})
          .finally(() => {
            toppingUp.current = false
          })
      }
      return
    }
    if (!hasApiKey) {
      if (ready.length > 0) begin(ready, level)
      else setError('Product drill questions are written by Claude, so this needs your Claude API key in the .env file.')
      return
    }
    setBusy(true)
    try {
      const added = await writeDrill(level)
      const combined = pickDrillQuestions([...questions, ...added], state, EXAM.id, level)
      if (combined.length === 0) throw new Error('No new questions came back. Try again.')
      begin(combined, level)
    } catch (e) {
      // If writing failed but some questions are left, use those and say so.
      if (ready.length > 0) begin(ready, level)
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const answer = (choice: number) => {
    if (!set || selected !== null) return
    const question = set[index]
    const correct = question.correct.includes(choice)
    setSelected(choice)
    const attempt: Attempt = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      questionId: question.id,
      selected: [choice],
      confidence: null,
      correct,
      missReason: null,
      at: new Date().toISOString(),
      mode: 'drill',
    }
    // Saved straight to history. Drill answers never enter the review queue or exam scores.
    update((current) => ({ ...current, attempts: [...current.attempts, attempt] }))
  }

  const next = () => {
    if (!set || selected === null) return
    const question = set[index]
    setLog([...log, { question, correct: question.correct.includes(selected) }])
    setIndex(Math.min(index + 1, set.length - 1))
    setSelected(null)
  }

  /** Leaves the set part-way. Answers already given stay in your drill history. */
  const cancel = () => {
    const given = log.length + (selected !== null ? 1 : 0)
    if (given > 0 && !window.confirm('Cancel this set? The answers you already gave are kept.')) return
    setSet(null)
    setLog([])
    setSelected(null)
  }

  const levelPicker = (
    <label className="set-size">
      Difficulty
      <select
        aria-label="Difficulty"
        value={String(state.drillLevel)}
        onChange={(e) => {
          const value = e.target.value
          update((current) => ({
            ...current,
            drillLevel: value === 'auto' ? 'auto' : (Number(value) as DrillLevel),
          }))
        }}
      >
        <option value="auto">Automatic ({DRILL_LEVEL_NAMES[stats.autoLevel]})</option>
        <option value="1">Easy</option>
        <option value="2">Medium</option>
        <option value="3">Hard</option>
      </select>
    </label>
  )

  // ---------- A set in progress ----------
  if (set && inSet) {
    const question = set[index]
    const total = set.length
    const progress = ((index + (selected !== null ? 1 : 0)) / total) * 100
    return (
      <div>
        <div className="q-head">
          <div>
            <div className="eyebrow">
              Product drill · {EXAM.vendor} · {DRILL_LEVEL_NAMES[setLevel]}
            </div>
            <h1 className="q-title">
              Question {index + 1} of {total}
            </h1>
          </div>
          <div className="button-row">
            <div className="exam-timer" role="timer" aria-label="Time on this set">
              <span className="muted small">Time</span>
              <span className="timer">{clockText(seconds)}</span>
            </div>
            <button type="button" className="btn" onClick={cancel}>
              Cancel set
            </button>
          </div>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        {error && <div className="notice error gap">{error}</div>}
        <div className="card q-card drill-card">
          <p className="q-text">{question.text}</p>
          <div className="options">
            {(orders[index] ?? question.options.map((_, k) => k)).map((i, shown) => {
              const option = question.options[i]
              const right = question.correct.includes(i)
              const picked = selected === i
              let style: React.CSSProperties = {}
              let tag = ''
              let tagColor = 'var(--muted)'
              if (selected !== null && right) {
                style = { borderColor: GREEN.bar, background: GREEN.bg }
                tag = picked ? 'Your answer, correct' : 'Best fit'
                tagColor = GREEN.fg
              } else if (selected !== null && picked) {
                style = { borderColor: RED.bar, background: RED.bg }
                tag = 'Your answer'
                tagColor = RED.fg
              }
              return (
                <button
                  key={i}
                  type="button"
                  className="option"
                  style={style}
                  aria-pressed={picked}
                  disabled={selected !== null}
                  onClick={() => answer(i)}
                >
                  <span className="option-row">
                    <span className="option-key">{'ABCD'[shown]}</span>
                    <span className="option-text">{option.text}</span>
                    <span className="option-tag" style={{ color: tagColor }}>
                      {tag}
                    </span>
                  </span>
                  {/* After you answer, every choice shows what the product is, then why it fits or not. */}
                  {selected !== null && (
                    <span className="drill-why">
                      <ProductLines optionText={option.text} />
                      {option.why && (
                        <span className="product-fit">
                          <b>{right ? 'Why it fits' : 'Why not here'}:</b> {option.why}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          {selected !== null && (
            <div className="q-section after">
              <div>
                <button type="button" className="btn-dark big" onClick={next}>
                  {index === total - 1 ? 'See results' : 'Next question'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  // ---------- Results of the set just finished ----------
  const finished = set !== null && log.length === set.length && set.length > 0
  const right = log.filter((entry) => entry.correct).length
  const score = finished ? Math.round((right / log.length) * 100) : 0
  const missed = log.filter((entry) => !entry.correct)

  // ---------- Start screen (also shown under the results) ----------
  return (
    <div className="stack narrow">
      <div>
        <div className="eyebrow">Product drill · {EXAM.vendor}</div>
        <h1 className="page-title small">{finished ? 'Drill results' : 'Which product fits?'}</h1>
      </div>

      {finished && (
        <>
          <div className="card score-card">
            <div>
              <div className="score">{score}%</div>
              <div className="score-label" style={{ color: statusFor(score).fg }}>
                {right} of {log.length} correct · {DRILL_LEVEL_NAMES[setLevel]}
              </div>
              <div className="score-time">
                Time {clockText(seconds)} · about {clockText(seconds / log.length)} per question
              </div>
            </div>
            <div className="score-note">
              {state.drillLevel === 'auto' && stats.autoLevel > setLevel
                ? `You moved up to ${DRILL_LEVEL_NAMES[stats.autoLevel]}. `
                : ''}
              Products you missed come back in later sets, mixed with new questions and ones you got right before.
            </div>
          </div>
          {missed.length > 0 && (
            <div className="card pad">
              <h2>Products to look at again</h2>
              <div className="drill-missed">
                {missed.map(({ question }) => (
                  <div key={question.id}>
                    <b>{question.drill?.product}</b>
                    <div className="focus-detail">
                      <ProductLines optionText={question.options[question.correct[0]].text} />
                    </div>
                    <div className="focus-detail">{question.options[question.correct[0]].why}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {!finished && (
        <div className="card pad">
          <p className="lead">
            Quick questions where every answer is a real {EXAM.vendor} product. Easy is one line with one need,
            Medium has two needs and Hard has three. Pick the answer that fits, then read what each product is and
            why it does or does not fit. Sets are drawn from the drill&apos;s own bank, which grows as you play. This is practice only, so it does not change your exam scores or your
            review queue.
          </p>
        </div>
      )}

      <div className="card pad">
        <div className="card-head">
          <h2>Your level: {DRILL_LEVEL_NAMES[level]}</h2>
          <span className="hint">{LEVEL_ABOUT[level]}</span>
        </div>
        <div className="schedule">
          {stats.levels.map((entry) => (
            <div key={entry.level} className={entry.level === level ? 'schedule-cell accent' : 'schedule-cell'}>
              <div className="schedule-num">{entry.percent === null ? '0' : `${entry.percent}%`}</div>
              <div>
                {DRILL_LEVEL_NAMES[entry.level]} · {entry.answered} answered
              </div>
            </div>
          ))}
        </div>
        <p className="footnote gap">
          On Automatic you move up a level after {DRILL_LEVEL_UP_ANSWERS} answers at a level with at least{' '}
          {DRILL_LEVEL_UP_PERCENT}% of the latest {DRILL_LEVEL_UP_ANSWERS} right. So far you have met{' '}
          {stats.products.length} {stats.products.length === 1 ? 'product' : 'products'}.
        </p>
      </div>

      {catalog.length > 0 && (
        <details className="card pad product-guide">
          <summary>
            Product guide: {catalog.length} {EXAM.vendor} products and what each one is for
          </summary>
          <p className="footnote gap">
            Every drill answer comes from this list. Names follow {EXAM.vendor}&apos;s current product list, with
            earlier names shown where a product was renamed.
          </p>
          {areas.map((area) => (
            <div key={area} className="guide-area">
              <h3>{area}</h3>
              {catalog
                .filter((product) => product.area === area)
                .map((product) => (
                  <div key={product.name} className="guide-row">
                    <b>{product.name}</b>
                    {product.aka?.length ? <span className="muted"> (also called {product.aka.join(', ')})</span> : null}
                    <div className="focus-detail">{product.purpose}</div>
                  </div>
                ))}
            </div>
          ))}
        </details>
      )}

      {busy && (
        <div className="notice">
          Claude is writing {DRILL_SET} new {DRILL_LEVEL_NAMES[level].toLowerCase()} questions on {EXAM.vendor} products.
          This takes about a minute.
        </div>
      )}
      {error && <div className="notice error">{error}</div>}

      <div className="button-row">
        <button type="button" className="btn-primary" disabled={busy} onClick={start}>
          {busy ? 'Writing questions...' : finished ? 'Start another set' : `Start ${DRILL_SET} questions`}
        </button>
        {levelPicker}
        <button type="button" className="btn" onClick={() => go('dashboard')}>
          Back to dashboard
        </button>
      </div>
    </div>
  )
}
