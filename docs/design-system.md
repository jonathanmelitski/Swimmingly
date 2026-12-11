# Swimmingly design system

Light mode only. Tokens live in `src/app/globals.css`; fonts are loaded in `src/app/layout.tsx`.

## Idea

Swimmers read workouts off a whiteboard or a laminated card on deck: `8 × 100 Free @ 1:30`.
The app's one memorable element is that notation, set in condensed scoreboard figures
(the pace clock and meet timing board are the visual references). Everything around it, such as
navigation, forms and chrome, stays quiet so the sets read first.

## Color

| Token | Hex | Use |
|---|---|---|
| `--paper` | `#f5f9fa` | Content background. Cool white, a hint of pool water |
| `--ink` | `#0e2433` | Text. Deep pool navy, never pure black |
| `--ink-soft` | `#4f6878` | Secondary text |
| `--line` | `#d9e4ea` | Borders and dividers |
| `--tile` | `#e6f2f6` | Selection, hover, secondary surfaces |
| `--lane` | `#1259c3` | The only interactive color: buttons, focus, links, repeat counts |
| `--rope` | `#c93434` | Destructive actions only. Also the lane-rope floats in the logo |

Surfaces get lighter toward the work: sidebar `#edf4f7`, then content (paper), then the
inspector and set cards (white).

### Purpose colors

Every step has a 4px rail on its left edge in its purpose color. This is the only place
these colors appear (plus the matching `*-tint` backgrounds if needed later).

| Purpose | Token | Hex |
|---|---|---|
| Warm-up | `sun` | `#b86e0b` |
| Work | `work` | `#1259c3` (same as lane) |
| Rest | `shallow` | `#0f7f78` |
| Cool-down | `dusk` | `#5547c4` |

Use them as Tailwind colors: `bg-sun`, `text-shallow`, `bg-work-tint`, …
(`src/components/workout/tone.ts` maps purposes to classes).

## Type

- **Instrument Sans** (`font-sans`) for UI text, labels and body copy.
- **Barlow Semi Condensed** (`font-heading`) for headings, and through the `.figures` utility
  (tabular numerals) for every number and for the set notation itself.

Scale, in practice:

| Role | Class |
|---|---|
| Workout title | `font-heading text-3xl sm:text-4xl font-semibold` |
| Totals (distance, time) | `figures text-4xl sm:text-5xl font-semibold` |
| Repeat count | `figures text-3xl font-semibold text-primary` |
| Set line | `figures text-xl` (figure semibold, stroke medium) |
| Card / panel title | `font-heading text-lg font-semibold` |
| Body / inputs | `text-sm` |
| Meta, hints | `text-xs text-muted-foreground` |

Don't use monospace, all-caps labels, or middle-dot meta strings. Separate meta items with spacing.

## Layout

```
┌──────────┬──────────────────────────────┬──────────────┐
│ Sidebar  │ Header (toggle · title · ⋯)  │ Inspector    │
│          ├──────────────────────────────┤ (white)      │
│ New      │  Workout title               │ Selected     │
│ All      │  3,200 yd   52:30   25 yd    │ item’s       │
│ Recent…  │  ┌ Warm-up ───────────────┐  │ fields       │
│          │  │ ▌400 Choice            │  │              │
│          │  └────────────────────────┘  │              │
│          │  ┌ 8× Main set    800 yd ─┐  │              │
│ User     │  │ ▌100 Free @ 1:30       │  │ Actions      │
└──────────┴──────────────────────────────┴──────────────┘
```

- Sidebar is navigation only: create, the library, and recent workouts.
- The editor autosaves in the background, at most once a second. The header shows "Saving…",
  "Saved", what's blocking a save, or an error with "Retry". ⌘S saves right away.
- Content is the set sheet: left-aligned, max width `3xl`, read top to bottom like the card on deck.
  Clicking anything selects it.
- The inspector (22rem) edits the selection. Below 1024px it becomes a sheet that slides in.
- Radius: 8px on controls, 12px (`rounded-xl`) on set cards. Borders, not shadows.

## Writing

Use swimmer words in the UI (Set, Repeats, Send-off, Rest, Swim) and WorkoutKit words in code
(IntervalBlock, iterations, `distanceWithTime`, recovery). Write in sentence case, and have buttons
name their action ("Delete workout", "Add rest").

## Progressive disclosure

Simple to start, with more there when you dig in. Each layer is one deliberate step away from the last.

1. **The sheet.** Only the workout and dotted "Click to add…" prompts. Item tools (move,
   duplicate, delete) and "Add swim / Add rest" appear on hover or when you're working in that set.
2. **The inspector's first layer.** Just the essentials: distance and stroke for a swim, with an
   "Add send-off" button; duration for a rest; repeats and aim for a set; name, aim and one pool
   picker ("25 yd pool") for the workout.
3. **More options.** Everything else (goal type, kick/pull/drill, equipment, watch alerts,
   label, notes, units, custom pool length). While closed it lists what's set inside, so nothing
   is hidden silently. Once opened, it stays open across selections and visits, because
   someone who opens it once will want it again.
4. **The keyboard.** ↑/↓ to move through the sheet, Enter to edit, Esc to back out, ⌥↑/⌥↓,
   ⌘D and ⌫ to act, ? for the full list. Tooltips show each shortcut beside its button.

## Aims and Smart Swimmer

The workout and each set can have an **aim**: what the swimmer means it to do, in their own words.
Aims show under the title on the sheet and on the inspector's first layer, because writing one down
is the point.

The inspector has two tabs: **Inspector** edits the selection, **Smart Swimmer** reviews the whole
workout against its aims. Smart Swimmer is a coach's read. It isn't a chatbot or a ghostwriter, and
it only suggests:

- **It checks while you edit, in parallel pieces.** One check per item (warm-up, each set,
  cool-down) sees that item in full and the rest as short summaries; one more check judges the
  whole workout from summaries. About a second after an edit, only the pieces whose input changed
  are re-checked. Pause and "Check again" live in the tab header, with a status line under the title.
- **Edits visibly settle things, without jitter.** As soon as an item changes, its insights dim
  and say "Rechecking"; nothing changes size, and the change preview stays with Apply disabled.
  Each re-check sees what it raised last time, so an issue that persists keeps its box and place.
  An issue the edit fixed collapses to a one-line "Resolved: …" for a few seconds.
- **Short and plain.** A title under 10 words that makes sense alone, with the one-sentence
  reasoning behind "Why?" on the sheet (shown in full in the tab). The workout-level check only
  raises what no single set's check can see.
- **Insight boxes sit on the sheet**, next to the item they're about, at 50% opacity so the workout
  still reads first (full opacity on hover or focus). Labelled "Smart Swimmer insight", they mostly
  say where a set won't do what its aim says, or where it'll be harder than intended. Each can be
  dismissed.
- **The tab lists everything:** what the workout actually trains, warnings, insights, and suggested
  wording. The warning count shows on the tab.
- **Most insights carry a suggested change** to the structure: one set, the warm-up or the
  cool-down, revised. It shows as set notation, now and after, with the lines that differ in
  semibold, and "Apply change" adopts it in one click (with Undo in the toast). The change is
  offered only while that item still looks the way it did at review time.
- **Wording suggestions are inline in the inspector:** names, aims, notes and labels, as a dashed
  card under the field they'd replace, with a one-line reason and "Use this" / "Dismiss". A
  suggestion goes away once the swimmer edits that field themselves. Suggestions inside More
  options add "Suggestion" to its summary.
- **Nothing changes until the swimmer clicks.** Smart Swimmer suggests; the swimmer adopts.
- Warnings use an outline triangle in ink, insights a lightbulb in ink-soft. No new colors.
