import { statusFor } from '../lib/status'

interface Props {
  name: React.ReactNode
  /** Whole-number percent, or null when there are no answers yet. */
  percent: number | null
  /** Show the black marker at the 70% step-down line. */
  marker?: boolean
}

/** One labeled accuracy bar, used for sections on the dashboard and in results. */
export default function Bar({ name, percent, marker = false }: Props) {
  const status = statusFor(percent)
  return (
    <div>
      <div className="bar-head">
        <span>{name}</span>
        <span className="nowrap">
          <b>{percent === null ? 'No answers' : `${percent}%`}</b>{' '}
          {percent !== null && <span style={{ color: status.fg, fontWeight: 600 }}>· {status.label}</span>}
        </span>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${percent ?? 0}%`, background: status.bar }} />
        {marker && <div className="bar-marker" />}
      </div>
    </div>
  )
}
