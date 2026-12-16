# Adaptive Tutor

A study app for certification exams, starting with Google Cloud Digital Leader.
It tracks accuracy by section and topic, schedules missed questions for spaced
review, and steps down to easier questions when a topic drops under 70%.

## Run it on your computer

You need Node.js 20 or newer (https://nodejs.org).

1. Install the parts the app needs (first time, and after each `git pull`):

   ```bash
   npm install
   ```

2. Start the app:

   ```bash
   npm run dev
   ```

3. Open http://localhost:5173

Press Ctrl+C in the terminal to stop it.

`npm run dev` starts two things together: the app you see in the browser, and a
small backend that saves your progress and talks to Claude.

## Add your Claude API key

Three features use Claude: importing pasted questions, writing step-down sets,
and the "Ask the tutor" chat. Everything else works without a key.

1. Copy the template:

   ```bash
   cp .env.example .env
   ```

2. Open it and paste your key after the equals sign:

   ```bash
   nano .env
   ```

3. Stop the app with Ctrl+C and start it again with `npm run dev`.

The `.env` file is never sent to GitHub. API usage is billed to your Anthropic account.

## How the app decides things

- **Accuracy** counts exam-level answers from quizzes, reviews, and practice exams. Step-down answers are practice and do not count.
- **Readiness score** is section accuracy weighted by each section's share of the exam. Sections with no answers yet are left out.
- **Review** brings a missed question back after 1 day, then 3, then 7. A correct review moves it up one step. A miss sends it back to 1 day.
- **Step-down** opens for a topic that is under 70% after 5 or more answers. Claude writes a short explanation and 3 easier questions from the questions you missed. Passing 2 of 3 steps you back up.
- **Practice exam** uses up to 50 exam-level questions, weighted by section, with a 90 minute timer.

## Where your data lives

- `private/questions.json`: questions you imported and step-down questions Claude wrote.
- `private/state.json`: your answers, review schedule, and step-down progress.

The `private/` folder stays on this computer and is never sent to GitHub.
Delete `private/state.json` to reset your progress.

## What is in this folder

- `src/` is the app (React + TypeScript). `src/screens/` has one file per screen.
- `src/data/` has the exam blueprint (sections, weights, topics) and the list of built-in questions, which is empty.
- `server/` is the small backend. `server/ai.ts` holds everything sent to Claude.
- `design/` is the design spec and handoff notes the app is built to match.
