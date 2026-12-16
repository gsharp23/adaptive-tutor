import { useState } from 'react'
import { EXAM } from '../data/exam'
import { api } from '../lib/api'
import type { Question } from '../types'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

interface Props {
  question: Question
  submitted: boolean
  selected: number[]
}

/** The "Ask the tutor" chat. Hints before you submit, full explanations after. */
export default function TutorPanel({ question, submitted, selected }: Props) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async (text: string) => {
    const content = text.trim()
    if (!content || busy) return
    const next: Message[] = [...messages, { role: 'user', content }]
    setMessages(next)
    setDraft('')
    setBusy(true)
    setError(null)
    try {
      const { reply } = await api.tutor({
        examName: EXAM.name,
        question: {
          text: question.text,
          options: question.options.map((o) => o.text),
          correct: question.correct,
          whys: question.options.map((o) => o.why),
        },
        submitted,
        selected,
        messages: next,
      })
      setMessages([...next, { role: 'assistant', content: reply }])
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card tutor">
      <button type="button" className="btn wide" aria-expanded={open} onClick={() => setOpen(!open)}>
        Ask the tutor
      </button>
      {!open && (
        <p className="tutor-note">
          Chat about this question. The tutor gives hints first and only explains the answer after you submit.
        </p>
      )}
      {open && (
        <div className="tutor-chat">
          {messages.length === 0 && (
            <button type="button" className="btn-link left" onClick={() => send('Can you give me a hint without the answer?')}>
              Can you give me a hint without the answer?
            </button>
          )}
          {messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'bubble mine' : 'bubble'}>
              {m.content}
            </div>
          ))}
          {busy && <div className="bubble muted">Thinking...</div>}
          {error && (
            <div className="notice error">
              {error}
              {!submitted && question.tutorHint && (
                <>
                  <br />
                  <b>Saved hint:</b> {question.tutorHint}
                </>
              )}
            </div>
          )}
          <form
            className="tutor-form"
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
          >
            <input
              aria-label="Ask about this question"
              placeholder="Ask about this question"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" className="btn-primary small" disabled={busy || !draft.trim()}>
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
