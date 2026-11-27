# BreatheBetter AI — Urban Air Quality, Weather & Health Companion

**BreatheBetter AI** is a full-stack, GenAI-powered Urban Air Quality, Atmospheric Weather, and Personal Health Companion built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS v4**, and the **Google Gemini API (`@google/genai`)**.

Designed to help families, commuters, children, older adults, and people with sensitive lungs navigate winter smog, high AQI episodes, and daily pollution swings, BreatheBetter AI pairs a dynamic **liquid-glass atmospheric interface** with practical, household-calibrated action plans that explain **both what to do and why it reduces exposure**.

---

## Key Principles

- **Zero Fabricated Live Data**: Every air-quality reading is transparently badged as **Live** (fetched from Open-Meteo), **Manual Entry** (user-supplied), **Demo Scenario** (clearly labeled simulation), or **Unavailable** (when offline or unresolved).
- **Personalization First**: Guidance adapts to city, household composition (infants, school-age children, elderly, asthma/allergies), daily rhythm, commute mode, outdoor activity level, available indoor equipment, and monthly clean-air budget (including zero-cost routines).
- **Real-Time Atmospheric Context**: The backdrop dynamically adapts to the selected city's local time of day (morning, daytime, dusk, night) and live weather conditions (clear sky, cloud cover, drizzle, heavy rain, wind-slanted precipitation, storm atmosphere).
- **Private & Local-First by Default**: User profiles, daily exposure logs, health check-ins, and mission progress are sanitized and stored locally in browser `localStorage`; all Gemini API calls run exclusively through server-side Next.js API routes.

---

## Screenshots

### 1. First-Visit Interactive Health Greeting
A calm, welcoming first-run check-in that introduces BreatheBetter AI and personalizes your initial health & air-safety baseline.

![Interactive Health Greeting](docs/screenshots/01-interactive-health-greeting.png)

### 2. Main Liquid-Glass Weather & AQI Dashboard
Real-time local AQI, PM2.5/PM10 telemetry, temperature, wind, cloud formation, animated time-of-day sky backdrop, interactive hourly pollution wave chart, and right-rail atmospheric summary cards.

![Liquid-Glass Weather and AQI Dashboard](docs/screenshots/02-dashboard-hero.png)

### 3. Today's Clean-Air Plan, Family Shield & Exposure Insights
Personalized household protection status, pollution exposure indicator, best outdoor time windows, daily clean-air missions, quick actions, and 7-day AQI history with record-break highlights.

![Dashboard Clean-Air Insights and Exposure Tracker](docs/screenshots/03-dashboard-insights-exposure.png)

### 4. Health & Wellness Coach
Daily 1-minute symptom & wellness check-ins, Weekly Health Score (0–100), pollution-to-symptom correlation insights, and a supportive conversational wellness coach aware of local air quality.

![Health and Wellness Coach](docs/screenshots/04-health-wellness-coach.png)

### 5. BreatheBetter AI Personal Assistant
Context-aware air-quality advisor grounded in your live city AQI, household vulnerabilities, indoor setup, and budget—returning clear steps, impact notes, and evidence-backed explanations.

![BreatheBetter AI Assistant](docs/screenshots/05-ai-assistant.png)

### 6. Full 8-Step Liquid-Glass Onboarding Flow
Minimalist one-question-per-screen calibration flow with animated progress bar, large selection cards, **Back / Skip / Continue** controls, and a final personalized profile summary.

![Full 8-Step Onboarding Setup](docs/screenshots/06-onboarding-profile-setup.png)

---

## Features Overview

| Area | Capabilities |
| :--- | :--- |
| **First-Time Experience** | Interactive health greeting on initial visit + full 8-step liquid-glass onboarding flow (Location, Household Type, Household Members, Daily Routine, Commute Method, Outdoor Frequency, Indoor Facilities, Monthly Budget) with summary review and per-field editing. |
| **Live AQI & Atmospheric Weather** | Real-time geocoding, US EPA AQI, PM2.5, PM10, temperature, humidity, wind speed/direction, precipitation, cloud-cover classification, hourly forecast, and 7-day AQI history with peak/cleanest/surge record detection. |
| **Dynamic Weather & Time-of-Day Visuals** | Canvas-driven atmospheric animation (`WeatherBackdropCanvas`) + time-aware sky layers calibrated to the target city's actual local clock—showing bright sunlit skies for morning cities and rain/wind physics during storms. |
| **Clean-Air Insights Deck** | Personalized clean-air greeting, Today's Clean-Air Plan, Family Shield household alert level, Best Time to Go Outside window finder, Today's Clean Air Mission, quick-action shortcuts, and explicit data-source badge. |
| **Pollution Exposure Tracker** | Log daily outdoor walks, commutes, and activities with duration and mask usage; tracks daily exposure scores, indoor vs. outdoor breakdown, and conservative diminishing-returns exposure reduction estimates. |
| **Health & Wellness Coach** | Daily symptom, energy, sleep, and breathing check-ins; rolling Weekly Health Score; AQI-to-symptom correlation analysis; and a dedicated server-side AI wellness coach (`/api/health-coach`). |
| **AI Assistant & Daily Routine Planner** | Context-injected Gemini chat (`/api/assistant`) and adaptive morning/afternoon/evening schedule generator (`/api/plan`) with zero-cost and budget-conscious recommendations. |
| **Indoor Air, Sustainability & Community** | Ventilation open/close advisor, realistic guidance on HEPA filtration vs. houseplants, smog-safe sustainable commute alternatives, community clean-air challenges, and local neighborhood tips. |

---

## How It Works & Application Workflows

### 1. System Architecture Flow

```mermaid
flowchart LR
    U[User Browser] --> UI[Next.js 15 App Router UI]
    UI <--> LS[(Browser localStorage\nProfile · Logs · Check-ins)]
    UI --> ENG[Pure Deterministic Engines\nlib/aqi-engine · lib/weather-atmosphere\nlib/dashboard-insights · lib/exposure-tracker\nlib/health-wellness]

    UI -->|GET /api/aqi?city=...| API_AQI[API: /api/aqi]
    API_AQI --> OM_GEO[Open-Meteo Geocoding API]
    API_AQI --> OM_AQ[Open-Meteo Air Quality API]
    API_AQI --> OM_WX[Open-Meteo Weather Forecast API]

    UI -->|POST /api/assistant| API_AI[API: /api/assistant]
    UI -->|POST /api/plan| API_PLAN[API: /api/plan]
    UI -->|POST /api/health-coach| API_HC[API: /api/health-coach]

    API_AI --> GEM[Google Gemini API\n@google/genai Server SDK]
    API_PLAN --> GEM
    API_HC --> GEM
```

### 2. End-to-End User Workflow

```mermaid
sequenceDiagram
    actor User
    participant App as BreatheBetterApp
    participant Storage as localStorage
    participant AQI as /api/aqi (Open-Meteo)
    participant AI as /api/assistant · /api/plan · /api/health-coach

    User->>App: Opens app for the first time
    App->>Storage: Load saved profile & wellness state
    Storage-->>App: Empty (first visit)
    App-->>User: Render Interactive Health Greeting (or 8-Step Onboarding)
    User->>App: Enters city, household details, budget & wellness baseline
    App->>Storage: Sanitize & persist profile locally
    App->>AQI: Fetch live AQI, weather, hourly forecast & 7-day history
    AQI-->>App: Return live telemetry + record-break analysis
    App-->>User: Render Liquid-Glass Dashboard, Family Shield & Clean-Air Plan

    opt User asks AI, generates plan, or chats with Health Coach
        User->>App: Submits question / routine focus / daily check-in
        App->>AI: POST prompt + household profile + current AQI context
        AI-->>App: Structured personalized guidance + impact explanation
        App-->>User: Display tailored response & actionable checklist
    end
```

### 3. Core Workflow Details

1. **Onboarding & Profile Calibration (`lib/onboarding-profile.ts`)**
   - Sanitizes user city input and validates all enum fields before persisting to `localStorage`.
   - Automatically syncs selected `householdMembers` (infants, school-age children, older adults, sensitive lungs) into `profile.concerns` so **Family Shield**, **Best Time to Go Outside**, and **AI prompts** immediately enforce stricter health thresholds.
   - Returning users can re-open the full 8-step onboarding flow anytime from **Household Preferences → Re-run Onboarding**, pre-filled with their saved answers.

2. **Live Air Quality, Weather & History Pipeline (`app/api/aqi/route.ts` + `lib/aqi-history.ts`)**
   - Resolves city names (or `lat`/`lon` coordinates) via Open-Meteo Geocoding.
   - Fetches real-time and 7-day historical PM2.5, PM10, US AQI, temperature, wind speed/bearing, precipitation, cloud cover, and city-local timestamps in parallel.
   - Runs `analyzeAqiHistory()` to detect notable patterns such as **7-day peak record breaks**, **cleanest air windows**, and **rapid AQI surges**.
   - If the network or upstream feed is unreachable, the UI clearly switches to `Unavailable` status and offers **Manual AQI Entry** or clearly labeled **Demo Scenarios** via `LocationAqiModal`.

3. **Atmospheric Rendering Engine (`lib/weather-atmosphere.ts` + `components/WeatherBackdropCanvas.tsx`)**
   - Computes local solar phase (`morning`, `day`, `dusk`, `night`) from the selected city's local timestamp—not the viewer's device clock.
   - Maps WMO weather codes, precipitation, cloud cover, and wind speed into layered sky backdrops and animated canvas effects (sun glow, cloud drift, raindrop streaks angled by wind velocity, haze density).

4. **Deterministic Clean-Air & Health Intelligence (`lib/*.ts`)**
   - **`lib/aqi-engine.ts`**: Classifies EPA AQI bands, determines safe outdoor time windows, evaluates window open/close ventilation decisions, and computes conservative exposure reduction percentages (capped realistically).
   - **`lib/dashboard-insights.ts`**: Produces the personalized greeting, Family Shield risk tier, exposure indicator, daily mission, and data-status badge.
   - **`lib/exposure-tracker.ts`**: Computes daily exposure totals and activity-by-activity impact from logged trips/walks.
   - **`lib/health-wellness.ts`**: Aggregates 7-day symptom & wellness check-ins into a Weekly Health Score and detects correlations between elevated AQI days and respiratory/fatigue symptoms.

5. **Server-Side GenAI Proxy Routes (`app/api/*/route.ts`)**
   - All Gemini calls run strictly on the server using `process.env.GEMINI_API_KEY` (never exposed to client bundles).
   - Every AI prompt injects the user's current AQI, household profile, indoor setup, and budget constraints so responses remain practical and grounded.

---

## Project Structure

```text
.
├── app/
│   ├── api/
│   │   ├── aqi/route.ts               # Open-Meteo geocoding, live AQI, weather & 7-day history
│   │   ├── assistant/route.ts         # Server-side Gemini Air Quality Assistant endpoint
│   │   ├── health-coach/route.ts      # Server-side Gemini Health & Wellness Coach endpoint
│   │   └── plan/route.ts              # Server-side Gemini Adaptive Daily Routine endpoint
│   ├── globals.css                    # Tailwind CSS v4 & liquid-glass visual tokens
│   ├── layout.tsx                     # Root layout, fonts (Inter & Inter Tight) & metadata
│   └── page.tsx                       # App entry point (Suspense + BreatheBetterApp)
├── components/
│   ├── AppShell.tsx                   # Atmospheric liquid-glass frame & 7-tab sidebar
│   ├── AssistantView.tsx              # Conversational AI Personal Assistant
│   ├── BreatheBetterApp.tsx           # Root client state orchestrator & persistence
│   ├── CommunityView.tsx              # Clean-air challenges & neighborhood tips
│   ├── DashboardInsightsDeck.tsx      # Clean-Air Plan, Family Shield, Missions & Quick Actions
│   ├── DashboardView.tsx              # Primary weather/AQI hero, wave chart & insights host
│   ├── ExtensionErrorGuard.tsx        # Isolates third-party browser extension script errors
│   ├── HealthCompanionView.tsx        # Daily check-in, Weekly Health Score & Wellness Coach
│   ├── IndoorAirView.tsx              # Ventilation advisor & indoor filtration guide
│   ├── InteractiveHealthGreeting.tsx  # First-visit interactive welcome & wellness check-in
│   ├── LocationAqiModal.tsx           # Live city search, manual AQI entry & Demo Scenarios
│   ├── OnboardingFlow.tsx             # Full-screen 8-step setup + personalized summary
│   ├── PollutionExposureTracker.tsx   # Daily outdoor/commute exposure logger & breakdown
│   ├── ProfileModal.tsx               # Household preferences editor & Re-run Onboarding
│   ├── RoutinePlannerView.tsx         # Adaptive morning/afternoon/evening daily plan
│   ├── SustainableView.tsx            # Smog-aware low-emission commute & lifestyle guide
│   └── WeatherBackdropCanvas.tsx      # Dynamic weather & wind physics canvas animation
├── docs/
│   └── screenshots/                   # Real application screenshots embedded in README
├── lib/
│   ├── aqi-engine.ts                  # EPA classification, outdoor windows & exposure math
│   ├── aqi-history.ts                 # 7-day & hourly AQI history and record-break detector
│   ├── dashboard-insights.ts          # Greeting, Family Shield, exposure score & missions
│   ├── exposure-tracker.ts            # Activity exposure calculations & starter sample logs
│   ├── extension-error-guard.ts       # Filter for browser-extension-only uncaught errors
│   ├── gemini.ts                      # Shared server-side @google/genai client wrapper
│   ├── health-wellness.ts             # Weekly Health Score & AQI-symptom correlation engine
│   ├── onboarding-profile.ts          # Profile sanitization & onboarding summary builder
│   ├── storage.ts                     # Safe localStorage persistence helpers
│   ├── types.ts                       # Shared TypeScript interfaces & domain types
│   ├── weather-atmosphere.ts          # Local time-of-day & weather scene derivation
│   └── *.test.ts                      # Unit test suites (node:test)
├── .env.example                       # Environment variable template
├── next.config.ts                     # Next.js configuration
├── package.json                       # Dependencies & npm scripts
└── README.md                          # Project documentation
```

---

## Tech Stack

- **Framework**: Next.js 15 (App Router) & React 19
- **Language**: TypeScript 5.9
- **Styling & Animation**: Tailwind CSS v4, `motion` (`motion/react`), `lucide-react`
- **AI SDK**: `@google/genai` (server-side Gemini API integration)
- **Live Environmental Data**: Open-Meteo Geocoding, Air Quality & Weather Forecast APIs (no API key required)
- **Testing & Linting**: Node built-in test runner (`node:test`) via `tsx`, ESLint 9 (`eslint-config-next`)

---

## How to Run Locally

### Prerequisites

- **Node.js 20+** and **npm** (or `bun`)
- A **Google Gemini API key** (required for AI Assistant, AI Daily Routine regeneration, and AI Health Coach; live AQI/weather monitoring and deterministic recommendations still work without it)

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd <repo-directory>
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` and set your Gemini API key:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
# Required for server-side Gemini AI endpoints (/api/assistant, /api/plan, /api/health-coach)
GEMINI_API_KEY="your_gemini_api_key_here"

# Optional base URL where the app is hosted
APP_URL="http://localhost:3000"
```

> **Security Note**: Never prefix `GEMINI_API_KEY` with `NEXT_PUBLIC_`. It is read strictly on the server inside `app/api/*` route handlers.

### 4. Start the Development Server

```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

- **First-time flow**: Visit `http://localhost:3000` to experience the interactive greeting and onboarding setup.
- **Direct dashboard shortcut**: Visit `http://localhost:3000/?autostart=1` to jump directly into the main dashboard with default settings.

### 5. Build & Run for Production

```bash
npm run build
npm start
```

### 6. Run Unit Tests & Linting

Run all pure-logic unit tests (AQI engine, weather atmosphere, dashboard insights, exposure tracker, health wellness, onboarding profile, and extension error guard):

```bash
npx tsx --test lib/aqi-engine.test.ts lib/weather-atmosphere.test.ts lib/dashboard-insights.test.ts lib/exposure-tracker.test.ts lib/health-wellness.test.ts lib/onboarding-profile.test.ts lib/extension-error-guard.test.ts
```

Run ESLint checks:

```bash
npm run lint
```

---

## Privacy & Health Disclaimer

- **Local Storage**: Household preferences, completed missions, exposure logs, and wellness check-ins are stored locally in your browser. No user account or external database is required.
- **Informational Wellness Guidance**: BreatheBetter AI provides general environmental health and air-quality guidance for everyday planning. It is not a medical device and does not replace professional medical advice—always consult a qualified healthcare provider for asthma, respiratory, or cardiovascular conditions.
