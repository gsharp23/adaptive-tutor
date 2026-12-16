import { SCREENS } from '../screens'
import { useStore } from '../store'

export default function Sidebar() {
  const { screen, go, stats, saveError } = useStore()
  const badges: Record<string, number> = {
    review: stats.dueToday.length,
    stepdown: stats.focus.length,
  }

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true" />
        <span>Adaptive Tutor</span>
      </div>
      <nav className="nav" aria-label="Main">
        {SCREENS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === screen ? 'nav-item active' : 'nav-item'}
            aria-current={item.id === screen ? 'page' : undefined}
            onClick={() => go(item.id)}
          >
            <span>{item.label}</span>
            <span className="nav-badge">{badges[item.id] ? badges[item.id] : ''}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-note">
        {saveError ? (
          <span className="error-text">Not saved: {saveError}</span>
        ) : (
          'Your progress is saved on this computer.'
        )}
      </div>
    </aside>
  )
}
