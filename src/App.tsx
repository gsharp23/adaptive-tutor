import PlanBar from './components/PlanBar'
import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import Dashboard from './screens/Dashboard'
import Home from './screens/Home'
import PracticeExam from './screens/PracticeExam'
import ProductDrill from './screens/ProductDrill'
import QuestionBank from './screens/QuestionBank'
import Quiz from './screens/Quiz'
import Repetition from './screens/Repetition'
import Review from './screens/Review'
import StepDown from './screens/StepDown'
import { useStore } from './store'

export default function App() {
  const { screen, loading, loadError, quizRun } = useStore()

  if (loading) return <div className="boot">Loading your study history...</div>
  if (loadError) {
    return (
      <div className="boot">
        <div className="card center-card">
          <h1 className="page-title small">The app could not start</h1>
          <p>{loadError}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="shell">
      <Sidebar />
      <main className="main">
        <TopBar />
        <PlanBar />
        <div className="content">
          {screen === 'home' && <Home />}
          {screen === 'dashboard' && <Dashboard />}
          {/* The quiz stays loaded while hidden, so a quiz in progress survives switching screens. */}
          <div hidden={screen !== 'quiz'}>
            <Quiz key={quizRun} />
          </div>
          {screen === 'review' && <Review />}
          {screen === 'stepdown' && <StepDown />}
          {/* So does a repetition stack. */}
          <div hidden={screen !== 'repeat'}>
            <Repetition />
          </div>
          {/* The product drill also stays loaded while hidden, so a set in progress is not lost. */}
          <div hidden={screen !== 'drill'}>
            <ProductDrill />
          </div>
          {screen === 'exam' && <PracticeExam />}
          {screen === 'bank' && <QuestionBank />}
        </div>
      </main>
    </div>
  )
}
