# Mystery Pixel Builder: project plan and handoff

This file holds the plan for this project. Claude Code reads a file named `CLAUDE.md` in the project folder automatically, so every session starts with this context.

## What we're building

A free, public web page where a teacher builds a **self-checking "mystery pixel art" Google Sheet** for students:

1. **Import photo.** The teacher uploads any image. It becomes a pixel grid.
2. **Add questions.** The teacher types questions and answers, or has AI draft them.
3. **Check questions.** The teacher previews the picture and test-plays the activity.
4. **Publish.** The teacher downloads an `.xlsx` file, drops it into Google Drive, and assigns it in Google Classroom with "Make a copy for each student."

When students type correct answers, sections of the hidden picture fill in with color. Wrong answers reveal nothing.

**Owner:** Jonathan Langer, a middle school CS teacher at a K-12 Catholic school district in Iowa.
**Audience:** teachers at his school, **grades 6–8**, some with very little tech experience. Simplicity beats features.
**Goal:** share it with staff before Christmas break as fun or review work. It's also a portfolio piece ("built and shared with teachers across the school").

## Decisions already made

| Decision | Choice | Why |
|---|---|---|
| Visibility | Public and free | Shared with the school; portfolio evidence |
| Hosting | **Cloudflare Pages**, neutral address like `mystery-pixel.pages.dev` | Not on jonathanlanger.com, so it doesn't feel self-promotional. A small "Made by Jonathan Langer" credit goes in the footer. The AI relay lives in the same project. |
| Code repo | New **public** GitHub repo `jonathanmlanger/mystery-pixel`, connected to Cloudflare Pages | Auto-deploys on push, and the repo is portfolio evidence |
| Saving to Drive | **No Google sign-in (no OAuth).** Download an `.xlsx` with simple "put it in Drive" steps | OAuth needs a Google Cloud setup and may be blocked by the district. Possible later. |
| Student format | Google Sheet | School uses Google Classroom; "make a copy for each student" just works |
| AI question writer | Yes, cheap and small model, **the teacher always reviews** before building | Jonathan has an Anthropic API key. Low traffic expected. |
| Grades | 6–8 | Sets AI reading level and default question counts |
| Student data | None ever enters the tool | Only teacher content. Students never touch AI. Good for district privacy. |

## Teacher flow (keep it to these 4 steps)

### 1. Import photo
- Upload with drag-and-drop or a file picker. Also offer 3–4 built-in sample images so a teacher can try it instantly.
- **Detail:** Simple (24 wide), Medium (32, default), Detailed (40). Height follows the image's shape, capped at 40.
- **Colors:** 6–12, default 8. Use k-means or median-cut quantizing in a `<canvas>`.
- Show a live pixelated preview.

### 2. Add questions
- An editable list with question text, the answer, and up to 2 optional "also accept" answers.
- 5–20 questions; the default target is 10–15.
- A **"Draft questions from a standard"** panel (plain label, no sparkle emoji; see Design direction) with topic (required), **1–2 standards** (a code like `7.RP.A.2` / `MS-PS1-2`, or the pasted wording; pasting works best), optional notes, and number of questions. The drafts land in the editable list, never straight into a sheet. **Each drafted question is tagged with the standard it covers.** This is a key selling point for teachers.
- **"Paste from a sheet"** (added 2026-12-16): the teacher copies rows from Google Sheets, Excel or a Docs table (Question · Answer · Also accept · Also accept) and pastes them. The page reads the tab-separated cells, including cells with line breaks, skips a header row and a 1-2-3 numbering column, previews the first 2 rows, and caps at the room left under 20. Nothing is uploaded. A Quizlet export (term, tab, definition) should work the same way but hasn't been tested yet.
- Inline warnings: empty answer, duplicate answer, answer over 40 characters, answer with characters outside plain ASCII (see the risks section), and long or ambiguous answers ("Short, exact answers work best: one word or a number").

### 3. Check questions
- Show the picture split into one region per question, with region numbers overlaid.
- **Practice mode:** the teacher types answers and watches regions reveal, using the *same* fingerprint math as the sheet. This catches typos before students do.
- Show a summary: "12 questions, 32×32 picture, 8 colors."

### 4. Publish
- Fields for the activity title (shown at the top of the sheet), an optional short instruction line, and an optional standards line (e.g. "Practices: 7.RP.A.2"), prefilled from the drafting panel.
- A big **Download my activity** button that saves the `.xlsx`.
- Then 3 plain steps with tiny screenshots or illustrations:
  1. Open Google Drive and drag the file in, or use **New → File upload**.
  2. Double-click it, then **File → Save as Google Sheets**.
  3. In Google Classroom, attach that Sheet and choose **Make a copy for each student**.
- Autosave the teacher's draft in `localStorage` (wrapped in try/catch) so a refresh doesn't lose their work.

## How the sheet works, and how it resists cheating

When a student has their own copy of a Sheet, they can see everything in it: hidden tabs, formulas, conditional-formatting rules. Most TPT products just hide the answers on a hidden tab. This design stores **no answers and no readable picture** in the file.

### Answer fingerprints
- Normalize what the student typed with `s = LOWER(TRIM(answer))`. TRIM also collapses internal runs of spaces. JavaScript has to match exactly: lowercase, collapse runs of spaces to one, strip leading and trailing spaces.
- Pad to 40 characters with spaces and take each character's code: `CODE(MID(s & REPT(" ",40), {1,2,...,40}, 1))`.
- **H1** (the check) = `MOD(SUMPRODUCT(codes, {w1_1..w1_40}), P1)`
- **H2** (the key) = `MOD(SUMPRODUCT(codes, {w2_1..w2_40}), P2)`
- Use random integer weights per sheet, from `crypto.getRandomValues`. Use primes P1 and P2 around 1,000,003.
- The sheet stores the target H1 for each accepted answer, **never the answer itself.**

### Scrambled picture
- Each region (question) gets a random secret key **K**.
- For each accepted answer variant `v`, store `d_v = MOD(K − H2(v), P2)`.
- On the hidden helper sheet, the key is computed as `IF(H1 = t1, MOD(H2 + d1, P2), IF(H1 = t2, MOD(H2 + d2, P2), ""))`. It equals K only when the typed answer is right. Because H2 is never stored, K can't be read from the file.
- Each pixel cell holds `=IF(key="", "", MOD(enc − MOD(key * m, P2), n) + 1)`, where:
  - `n` is the number of colors,
  - `m` is a random multiplier per pixel,
  - `enc = MOD(color + MOD(K * m, P2), n)`, computed in JS at build time.
- Wrong or blank answer: the cell stays empty. Right answer: the cell shows the color number 1..n.
- **Conditional formatting** maps each value 1..n to a fill and font color. That reveals only the palette, not the layout. Use the custom number format `;;;` so the numbers never show.

**What to say honestly:** this is cheat-*resistant*, not cheat-proof. Someone who writes a script could brute-force it. A student poking around the sheet finds only numbers.

### Regions
- Split the picture into one blob per question using a **Voronoi** split: pick N spread-out seed points and assign each pixel to the nearest seed. Each answer then reveals a chunk, which is more satisfying than random pixels.
- Show the same regions in the Check step preview.

### Sheet layout (one visible tab, plus a hidden helper tab)
- **Visible tab "Mystery Picture":**
  - Title in row 1, instructions in row 2, headers in row 3 (`#`, `Question`, `Your answer`, `Check`).
  - Each question takes **2–4 merged rows** (more when there are few questions and a tall picture), so every row stays one pixel tall and the picture squares stay square.
  - Answer cells use the plain-text number format (`@`), so "3.50" or "1/2" isn't turned into a number or a date.
  - Answer cells are highlighted yellow.
  - The Check column shows `✓` or `✗ try again`.
  - Show "Correct: x / n" below the questions, then a 🎉 message when everything is right.
  - The picture grid starts at column G. Squares are 10–16 px, sized so the picture stays under ~420 px tall (it fits a Chromebook). Google Sheets turns a column width `w` into `floor(7w − 1)` px and row points into `pt × 4/3` px; the engine uses this so the squares come out square. In Excel desktop they look slightly wide, which is fine. Blank cells are light gray with thin white borders, so the grid is visible before any answers.
  - The total width needs to fit a 1366 px Chromebook screen.
- **Hidden tab "k":** one row per question with the normalized text, H1, H2 and key formulas. Mark it hidden (or "veryHidden" in ExcelJS).

## Design direction for the teacher page (step 5)

Product facts live in `PRODUCT.md`. These rules came from a design review on 2026-12-16.

**Chosen look (2026-12-16, via `/impeccable shape`): "The usual", done carefully.** Jonathan picked the category standard on purpose. The quality bar is **Google Classroom and Google Forms**: the page should feel like it belongs beside them without borrowing Google's logo or exact colors. The sketch is at `.impeccable/mocks/decision/canon.html`.
- A light gray ground, white panels, one blue accent (exact shade tuned for contrast), and no decoration.
- **The computer's built-in font** (`system-ui`, which is Roboto on Chromebooks), not Inter. Inter plus default blue is the AI-default combination.
- A numbered step bar (1 Picture → 2 Questions → 3 Try it → 4 Download). Finished steps fill in blue and are clickable.
- Two panels: work on the left, the live picture on the right, staying in view through every step.
- The AI drafter: a quiet secondary button, **"Draft questions from a standard"**, with 1–2 standards and per-question standard tags. Be honest in the panel: "Pasting the standard's wording works best. Check each question."
- Later, not v1: automatic standard lookup that shows the official wording for a typed code.

**What the page must not feel like** (Jonathan's answers): an AI startup, a children's game, a district compliance form, or a tool with too many choices.

**Structure**
- **Open straight into the tool with a sample already pixelated.** There's no landing hero or "Get started" page. Within 2 seconds the teacher sees what the tool does, and swapping in their own picture is the obvious next move.
- **The picture is the main thing on screen, in every step.** It stays in place while the side panel changes: pixelated (step 1), split into numbered regions (step 2–3), revealing as you practice (step 3), and as a small preview of the finished sheet (step 4). The picture shows the teacher's progress, so a separate progress bar isn't needed.
- Show the 4 steps as plain, clickable labels ("1 Picture · 2 Questions · 3 Try it · 4 Download"), not a big wizard header with glowing circles.
- At most one primary button per step. Settings beyond detail and colors are not added.
- Mixed screens (Chromebook 1366×768 up to home laptops): design for 1366×768 first, then make sure nothing important is below the fold on that size.

**AI-app tells to avoid** (these are the slop signs in the original plan)
- No ✨ sparkle icons, no "AI-powered", "magic", "unleash", "seamless" or "in seconds". The AI drafter is a quiet secondary button: **"Draft questions for me"**. Drafts arrive in the list marked "draft: check this" until the teacher edits or accepts them.
- No purple or blue gradients, glassy or blurred cards, glowing borders, gradient text, floating blobs, or grids of three feature cards.
- Emoji aren't used as UI icons. The 🎉 lives in the student sheet, not the teacher page.
- No stock "AI" colors by default (indigo or violet accent on near-white with Inter). If the design ends up there, it was a default, not a choice.
- No fake numbers or testimonials ("Loved by 10,000 teachers").

**Voice**
- Talk like a colleague in the next classroom: short, plain and specific. "Drop a picture here, or try one of ours." "Type the answer a student would type." "Looks good: 12 questions, 32×32 picture, 8 colors."
- Warnings say what to do, not what's wrong: "Add an answer" instead of "Error: answer required."
- Be honest about limits in one calm line each: "Students can't find the answers by unhiding tabs. A student who writes code could." "AI drafts can be wrong; check each one."

**States that need real design (not afterthoughts)**
- An empty question list that teaches ("Start with 10–15 short questions. One-word answers work best.").
- Inline answer warnings next to the field, not in alerts or modals.
- The AI drafter's loading state (skeleton rows in the list) and a friendly failure ("Couldn't draft right now. You can type questions yourself.").
- Practice mode: a satisfying but short reveal (about 200 ms per region), with no confetti.
- The download step: big button, then the 3 Drive/Classroom steps with real small screenshots taken after step 3.
- A "your work is saved on this computer" note, since teachers get interrupted.

**Quality bar:** the page should look like it was made by one careful person for these specific teachers, with obvious, earned choices. A teacher should never wonder what to click next.

## Tech stack
- **Front end:** one static `index.html`, with plain JS and CSS and no build step. Load **ExcelJS 4.4.0** from cdnjs or jsDelivr to write the `.xlsx` in the browser; it supports styles, merges and conditional formatting.
- **Engine:** `engine.js` handles image to grid, quantizing, regions, hashing, encrypting and writing the workbook. Write it so it runs in **both the browser and Node**, so it can be tested with Node and LibreOffice.
- **AI relay:** a Cloudflare Pages Function at `functions/api/questions.js`:
  - Takes POST `{topic, standards, notes, count, grade}`, where `standards` is up to 2 strings (a code or pasted wording, each capped at 500 characters). Cap topic and notes at 300 characters and count at 20.
  - Calls the Anthropic Messages API with the model `claude-haiku-5-5`, `max_tokens` around 1500, and API version header `2023-06-01`. Check the current model name in the docs first.
  - The API key lives in the Cloudflare env var `ANTHROPIC_API_KEY`. **Never put it in the front end or the repo.**
  - The prompt asks for JSON only, `[{ "q": "...", "answers": ["main", "alt"], "standard": "7.RP.A.2" }]`, aligned to the given standards (spread across them if there are 2; never invent a standard's wording when only a code is given), written for grades 6–8, with each question having one short, unambiguous answer (one word, a short phrase, or a number, under 40 characters).
  - Validate and parse on the server, and return clean JSON or a friendly error.
  - Basic abuse limits: check that the `Origin` matches the site, reject oversized bodies, and optionally add a Cloudflare rate-limiting rule.
  - **Set a monthly spend limit** in the Anthropic Console.
- **Local dev:** `npx wrangler pages dev .` runs the page and the function together. Put the key in `.dev.vars` and add that file to `.gitignore`.

### Suggested file layout
```
mystery-pixel/
  CLAUDE.md            ← this file
  index.html           ← teacher page (4 steps)
  engine.js            ← all sheet-building logic, browser + Node
  styles.css           (optional; can be inline)
  samples/             ← 3–4 built-in sample images (original or public-domain only)
  src/worker.js, src/questions.js, lib/draft.mjs  ← AI relay (Cloudflare Worker)
  tests/engine.test.mjs        ← Node tests
  .dev.vars            ← local API key (gitignored)
  .gitignore
  README.md            ← portfolio-quality readme (problem → what I built → result)
```

## Build order

1. ✅ **Engine plus a fake test.** Generate an `.xlsx` in Node from a sample image and a few questions.
2. ✅ **Prove the formulas recalculate** (`npm test`, 19 checks)**.** Write test answers into the answer cells, recalculate with LibreOffice headless (`soffice --headless --convert-to csv`), and confirm:
   - right answers give the right color numbers,
   - wrong answers give blank cells,
   - "also accept" answers work,
   - capitals and extra spaces are forgiven.
   Also check that the JS hash equals the sheet hash for the same input.
3. **Google Sheets test. This is the riskiest step; do it by hand early.** ✅ *2026-12-16: all checks passed in real Google Sheets (Jonathan by hand, then Claude through the Drive and Sheets API). Answers, messy capitals and spaces, also-accept, wrong answers staying hidden, `1/2` staying text, the hidden tab, color rules, `;;;`, and Make a copy all work. The pixel values match LibreOffice exactly. One fix was needed: cells came out 10×16 px (not square), so the engine now sizes squares per picture (16 px for 24 tall, 13 for 32, 10 for 40) using Sheets' conversion rule. Verified 13×13 px, with the sheet about 1015×497 px, which fits a Chromebook.* Upload the `.xlsx` to Drive, convert it, and check:
   - `SUMPRODUCT` with array constants works,
   - conditional-formatting colors survive conversion,
   - the `;;;` number format hides numbers,
   - the hidden tab stays hidden,
   - merged rows keep the squares square,
   - it fits on a Chromebook screen,
   - answer cells stay plain text (type `1/2`; it must not turn into a date).
   Then do "Make a copy" the way Classroom will and test again.
4. ✅ **Cheat test.** *2026-12-16: Jonathan checked a student copy by hand and found no answers or picture.* Open a student copy and try to find answers or the picture: unhide the tab, read formulas, read the formatting rules.
5. ✅ **Teacher page:** *2026-12-16: `index.html` is built to the chosen "usual" look (see DESIGN.md). A scripted Chrome run covered the full teacher flow: practice mode, also-accept, delete/undo, autosave, and the friendly failure while the AI server doesn't exist yet. The downloaded file recalculated 5/5 in LibreOffice. It passed the design review. Run it locally with `python3 -m http.server 8787` (not by double-clicking: browsers block reading the picture from a local file).* the 4 steps, practice mode, and download with Drive instructions.
6. **AI relay:** test locally with `wrangler pages dev`, then deploy. ✅ *2026-12-16: built. `functions/api/questions.js` (thin Cloudflare handler, official Anthropic SDK, model `claude-haiku-5-5`, structured JSON output, effort low) plus `lib/draft.mjs` (input caps, prompt, answer cleanup that matches the engine's rules, same-site Origin check). `tests/draft.test.mjs` runs 8 offline checks against a fake Claude; `npm test` runs everything. Verified in `wrangler pages dev`: wrong origin 403, GET 405, and a fake key reaches Anthropic and comes back as the calm teacher message. **Not yet done: one real draft with Jonathan's key** (`cp .dev.vars.example .dev.vars`, add the key, `npm run dev`, open http://localhost:8788). Local runs now use `npm run dev` (port 8788), which builds `dist/` first.*
7. **Deploy:**
   - Create the public GitHub repo `mystery-pixel` and push.
   - ✅ **Live at https://mystery-pixel.jonathanlanger.workers.dev** (2026-12-17; the workers.dev subdomain was renamed from the account default in the dashboard, since the API can't rename it). Full teacher flow, real AI drafting and download all pass browser tests on the live site.
   - ✅ Repo is public at github.com/jonathanmlanger/mystery-pixel (2026-12-16; school name made generic first).
   - **It deploys as a Cloudflare Worker, not Pages** (Cloudflare's Create button now makes Workers). `wrangler.jsonc` points at `src/worker.js`, which serves `dist/` as static assets and sends `/api/questions` to `src/questions.js`. Cloudflare runs build `npm run build`, then deploy `npx wrangler deploy`, on every push to `main`. Local: `npm run dev` (wrangler dev, port 8788, reads `.dev.vars`).
   - Add the `ANTHROPIC_API_KEY` secret in the Worker's Settings → Variables and Secrets.
8. **Pilot:** have 1–2 colleagues build one activity before an all-staff email.
9. **Portfolio:** add a card to jonathanlanger.com in the existing format (Problem / What I built / Result / Tools and skills), plus a README with screenshots.

## Known risks and open questions

- **Google Sheets import fidelity.** This is not yet tested. Conditional formatting, `;;;` and array constants in `SUMPRODUCT` are expected to work but must be confirmed in step 3. If the formatting fails, the fallback is formatting rules with custom formulas, or adding the formatting after import with a one-time Apps Script.
- **Non-ASCII answers** (accents like "café"). Sheets `CODE` and JS `charCodeAt` should agree for normal characters, but warn teachers or block them in v1.
- **Numbers.** "3.5" and "3.50" are different answers. Tell teachers to add an "also accept," and have the AI include common variants.
- **District rules.** Check whether sharing a public tool needs a heads-up to admin. The tool collects no student data.
- **Images.** Teachers must use images they have rights to. Built-in samples should be original or public domain, with no copyrighted characters.

## How to restart on the Mac (VS Code + Claude Code)

1. Make a folder, e.g. `~/Projects/mystery-pixel`, and put this `CLAUDE.md` in it.
2. Open the folder in VS Code (**File → Open Folder**) and open Claude Code in the sidebar.
3. Make sure Node is installed: `node -v` in the VS Code terminal. If not, install the LTS version from nodejs.org.
4. Optional, for the formula test: install LibreOffice from libreoffice.org.
5. Paste this to start:

> Read CLAUDE.md. Start with build order steps 1–2: write engine.js and a Node test that builds an .xlsx from a sample image with 5 questions, then verify the formulas with LibreOffice. Show me the .xlsx so I can do the Google Sheets test (step 3) myself before we build the teacher page.

## Portfolio framing (for later)

- **Problem:** teachers like self-checking pixel-art activities, but making one by hand takes hours, and most store-bought ones can be beaten by unhiding a tab.
- **What I built:** a free 4-step web tool any teacher can use: upload a picture, add or AI-draft questions, test, and download a ready-to-assign Google Sheet. Answers and the picture are scrambled, not hidden.
- **Result:** fill in after launch, e.g. "X teachers used it before winter break; build time from ~3 hours to ~10 minutes."
- **Tools:** JavaScript, Canvas image processing, ExcelJS, spreadsheet formula design, Cloudflare Pages Functions, the Claude API, security design.
