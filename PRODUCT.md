# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Static `index.html` with plain JS and CSS and no build step; `engine.js` is shared with the Node tests. ExcelJS 4.4.0 from a CDN. One Cloudflare Pages Function for the AI relay. Hosted on Cloudflare Pages (see CLAUDE.md).

## Users
Grades 6–8 teachers at a K-12 Catholic school district in Iowa, many with very little tech experience. They build activities on a mix of school laptops or Chromebooks (often during a short, interrupted plan period) and personal laptops at home in the evening. Their job: turn a picture and a set of review questions into a Google Sheet they can assign in Google Classroom, quickly and without asking anyone for help. Students never use this page.

## Product Purpose
Make a self-checking "mystery pixel art" Google Sheet in about 10 minutes instead of hours: import a picture, add or draft questions, test-play it, and download an `.xlsx` to put in Drive. Success means a low-tech teacher finishes one alone on the first try and assigns it.

## Positioning
Free, made by a teacher at their own school, and it drafts questions from the standards a class is actually working on. Unlike store-bought pixel-art sheets, the answers and the picture are scrambled, not just hidden on a tab, so students can't win by unhiding it. The teacher can test-play the activity with the same math the sheet uses before students see it.

## Operating Context
Google Drive, Google Sheets and Google Classroom ("Make a copy for each student"). Used as fun or review work, first around Christmas break. Teachers may be interrupted mid-build, so the draft autosaves in localStorage.

## Capabilities and Constraints
- Exactly 4 steps: Import photo → Add questions → Check questions → Publish.
- Few choices: detail (3 options), colors (6–12), questions (5–20). Avoid adding settings.
- The AI question drafter is optional, and the teacher always reviews its drafts. It drafts **from 1–2 class standards** (a code or pasted wording) and tags each question with its standard. This is a key selling point: review that matches what students are graded on.
- No Google sign-in, no accounts, and no student data ever.
- Answers must be plain ASCII and at most 40 characters (an engine rule).
- The sheet itself is cheat-*resistant*, not cheat-proof. Say this honestly.

## Brand Commitments
- Name: Mystery Pixel (working name).
- A small "Made by Jonathan Langer" credit in the footer only; no self-promotion.
- Must not feel like an AI startup, a children's game, or a district compliance form.
- **Visual direction (chosen 2026-12-16):** the category standard, played straight: a clean, familiar step-by-step web tool. The craft bar is **Google Classroom and Google Forms**: it should sit comfortably beside them in a teacher's day, matching their calm and polish without copying Google's branding.

## Evidence on Hand
- `samples/balloon.png`: an original sample image drawn in code. More samples to come; they must be original or public domain.
- `tests/out/mystery-picture-sample.xlsx`: a real generated sheet.
- No users, quotes or usage numbers yet. Do not invent any.

## Product Principles
1. A first-time teacher finishes without help. When in doubt, remove the option.
2. Show, don't explain. The picture and the sheet are the explanation.
3. The teacher stays in charge: AI drafts, the teacher decides.
4. Honest about limits (cheat-resistant, not cheat-proof; the AI can be wrong).
5. Never lose a teacher's work.

## Accessibility & Inclusion
Usable by non-technical adults on a 1366 px Chromebook screen: large readable text, keyboard reachable, visible focus, and no color-only meaning (region numbers as well as colors).
