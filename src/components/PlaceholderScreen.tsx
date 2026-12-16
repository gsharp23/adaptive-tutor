import type { ScreenInfo } from '../screens'

// A stand-in for a screen that has not been built yet.
export default function PlaceholderScreen({ screen }: { screen: ScreenInfo }) {
  return (
    <div>
      <div className="eyebrow">{screen.label}</div>
      <h1 className="page-title">{screen.label}</h1>
      <div className="card placeholder">
        <p style={{ margin: 0 }}>{screen.summary}</p>
        <p style={{ margin: '8px 0 0' }}>This screen is built in {screen.comingIn}.</p>
      </div>
    </div>
  )
}
