import { SCREENS, type ScreenId } from '../screens'

interface Props {
  current: ScreenId
  onNavigate: (id: ScreenId) => void
}

export default function Sidebar({ current, onNavigate }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true" />
        <span>Adaptive Tutor</span>
      </div>
      <nav className="nav" aria-label="Main">
        {SCREENS.map((screen) => (
          <button
            key={screen.id}
            type="button"
            className={screen.id === current ? 'nav-item active' : 'nav-item'}
            aria-current={screen.id === current ? 'page' : undefined}
            onClick={() => onNavigate(screen.id)}
          >
            <span>{screen.label}</span>
            <span className="nav-badge" />
          </button>
        ))}
      </nav>
      <div className="sidebar-note">No study data yet.</div>
    </aside>
  )
}
