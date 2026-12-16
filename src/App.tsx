import { useState } from 'react'
import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import PlaceholderScreen from './components/PlaceholderScreen'
import { SCREENS, type ScreenId } from './screens'

export default function App() {
  const [current, setCurrent] = useState<ScreenId>('dashboard')
  const screen = SCREENS.find((s) => s.id === current) ?? SCREENS[0]

  return (
    <div className="shell">
      <Sidebar current={current} onNavigate={setCurrent} />
      <main className="main">
        <TopBar />
        <div className="content">
          <PlaceholderScreen screen={screen} />
        </div>
      </main>
    </div>
  )
}
