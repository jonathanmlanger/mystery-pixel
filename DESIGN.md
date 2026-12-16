---
name: Mystery Pixel
description: Turn a picture and review questions into a self-checking mystery picture Google Sheet.
colors:
  desk-gray: "#F1F3F5"
  paper-white: "#FFFFFF"
  rule-gray: "#D8DCE1"
  rule-gray-strong: "#B4BBC4"
  ink: "#1D2125"
  ink-soft: "#55606C"
  placeholder-gray: "#66707C"
  action-blue: "#2A5BD7"
  action-blue-deep: "#2149B0"
  action-blue-wash: "#E8EEFC"
  answer-yellow: "#FFF6B8"
  correct-green: "#1B7A35"
  error-red: "#B42318"
  caution-brown: "#7A4A00"
  caution-wash: "#FFF4D5"
  hidden-square: "#DCDFE4"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  brand:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    letterSpacing: "-0.01em"
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 600
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 500
  caption:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    fontFeature: "tnum"
  small:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 500
rounded:
  canvas: "4px"
  ctl: "8px"
  panel: "12px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  xxl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.paper-white}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.action-blue-deep}"
  button-secondary:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.action-blue}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.action-blue-wash}"
  button-tonal:
    backgroundColor: "{colors.action-blue-wash}"
    textColor: "{colors.action-blue-deep}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "40px"
  button-big:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.pill}"
    height: "52px"
    width: "100%"
  input:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.ctl}"
    padding: "7px 10px"
    height: "38px"
  input-answer:
    backgroundColor: "{colors.answer-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.ctl}"
    padding: "7px 10px"
    height: "38px"
  panel:
    backgroundColor: "{colors.paper-white}"
    rounded: "{rounded.panel}"
  tag-draft:
    backgroundColor: "{colors.caution-wash}"
    textColor: "{colors.caution-brown}"
    typography: "{typography.small}"
    rounded: "{rounded.pill}"
    height: "24px"
---

# Design System: Mystery Pixel

## Overview
**Creative North Star: "The Next Tab Over"**

Mystery Pixel should feel like the browser tab right next to Google Classroom: calm, familiar, and quiet, with nothing for a teacher to learn before they're productive. Its personality comes from care, not decoration. That care shows in clear words, forgiving behavior, and a picture that proves every step as it happens. The surfaces stay plain so the picture can do the talking: pixelated in step 1, split into numbered parts in step 2, revealing as the teacher practices in step 3.

This was chosen on purpose (Jonathan picked the category standard over bolder directions), so the job is to execute the familiar pattern well, not to smuggle in quirks. Google Classroom and Google Forms set the quality bar for how polished and calm it should feel, but their branding is never copied. The page must not look like an AI startup (no sparkles, gradients, glow or hype words), a children's game, or a district compliance form.

**Key Characteristics:**
- Light gray desk, white paper panels, one blue for action.
- The computer's own font (Roboto on Chromebooks), so the page feels native and loads instantly.
- One primary button per step, always visible at 1366×768.
- Problems are shown with an icon and words, never color alone.
- The live picture is the only vivid thing on the page.

## Colors
Neutral, cool grays with one confident blue for action and a soft yellow borrowed from the student sheet.

### Primary
- **Action Blue** (#2A5BD7): primary buttons, the current and finished steps in the step bar, focus rings, links, and the selected part on the picture. Nothing decorative.
- **Action Blue Deep** (#2149B0): hover on primary buttons; text on tonal buttons.
- **Action Blue Wash** (#E8EEFC): tonal buttons, selected segmented options, the drop zone on hover, and the focus halo.

### Secondary
- **Answer Yellow** (#FFF6B8): only where a *student* answer is typed (practice inputs in step 3). It matches the yellow answer boxes in the generated sheet, so the two feel like one system.

### Neutral
- **Desk Gray** (#F1F3F5): the page background.
- **Paper White** (#FFFFFF): panels, inputs, the app bar.
- **Rule Gray** (#D8DCE1): panel borders and row dividers. **Rule Gray Strong** (#B4BBC4): input and outlined-button borders, step connectors.
- **Ink** (#1D2125): text. **Ink Soft** (#55606C): hints, captions, secondary labels. **Placeholder Gray** (#66707C): placeholder and disabled-step text.
- **Hidden Square** (#DCDFE4): unrevealed picture squares in practice mode, matching the sheet's gray.

### State
- **Correct Green** (#1B7A35), **Error Red** (#B42318), **Caution Brown** (#7A4A00) on **Caution Wash** (#FFF4D5). Each always pairs with an icon and words.

### Named Rules
**The One Blue Rule.** Action Blue marks what you can do or where you are, and nothing else. If an element is blue but isn't an action, selection or focus, it's wrong.

**The Yellow Means Student Rule.** Answer Yellow appears only where a student's answer goes, on the page and in the sheet.

## Typography
**Font:** the system UI stack (`system-ui`, so Roboto on ChromeOS, San Francisco on Mac, Segoe on Windows). There is one family for everything, at three weights (400 / 500 / 600), with tabular numbers for counts and stats.

### Hierarchy
- **Headline** (600, 20px, 1.5, -0.01em): the one heading per step ("Choose a picture", "Questions").
- **Brand** (600, 18px, -0.01em): the name in the app bar.
- **Title** (600, 16px): the picture panel's heading and the "Then, in Google" subhead.
- **Body** (400, 15px, 1.5): everything readable, including question text.
- **Label** (500, 14px): buttons, segmented options, field labels.
- **Caption** (400, 13px, tabular): hints under fields, picture stats, step counts, footer statuses.
- **Small** (500, 12px): tags (standard codes, "Draft: check this") and the footer credit.

## Layout
- **App shell:** a 56px app bar, a centered step bar (four numbered steps, 48px connectors), then a two-column workspace: a work panel (400–540px) and a picture panel (the rest), with a 16px gap and 24px side gutters, max width 1400px. The page fills the viewport height, and only the work panel's body scrolls.
- **Work panel:** a scrolling body (20px/24px padding) plus a fixed footer bar (Back on the left, the one primary action on the right).
- **Picture panel:** heading row, centered canvas (square size computed to fit, 4–22px per square, 1px white gaps from 8px up), stats caption below.
- **Spacing rhythm:** 4 / 8 / 12 / 16 / 20 / 24px, with section gaps of 20px and more space above a heading than below it.
- **Breakpoint:** at ≤960px the layout stacks: the picture panel goes on top at 360px, the page scrolls normally, and the work panel's footer bar sticks to the bottom of the screen.
- **Target screen:** 1366×768 Chromebook. Every step's primary button must be visible without scrolling there.

## Elevation & Depth
Flat. Panels are separated from the desk by tone plus a 1px Rule Gray border; there are no shadows on desktop. The single exception is the phone-width sticky footer bar, which uses a shadow (`0 -4px 12px rgba(29,33,37,.08)`) *instead of* its border, because it floats over content.

**The One Elevation Rule.** Each surface gets either a border or a shadow, never both.

## Shapes
- Panels: 12px corners. Inputs, selects, sample thumbnails: 8px. The canvas: 4px.
- Buttons, segmented controls, tags and step dots are pills or circles (999px / 50%).
- The drop zone is the only dashed border (1.5px), because it's the only drop target.
- Icons are authored inline SVG line icons: 24px grid, 1.75 stroke, round caps and joins, drawn at 16–22px.

## Components
**Buttons:** pill-shaped, 40px tall, 14px/500 labels with an optional leading or trailing 18px icon.
- *Primary* (Action Blue, white text; hover Action Blue Deep): one per step, in the footer bar. The step 4 download button is the big variant (52px, full width).
- *Secondary* (white, Rule Gray Strong border, blue text; hover Action Blue Wash): "Add a question", "Start a new activity".
- *Tonal* (Action Blue Wash, deep blue text): "Draft questions from a standard".
- *Quiet* (no fill, Ink Soft text): Back, Cancel.
- *Disabled:* #E5E8EC fill with gray text and a not-allowed cursor. Focus is a 2px Action Blue outline, offset 2px.

**Inputs:** 38px, white, 1px Rule Gray Strong border, 8px corners. Hover darkens the border; focus shows an Action Blue border plus a 3px Action Blue Wash halo; invalid shows an Error Red border with a message below. Question text uses an auto-growing textarea.

**Step bar:** a numbered circle plus label for each step. The current step gets a blue ring and bold label; finished steps get a filled blue circle with a check and a blue connector; unreachable steps are gray with an explanatory title.

**Question row:** fixed furniture in fixed places: number circle (turns blue when the row is active and its part is highlighted on the picture), question, answer, "+ Also accept" (reveals two inputs), tags (standard, draft), messages, and a delete icon button with an 8-second Undo.

**Messages:** a 16px icon plus 13px text. Errors are red, warnings caution brown. Missing-field errors appear only when the teacher tries to continue, never on blur, so nothing shifts under the pointer.

**Picture canvas (signature component):** pixel squares with 1px white gaps. Step 2 "Parts" view draws 2px Ink region outlines and numbered white pill labels; the active part stays bright while the rest washes to 62% white. Step 3 reveals each part from Hidden Square to its colors with a 260ms ease-out.

**Draft section:** an inline form between hairlines (not a card), with topic, two standards, grade, count, notes, an honest note, inline errors, and skeleton rows in the list while drafting.

## Do's and Don'ts
### Do:
- **Do** keep one primary (Action Blue) button per step, in the footer bar.
- **Do** pair every state color with an icon and words (Correct Green check + "Right", Error Red x + "Try again").
- **Do** use Answer Yellow (#FFF6B8) only for student answer fields.
- **Do** write like a colleague: short, plain, specific, and say what to do ("Add an answer.").
- **Do** check every new screen at 1366×768 with the primary action in view.

### Don't:
- **Don't** add sparkles (✨), "AI-powered", "magic", gradients, glow, glass, or gradient text anywhere.
- **Don't** box content inside panels with bordered cards (no nested cards). Use hairlines and spacing.
- **Don't** use emoji or Unicode glyphs as icons. Use the inline SVG line set.
- **Don't** use a border and a shadow on the same surface.
- **Don't** copy Google's logo, exact brand colors or product names as design elements. Sit beside them; don't imitate them.
