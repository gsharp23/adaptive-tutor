# Adaptive Tutor App: Handoff to Claude Code

## What this is

A study app for the **Google Cloud Digital Leader** exam (more exams later). It tracks accuracy by section and topic, schedules missed questions for spaced review, and "steps down" to a plain-language explanation plus easier questions when a topic drops under 70%.

The full clickable design is in `design/adaptive-tutor-design-reference.html`. It is a Claude Design file (`.dc.html` format), so it will not run on its own. Treat it as the spec: copy the layout, text, colors, and behavior. All numbers in it are sample data.

## How to work with me

- I am a project manager, not a coder. Explain each step in plain language.
- Go step by step, with a check I can run at each checkpoint before moving on.
- Give me complete files, not partial snippets.
- Use `nano` for edits I make by hand, not heredoc `cat` commands.
- Ask me before any big decision (stack, database, hosting, paid services).

## Screens (from the design)

Left sidebar nav: Dashboard, Quiz, Review (badge: due count), Step-down (badge: active count), Practice exam, Question bank. Top bar: exam picker (only CDL enabled) and exam date.

1. **Dashboard**
   - Buttons: Start 10-question quiz, Review N due questions, Start practice exam.
   - Stat cards: Readiness score (accuracy weighted by section exam weight, goal 80%), Questions answered, Due for review today, Sections on track (at 80% or higher).
   - Accuracy by section: bars with a black marker at 70%.
   - Focus now: topics under 70%, sorted lowest first, with step-down status (Not started / In progress / Stepping back up) and a button.
   - Topic map: 18 topic tiles colored by status.
   - Review schedule: due today / in 3 days / in 7 days.
   - Why I miss questions: counts for Did not know / Guess / Careless.

2. **Quiz** (10 questions)
   - Progress bar, "Question X of 10". Topic is hidden until you answer.
   - Choose one or Choose two questions.
   - Must pick a confidence level (Confident / Educated guess / Guess) before Submit.
   - After submit: correct/incorrect marking, a "why" explanation under every option, and a source link to Google Cloud docs.
   - If missed: must tag a reason. Did not know or Guess offers a step-down. Careless sends it to review tomorrow.
   - Side panel: "Ask the tutor" chat. Gives hints before submit, full explanation only after.
   - Results: overall score, score by section, missed questions go to review, topics under 70% go to step-down.

3. **Review** (spaced repetition)
   - Queue of due questions with their current interval.
   - Intervals: 1 day, then 3, then 7. Correct moves up one step (7 stays at 7). Missed resets to 1 day.
   - Empty state: "Nothing due today" with next review date.

4. **Step-down** (3 steps)
   - Step 1: plain-language explanation of the topic.
   - Step 2: 3 easier questions, checked one at a time.
   - Step 3: Stepping back up. Passing 2 of 3 returns the topic to exam-level questions. Fewer than 2 means another short easier set. The original missed question returns in review tomorrow.

5. **Practice exam**
   - Start screen: 50 questions, 90 minutes, no feedback until submit, section weights listed.
   - Running: countdown timer (turns red under 10 min), flag for review, Previous/Next, 50-cell question grid (answered, flagged, current).
   - Results: score, pass estimate (80% or higher = Likely pass, 70 to 79 = Borderline, under 70 = Not ready yet), note that Google does not publish a passing score, score by section, missed questions added to review.

6. **Question bank**
   - Search by text, ID, or topic. Filters: section, topic, difficulty (1 to 3), type (Exam level / Step-down), status (Active / Retired / both).
   - Each row: ID, type, difficulty, status, text, section, topic, my accuracy, last attempted. View full question. Retire / Restore.
   - Step-down questions link to the exam question that triggered them.
   - Retired questions are hidden from quizzes but keep their history.

## Data model (starting point)

- **Exam**: id, name, exam date.
- **Section**: name, exam weight %.
  CDL sections: Digital Transformation 17, Data Transformation 16, Artificial Intelligence 16, Infrastructure and App Modernization 17, Trust and Security 17, Cloud Operations 17.
- **Topic**: name, section (18 topics, listed in the design file).
- **Question**: id (`Q-0142` for exam level, `S-0142a` for step-down), section, topic, difficulty 1 to 3, type, parent question id (step-down only), text, options, correct option(s), per-option explanation, source title + URL, tutor hint, status (active/retired).
- **Attempt**: question, selected options, confidence, correct or not, miss reason, timestamp, mode (quiz / review / step-down / exam).
- **Review item**: question, interval (1, 3, 7), next due date.
- **Step-down progress**: topic, step (1 to 3), easier questions passed.

Status thresholds used everywhere: green 80%+ (On track), yellow 70 to 79% (Close), red under 70% (Needs work).

## Design tokens

- Fonts: Instrument Sans (UI), IBM Plex Mono (IDs, timer, option letters).
- Page background `#f4f3ef`, cards `#fff` with `#e6e4de` border, text `#1f1e1b`, muted text `#6d6a62`.
- Accent blue `oklch(0.48 0.12 245)`, accent tint `oklch(0.96 0.025 245)`.
- Status colors are defined in the `ST()` function in the design file's script.
- Buttons at least 44px tall. Real `<button>` and `<label>` elements for accessibility.

## Suggested build order

Propose a stack to me first and explain the tradeoffs. My suggestion to start from: React + TypeScript with Vite, data saved in the browser at first, so there is no server to run.

1. Project setup, sidebar, top bar, empty screens. Checkpoint: app runs locally and nav switches screens.
2. Question data file with the 5 sample questions from the design, plus the step-down set. Checkpoint: Question bank lists and filters them.
3. Quiz flow with confidence, miss reasons, results. Checkpoint: finish a quiz and see results by section.
4. Saving attempts and dashboard numbers from real attempts. Checkpoint: numbers change after a quiz and survive a page reload.
5. Review queue with 1 / 3 / 7 day intervals. Checkpoint: a missed question shows up as due.
6. Step-down flow. Checkpoint: a "Did not know" miss opens the right topic's step-down.
7. Practice exam with timer, flags, and results.
8. Ask the tutor (Claude API). Needs a small backend so the API key is never in the browser. Ask me before adding this.

## Open questions for me

- Where does the full question bank come from (write my own, generate with Claude and review, or import)?
- Just me, or other users with logins later?
- Where to host it later (local only, AWS, other)?
- Is the readiness score formula (section accuracy weighted by exam weight) what I want?
