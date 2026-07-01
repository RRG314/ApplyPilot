# ApplyPilot

ApplyPilot is a standalone Chrome extension for candidate-owned job application autofill.

It keeps profile data local, scans job application pages, proposes deterministic field matches, lets the user review every suggestion, remembers corrected mappings for a site, and fills only approved fields. It never auto-submits an application.

## Core workflow

1. Build or import a structured candidate profile in the options page.
2. Open a job application page.
3. Scan the page from the popup.
4. Review proposed field matches, values, and risk levels.
5. Adjust any mapping, save local corrections, and approve the fields you want.
6. Fill approved fields only.

## What works now

- Local-first profile storage in `chrome.storage.local`
- Structured profile editor with work history, education, certifications, projects, references, and saved answers
- Deterministic resume import from:
  - PDF with text layer
  - DOCX
  - TXT / Markdown
  - HTML
  - RTF
  - ApplyPilot JSON
- Generic form scanning for:
  - text, email, tel, url, number, date
  - textarea
  - select
  - radio groups
  - checkbox groups
  - contenteditable fields
  - file inputs as read-only detected fields
- Mapping engine with confidence scoring and risk classification
- Local correction memory by host + normalized field label
- Review-first popup with:
  - detected site status
  - platform detection
  - risk badges
  - manual mapping control
  - editable suggested values
  - safe-field bulk approval
- Fill service for standard inputs, textarea, select, radio, checkbox, and contenteditable
- Greenhouse and Lever detection plus a generic adapter fallback
- Common multilingual label matching for English, Spanish, French, German, and Portuguese
- Stub detection for Workday, iCIMS, Taleo, Ashby, SmartRecruiters, JazzHR, Teamtailor, and Recruitee
- Fixture-backed tests for scanning, mapping, correction override, and fill behavior
- Browser-runtime smoke coverage that loads the built extension and verifies real scan/fill behavior on fixture pages

## Safety boundaries

ApplyPilot does **not**:

- auto-submit applications
- click Apply, Submit, Next, or Upload
- bypass CAPTCHAs, paywalls, or access controls
- invent work history, credentials, or answers
- send profile data to any backend by default
- fill demographic, salary, legal, or reference fields by default

## Privacy model

- Profile data is stored locally in the user’s Chrome profile.
- No analytics are enabled by default.
- No external network calls are required for the core product.
- Sensitive demographic fields are optional and remain off unless the user enables that category and then approves the individual fill.
- Local correction memory improves matching for the current site without sending field data anywhere.

Read more in [PRIVACY.md](./PRIVACY.md).

## Supported resume import formats

- `.pdf` with text layer
- `.docx`
- `.txt`
- `.md`
- `.html`
- `.rtf`
- `.json` exported from ApplyPilot

Limitations:

- scanned-image PDFs still need OCR
- legacy `.doc` files still need conversion

## Local development

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
```

Additional verification:

```bash
npm run test:runtime
```

Optional real-file resume verification:

```bash
APPLYPILOT_RESUME_FIXTURE="/absolute/path/to/resume.pdf" npm run test:resume-fixture
```

## Load unpacked in Chrome

1. Run `npm run build`
2. Open `chrome://extensions`
3. Enable Developer mode
4. Click `Load unpacked`
5. Select `applypilot-extension/dist`

## Package for Chrome Web Store upload

```bash
npm run package
```

This creates:

- `applypilot-extension/releases/applypilot-chrome-extension.zip`

See [docs/CHROME_WEB_STORE.md](./docs/CHROME_WEB_STORE.md) for submission notes.

## Legal and support

- Privacy: [PRIVACY.md](./PRIVACY.md)
- Terms: [TERMS.md](./TERMS.md)
- Support: [sreid1118@gmail.com](mailto:sreid1118@gmail.com)

## Test fixtures

Fixture pages live in `fixtures/` and cover:

- basic forms
- multi-section forms
- selects, radios, and checkboxes
- Greenhouse-like forms
- Lever-like forms
- Workday-like forms
- demographic high-risk questions
- ambiguous labels

Open a fixture in Chrome, scan it with ApplyPilot, and review the matches.

## Architecture

### Main surfaces

- `src/popup` - review and fill workflow
- `src/options` - local profile editor and imports
- `src/background` - active-tab orchestration
- `src/content` - field scanning and filling on application pages

### Core services

- `src/services/field-detection.ts`
- `src/services/mapping.ts`
- `src/services/fill.ts`
- `src/services/resume-import.ts`
- `src/services/resume-file-import.ts`
- `src/services/corrections.ts`
- `src/services/risk.ts`
- `src/services/storage.ts`

### ATS adapters

Adapters live in `src/adapters`.

- Meaningful detection now:
  - Generic
  - Greenhouse
  - Lever
- Detection stubs:
  - Workday
  - iCIMS
  - Taleo
  - Ashby
  - SmartRecruiters
  - JazzHR
  - Teamtailor
  - Recruitee

## Known limitations

- Local storage is not encrypted at rest beyond the browser profile’s own device security.
- Multi-step ATS flows still depend on rescanning each page step.
- File uploads remain manual by design.
- OCR for image-based resumes is not included in the local-first core.
- Some custom rich text editors may still need deeper site-specific handling.

## Relationship to ProfOS

ApplyPilot is designed to work on its own.

It can also import structured profile JSON exported from the ProfOS platform so candidates do not have to rebuild the same professional data twice.

## Roadmap

- deeper ATS adapters
- optional encrypted sync
- optional OCR/import service for scanned resumes
- saved answer libraries with better tagging
- Firefox support
- stronger contenteditable and multi-step workflow coverage
- optional AI helper for open-ended questions, still behind explicit user review
