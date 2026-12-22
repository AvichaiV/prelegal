# Prelegal

A web platform for drafting common legal agreements, starting with an interactive **Mutual Non-Disclosure Agreement (MNDA)** creator powered by [Common Paper](https://commonpaper.com) standard templates.

> **Built with:** This project was created using **Antigravity** with model **Gemini Neon** (Thinking effort: **Medium**).

## What It Does

- **Curated Legal Template Dataset (`templates/` & `catalog.json`):** Contains 12 Markdown legal agreement templates sourced from Common Paper (including Mutual NDA, CSA, DPA, BAA, SLA, PSA, Pilot Agreement, Partnership Agreement, Design Partner Agreement, Software License Agreement, and AI Addendum), indexed in `catalog.json`.
- **Interactive Mutual NDA Creator (`frontend/`):** A Next.js (App Router) + TypeScript + Tailwind CSS web application featuring:
  - **Side-by-side split workspace** with agreement inputs on the left and a live-updating legal paper preview on the right (plus a responsive toggle on mobile).
  - **Complete combined agreement** merging the filled-in Cover Page (Purpose, Effective Date, MNDA Term, Term of Confidentiality, Governing Law & Jurisdiction, optional Modifications, and Party 1 / Party 2 signature block) with the full Common Paper Mutual NDA Standard Terms (Version 1.1).
  - **One-click local downloads** in **PDF (`.pdf`)** (generated client-side with `jsPDF`, including bordered signature tables, pagination, and clickable CC BY 4.0 attribution links) and **Markdown (`.md`)** formats.

## Repository Structure

```text
prelegal/
├── catalog.json          # Manifest of all legal document templates
├── templates/            # Common Paper Markdown templates + CC BY 4.0 LICENSE.txt
└── frontend/             # Next.js App Router + TypeScript + Tailwind CSS app
    ├── src/
    │   ├── app/          # Server Component entry & layout
    │   ├── components/   # SplitPane, ExportToolbar, MndaForm, MndaPreview, MndaWorkspace
    │   ├── domain/mnda/  # Pure TS types, Standard Terms parser, composer, Markdown renderer
    │   ├── lib/templates/# Server-only catalog & template loader
    │   └── services/     # PDF (jsPDF) and Markdown download exporters
    └── e2e/              # Playwright browser E2E tests
```

## Getting Started

### Prerequisites

- **Node.js** 20+ (developed with Node.js 24)
- **npm** 10+

### Install & Run Locally

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
cd frontend
npm run build
npm run start
```

## Tests & Quality Checks

All scripts below are run from the `frontend/` directory:

| Command | Description |
| :--- | :--- |
| `npm run typecheck` | Runs strict TypeScript typechecking (`tsc --noEmit`). |
| `npm run lint` | Runs ESLint (`eslint . --max-warnings=0`) with `eslint-config-next` (Core Web Vitals, React Hooks, a11y, and TypeScript rules). |
| `npm test` | Runs the Vitest unit & React component test suite (15 tests across 4 files). |
| `npm run test:watch` | Runs Vitest in watch mode. |
| `npm run test:e2e` | Builds the app (`pretest:e2e`) and runs Playwright E2E tests in headless Chromium. |

> **First-time E2E setup:** Install the Chromium browser binary once before running `npm run test:e2e`:
> ```bash
> npx playwright install chromium
> ```

### What the Test Suite Covers

- **Parser tests (`src/domain/mnda/__tests__/parser.test.ts`):** Validates parsing of the real `templates/Mutual-NDA.md` (all 11 clauses, 10 `coverpage_link` references, and CC BY 4.0 attribution), plain-text extraction, and `http(s)`-only URL protocol enforcement.
- **Composer & Markdown tests (`src/domain/mnda/__tests__/composer.test.ts`):** Verifies ISO date formatting and invalid calendar date handling, full Cover Page + signature table + Standard Terms composition, Markdown table escaping, per-line placeholder states, and integer year validation.
- **Export & PDF edge-case tests (`src/services/export/__tests__/export.test.ts`):** Tests sanitized filename generation, Unicode/diacritics/control-character normalization (`toPdfSafeText`), valid `%PDF-` output with the CC BY 4.0 URI, and multi-page pagination with long modifications and multi-line signature cells.
- **React component integration tests (`src/components/mnda/__tests__/MndaWorkspace.test.tsx`):** Uses React Testing Library + jsdom to test live form-to-preview updates, radio toggles, upper/lower year clamping on blur, untouched/cancelled/confirmed resets, Markdown & PDF error alerts, and mobile view toggling.
- **Playwright E2E tests (`e2e/mnda.spec.ts`):** Launches the production Next.js server in Chromium to verify end-to-end form entry, live preview rendering, actual `.md` and `.pdf` browser file downloads read from disk, and mobile (`390x844`) pane toggling.

## Licenses

- **Project source code:** [MIT License](LICENSE)
- **Legal document templates (`templates/`):** Sourced from [Common Paper](https://github.com/CommonPaper) and licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (see [templates/LICENSE.txt](templates/LICENSE.txt)).
