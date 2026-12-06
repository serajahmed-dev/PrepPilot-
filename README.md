# PrepPilot AI

PrepPilot AI is a full-stack technical interview preparation platform built for Computer Science and IT students. It combines role-specific AI mock interviews, a live Monaco coding studio, an interactive animated interviewer avatar, and performance analytics to simulate real technical interview loops.

## Preview

### Login Gateway
Split authentication screen supporting Google OAuth and local email/password sign-in, paired with a reactive interviewer avatar that responds to cursor movement and password entry.

![PrepPilot AI Login Gateway](docs/screenshots/login-gateway.png)

### Command Center Dashboard
Configure your target engineering track, difficulty level, and interview format, monitor your Readiness Index, or generate a fresh AI prompt on demand.

![PrepPilot AI Command Center](docs/screenshots/command-center.png)

### Mock Interview Studio
Live Monaco code editor with built-in JavaScript test checks, Socratic hints, clarifying chat with the interviewer, and structured rubric evaluation.

![PrepPilot AI Mock Interview Studio](docs/screenshots/interview-studio.png)

### Performance Analytics
Track score progression across sessions, inspect your five-dimension rubric competency profile, and review past evaluated loops.

![PrepPilot AI Performance Analytics](docs/screenshots/analytics-dashboard.png)

## Features

- **Dual Authentication**: Sign in with Google OAuth (Firebase Auth + Firestore sync) or register a local account with server-side salted password hashing.
- **Interactive Interviewer Avatar**: Cursor-tracking animated avatar that reacts in real time to your focus, typing, test runs, and AI feedback.
- **Live Coding Studio**: Monaco Editor supporting multiple languages, local JavaScript checks, Socratic hints, and structured AI rubric scoring.
- **Role-Calibrated Tracks**: Practice across Algorithms, Frontend, Backend, Full-Stack, System Design, and Cloud & DevOps at Easy, Medium, or Hard difficulty.
- **Performance Analytics**: Visual score trends, competency breakdown charts, and searchable evaluated session history.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Motion, Monaco Editor, Recharts, Lucide Icons
- **Backend**: Node.js, Express, Google Gemini API (`@google/genai`)
- **Auth & Database**: Firebase Authentication & Cloud Firestore, plus server-side `scrypt` local authentication

## Getting Started

### Prerequisites

- Node.js 20+
- A Gemini API key

### Installation

1. Clone the repository and install dependencies:
   ```bash
   npm install
