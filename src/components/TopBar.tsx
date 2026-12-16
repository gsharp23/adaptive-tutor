export default function TopBar() {
  return (
    <header className="topbar">
      <label className="exam-picker">
        <span>Exam</span>
        <select defaultValue="cdl">
          <option value="cdl">Google Cloud Digital Leader</option>
          <option value="soon" disabled>
            More exams coming soon
          </option>
        </select>
      </label>
      <div className="exam-date">Exam date: not set</div>
    </header>
  )
}
