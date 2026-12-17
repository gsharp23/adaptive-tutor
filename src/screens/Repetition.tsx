import { useState } from 'react'
import { SetSizePicker } from '../components/SetPickers'
import { TOPICS } from '../data/exam'
import { SET_SIZES } from '../lib/sets'
import { isCorrect, pickRepeatStack, REPEAT_SOURCES, repeatPool } from '../lib/stats'
import { GREEN, RED } from '../lib/status'
import { useStore } from '../store'
import type { Attempt, Question, RepeatSource } from '../types'

/** A card you miss comes back after this many other cards, or at the end of a shorter stack. */
const COMES_BACK_AFTER = 3

/**
 * The repetition drill: a stack of cards where every card you miss goes back into the stack
 * and comes up again, until you have answered each one right. It is practice only, so it does
 * not change your exam scores or your review queue.
 */
export default function Repetition() {
  const { questions, state, update, go } = useStore()
  const length = SET_SIZES.includes(state.repeatLength ?? 0) ? state.repeatLength! : SET_SIZES[0]
  const source: RepeatSource = REPEAT_SOURCES.some((s) => s.id === state.repeatSource) ? state.repeatSource! : 'missed'

  /** Cards still to get right, next one first. */
  const [stack, setStack] = useState<Question[] | null>(null)
  const [total, setTotal] = useState(0)
  const [selected, setSelected] = useState<number[]>([])
  const [checked, setChecked] = useState<boolean | null>(null)
  /** How many times each card was missed in this stack. */
  const [misses, setMisses] = useState<Record<string, number>>({})
  const [turns, setTurns] = useState(0)

  const available = repeatPool(questions, state, source).length
  const sourceLabel = REPEAT_SOURCES.find((s) => s.id === source)!.label

  const start = () => {
    const picked = pickRepeatStack(questions, state, source, length)
    setStack(picked)
    setTotal(picked.length)
    setSelected([])
    setChecked(null)
    setMisses({})
    setTurns(0)
  }

  const pickers = (
    <>
      <label className="set-size">
        Cards from
        <select
          aria-label="Cards from"
          value={source}
          onChange={(e) => update((s) => ({ ...s, repeatSource: e.target.value as RepeatSource }))}
        >
          {REPEAT_SOURCES.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      <SetSizePicker label="Cards in the stack" value={length} onChange={(size) => update((s) => ({ ...s, repeatLength: size }))} />
    </>
  )

  // ---------- A stack in progress ----------
  if (stack && stack.length > 0) {
    const card = stack[0]
    const need = card.correct.length
    const done = total - stack.length
    const topic = TOPICS.find((t) => t.id === card.topicId)
    const seenBefore = misses[card.id] ?? 0

    const pick = (index: number) => {
      if (checked !== null) return
      if (selected.includes(index)) setSelected(selected.filter((i) => i !== index))
      else if (need === 1) setSelected([index])
      else if (selected.length < need) setSelected([...selected, index])
    }

    const check = () => {
      const correct = isCorrect(card, selected)
      setChecked(correct)
      setTurns(turns + 1)
      if (!correct) setMisses({ ...misses, [card.id]: seenBefore + 1 })
      const attempt: Attempt = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        questionId: card.id,
        selected,
        confidence: null,
        correct,
        missReason: null,
        at: new Date().toISOString(),
        mode: 'repeat',
      }
      // Saved to history as practice. Repetition answers never change exam scores or the review queue.
      update((current) => ({ ...current, attempts: [...current.attempts, attempt] }))
    }

    const next = () => {
      const rest = stack.slice(1)
      if (checked === false) {
        // A missed card goes back into the stack a few cards later, so you see it again.
        const at = Math.min(COMES_BACK_AFTER, rest.length)
        rest.splice(at, 0, card)
      }
      setStack(rest)
      setSelected([])
      setChecked(null)
    }

    const cancel = () => {
      if (turns > 0 && !window.confirm('Cancel this stack? The answers you already gave are kept.')) return
      setStack(null)
    }

    return (
      <div>
        <div className="q-head">
          <div>
            <div className="eyebrow">Repetition · {sourceLabel}</div>
            <h1 className="q-title">
              {done} of {total} cards done · {stack.length} left in the stack
            </h1>
          </div>
          <div className="button-row">
            <button type="button" className="btn" onClick={cancel}>
              Cancel stack
            </button>
          </div>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={Math.round((done / total) * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress-fill" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <div className="card q-card drill-card">
          <div className="q-meta">
            <span>{seenBefore > 0 ? `Back again · missed ${seenBefore} ${seenBefore === 1 ? 'time' : 'times'} in this stack` : (topic?.name ?? '')}</span>
            <span className="q-type">{need === 1 ? 'Choose one' : `Choose ${need === 2 ? 'two' : need}`}</span>
          </div>
          <p className="q-text">{card.text}</p>
          <div className="options">
            {card.options.map((option, i) => {
              const right = card.correct.includes(i)
              const picked = selected.includes(i)
              let style: React.CSSProperties = picked ? { borderColor: 'var(--accent)', background: 'var(--accent-tint)' } : {}
              let tag = ''
              let tagColor = 'var(--muted)'
              if (checked !== null && right) {
                style = { borderColor: GREEN.bar, background: GREEN.bg }
                tag = picked ? 'Your answer, correct' : 'Correct answer'
                tagColor = GREEN.fg
              } else if (checked !== null && picked) {
                style = { borderColor: RED.bar, background: RED.bg }
                tag = 'Your answer'
                tagColor = RED.fg
              }
              return (
                <button key={i} type="button" className="option" style={style} aria-pressed={picked} onClick={() => pick(i)}>
                  <span className="option-row">
                    <span className="option-key">{'ABCDEF'[i]}</span>
                    <span className="option-text">{option.text}</span>
                    <span className="option-tag" style={{ color: tagColor }}>
                      {tag}
                    </span>
                  </span>
                  {checked !== null && option.why && <span className="drill-why">{option.why}</span>}
                </button>
              )
            })}
          </div>
          <div className="q-section after">
            {checked !== null && (
              <div className="result-row">
                <span
                  className="result-pill"
                  style={{ background: checked ? GREEN.bg : RED.bg, color: checked ? GREEN.fg : RED.fg }}
                >
                  {checked ? 'Correct' : 'Not quite'}
                </span>
                <span className="muted">
                  {checked ? 'This card leaves the stack.' : 'This card goes back into the stack and comes up again.'}
                </span>
              </div>
            )}
            <div>
              {checked === null ? (
                <button type="button" className="btn-primary big" disabled={selected.length !== need} onClick={check}>
                  Check answer
                </button>
              ) : (
                <button type="button" className="btn-dark big" onClick={next}>
                  {stack.length === 1 && checked ? 'Finish stack' : 'Next card'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---------- Start screen, with the result of the stack just finished ----------
  const finished = stack !== null && stack.length === 0 && total > 0
  const repeated = Object.entries(misses)
    .map(([id, count]) => ({ question: questions.find((q) => q.id === id), count }))
    .filter((row) => row.question)
    .sort((a, b) => b.count - a.count)

  return (
    <div className="stack narrow">
      <div>
        <div className="eyebrow">Repetition</div>
        <h1 className="page-title small">{finished ? 'Stack cleared' : 'Drill a stack of cards'}</h1>
      </div>

      {finished && (
        <div className="card score-card">
          <div>
            <div className="score">{total}</div>
            <div className="score-label">cards, each answered right</div>
            <div className="score-time">
              {turns} answers in all · {total - repeated.length} right the first time
            </div>
          </div>
          <div className="score-note">
            {repeated.length === 0
              ? 'You got every card right the first time.'
              : `${repeated.length} ${repeated.length === 1 ? 'card' : 'cards'} came back before you got ${repeated.length === 1 ? 'it' : 'them'} right.`}
          </div>
        </div>
      )}
      {finished && repeated.length > 0 && (
        <div className="card pad">
          <h2>Cards that came back</h2>
          {repeated.map(({ question, count }) => (
            <div key={question!.id} className="missed-row">
              <span className="mono">{question!.id}</span>
              <span className="missed-topic">{question!.text}</span>
              <span className="muted small">
                missed {count} {count === 1 ? 'time' : 'times'}
              </span>
            </div>
          ))}
        </div>
      )}

      {!finished && (
        <div className="card pad">
          <p className="lead">
            Work through a stack of cards. A card you get right leaves the stack. A card you get wrong goes back in
            and comes up again a few cards later, until you have answered every card right. This is practice only, so
            it does not change your exam scores or your review queue.
          </p>
        </div>
      )}

      {available === 0 ? (
        <div className="notice">
          There are no cards in &quot;{sourceLabel}&quot; yet. Choose another source{source === 'missed' ? ', or miss a few questions in a quiz first' : ''}.
        </div>
      ) : (
        available < length && (
          <p className="footnote">
            &quot;{sourceLabel}&quot; has {available} {available === 1 ? 'card' : 'cards'}, so the stack will be {available} long.
          </p>
        )
      )}

      <div className="button-row">
        <button type="button" className="btn-primary" disabled={available === 0} onClick={start}>
          {finished ? 'Start another stack' : `Start ${Math.min(length, available) || length} cards`}
        </button>
        {pickers}
        <button type="button" className="btn" onClick={() => go('dashboard')}>
          Back to dashboard
        </button>
      </div>
    </div>
  )
}
