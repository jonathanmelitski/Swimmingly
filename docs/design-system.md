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
   "Add send-off" button; duration for a rest; repeats for a set; name and one pool picker
   ("25 yd pool") for the workout.
3. **More options.** Everything else (goal type, kick/pull/drill, equipment, watch alerts,
   label, notes, units, custom pool length). While closed it lists what's set inside, so nothing
   is hidden silently. Once opened, it stays open across selections and visits, because
   someone who opens it once will want it again.
4. **The keyboard.** ↑/↓ to move through the sheet, Enter to edit, Esc to back out, ⌥↑/⌥↓,
   ⌘D and ⌫ to act, ? for the full list. Tooltips show each shortcut beside its button.
