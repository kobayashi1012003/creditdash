---
name: CreditDash
description: A calm, ad-free dashboard for the credit cards you already own.
colors:
  bg: "#ffffff"
  bg-dark: "#0a0a0a"
  surface: "#ffffff"
  surface-dark: "#111111"
  panel: "#f5f5f3"
  panel-dark: "#171717"
  ink: "#0a0a0a"
  ink-dark: "#fafafa"
  muted: "#6b6b6b"
  muted-dark: "#a1a1a1"
  line: "#e8e8e6"
  line-dark: "#242424"
  slot: "#8c8c8c"
  slot-dark: "#6a6a6a"
  band: "#000000"
  band-ink: "#fafafa"
  band-muted: "#9a9a9a"
  band-line: "#262626"
  danger: "#dc2626"
  danger-dark: "#f2555a"
  destructive: "#a32b1c"
  destructive-dark: "#f08c7d"
  mint: "#d7f2e3"
  mint-dark: "#15271f"
  mint-ink: "#0e5138"
  mint-ink-dark: "#8fd9b4"
  lavender: "#e4ddfb"
  lavender-dark: "#1f1b33"
  lavender-ink: "#3b2e7a"
  lavender-ink-dark: "#bfb2f2"
  peach: "#fde3d3"
  peach-dark: "#2b1c12"
  peach-ink: "#7a3a14"
  peach-ink-dark: "#f2b98e"
  sky: "#d8e9fb"
  sky-dark: "#14222f"
  sky-ink: "#14456f"
  sky-ink-dark: "#9cc9f0"
  butter: "#fbf1c7"
  butter-dark: "#272015"
  butter-ink: "#5e4a0b"
  butter-ink-dark: "#e8d38a"
typography:
  display:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "4.75rem"
    fontWeight: 500
    lineHeight: 0.98
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.25rem"
    fontWeight: 500
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  page-title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.03em"
  figure:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "0em"
    fontFeature: "tnum"
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  caption:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.375
    letterSpacing: "0em"
  measure:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: 1.375
    letterSpacing: "0em"
rounded:
  widget: "12px"
  card: "4.5% / 7.1%"
  inner: "8px"
  control: "6px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "16px"
  panel: "20px"
  widget: "24px"
  panel-lg: "28px"
  section: "80px"
  section-lg: "112px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.bg}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "40px"
  button-primary-sm:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.bg}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "32px"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "40px"
  button-ghost:
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "32px"
  button-on-band:
    backgroundColor: "{colors.band-ink}"
    textColor: "{colors.band}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "40px"
  category-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
  category-chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.bg}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
  earn-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
  widget:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.widget}"
    padding: "24px"
  demo-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.widget}"
    padding: "28px"
  band:
    backgroundColor: "{colors.band}"
    textColor: "{colors.band-ink}"
    padding: "112px 40px"
  input:
    textColor: "{colors.ink}"
    rounded: "{rounded.inner}"
    padding: "4px 10px"
    height: "32px"
  checkmark-slot:
    backgroundColor: "{colors.bg}"
    rounded: "{rounded.inner}"
    size: "32px"
  card-face:
    rounded: "{rounded.card}"
---

# Design System: CreditDash

Normative source: `app/globals.css`. The tokens above mirror it; if the two
ever disagree, the CSS is right and this file is stale.

## Overview

**Creative North Star: "The Product Sheet"**

A clean product page in black and white. The page is pure white, or near
black in the dark theme; headlines are one sans set tight and in two tones;
controls are small and square-shouldered. Real credit cards bring the colour,
and category pastels survive only as small hints. The owner pinned the world
to the Zaro reference on 28 October 2026 and made it black and white on 28
November 2026, replacing the earlier warm near-white.

There are two kinds of surface. **Persuade** (home, features, pricing, about,
sign in) proves the answer instead of describing it: working replicas of the
app play on off-white panels. **Operate** (Wallet, Points, Tracker,
Calculators, Compare, Notes, Settings) puts scanability and consistency ahead
of expression; the brand lives in type, spacing and radius, not decoration.

Density is calm. Grouping comes from hairline borders and spacing before it
comes from shadow.

**Key Characteristics:**
- White page and white raised surfaces, told apart by hairlines.
- Off-white panels for demos and live previews only.
- Black header, hero, privacy and closing sections, in both themes.
- Geist at every size; display is weight 500 with negative tracking.
- Two-tone headlines: the claim in ink, the consequence in muted.
- Square-shouldered radii (12 / 8 / 6); pill only for tracks, dots and round icon buttons.
- Mostly monochrome; colour belongs to card art and category icons.

## Colors

Neutral greys with no warm tint and no brand accent, so the cards carry the
colour.

### Primary
- **Ink** (`ink`): text, the primary button, chosen chips, used credit
  slots, the focus ring. An action or a chosen state is the strongest
  contrast available, with no hue.

### Secondary
- **Black Band** (`band`): the footer and closing calls. It is black in both
  themes and has its own text pair, `band-ink` and `band-muted` (7.4:1 on the
  band), with `band-line` for hairlines.
- **Scoped dark sections:** `.dark` on an element gives it the dark tokens
  whatever the theme (marketing header, home hero, privacy, close).
  `.cd-light` inside one turns it light again (the hero laptop's screen).

### Tertiary: the category pastels
- **Mint, Lavender, Peach, Sky, Butter**, each with a legible `-ink`
  companion. In light the pastel is the fill and the ink a deep hue-matched
  tone; in dark the fill is a deep tint and the ink carries the colour. Every
  pairing is AA or better in both themes.
- A spend category owns one pastel on every screen, mapped in
  `lib/categories.ts` and nowhere else. It shows on the category's icon;
  "everything else" is deliberately uncoloured.
- A Tracker credit is ink unless the user picks a pastel for it in Customize.
- Two pastels also have fixed jobs: butter for the demo notice, sky for the
  Wallet's "Add cards" bar.

### Neutral
- **Page** (`bg`) and **Raised** (`surface`): both white in light; in dark,
  raised is one step lighter than the page.
- **Demo Panel** (`panel`): behind demos, and the sidebar's current page.
- **Grey** (`muted`): secondary text and the consequence half of a headline;
  5.3:1 on the page, 4.8:1 on the panel, 7.6:1 in dark.
- **Hairline** (`line`): borders and dividers, for grouping only.
- **Slot Edge** (`slot`): the border of an empty tick-box, 3:1 or better. A
  control never relies on the hairline.
- **Refusal Red** (`danger`): the "never asked" marks and missed periods in
  the Tracker's year view.
- **Brick** (`destructive`): destructive actions, as text and border on a
  surface button, never as a fill.

### Named Rules
**The Black And White Rule.** The page and anything raised on it are white,
separated by a hairline. Off-white means a demo. No warm tint anywhere.

**The Cards Are The Colour Rule.** There is no accent hue. Saturated colour
comes from card art and small category marks; a chosen state is ink, never a
pastel.

## Typography

**Display and body font:** Geist (with ui-sans-serif, system-ui)
**Mono font:** Geist Mono (with ui-monospace), marketing layout only

**Character:** One sans doing every job, set tight at display sizes so it
reads as an editorial product sheet rather than an app default.

### Hierarchy
- **Display** (500, 44px / 64px / 76px, 0.98, -0.045em): the hero headline.
  The closing call uses the same voice at 40px to 68px.
- **Headline** (500, 32px / 44px / 52px, 1.04, -0.035em): marketing section
  headings, always two-tone.
- **Page title** (500, 32px to 40px, 1): the app's page headers.
- **Figure** (500, 40px, 1, -0.03em, tabular): totals and prices.
- **Title** (500, 20px, -0.03em): widget headings. A Tracker credit's name
  uses the same voice at 18px to 19px.
- **Body** (400, 15px, 1.625): body copy, kept to about 56ch or less.
- **Label** (500 for names, 400 for notes, 13px): chips, captions, links.
- **Caption** (400, 12px): slot captions, plan lines and footnotes.
- **Measure** (Geist Mono 400, 11px): measurements and axis labels, if a
  marketing page needs them.

### Named Rules
**The Two-Tone Rule.** A headline states its claim in ink and its consequence
in muted (`band-muted` on the band).

**The Mono Measures Rule.** Geist Mono is for measurements and axis labels
only, and loads only in the marketing layout, so the app never pays for it.

**The Tabular Rule.** Numerals are tabular by default, so money and point
balances line up in a column.

## Layout

Marketing pages run in a 1200px container with 16px / 24px / 40px side
padding. The home page opens on a centred black hero (two-tone headline, two
buttons, the laptop), then alternates a two-tone heading with the working
thing beside it on a 10/14 split, 80px to 112px apart. The header is sticky,
76px and black; below `lg` its tabs move to a slim second row.

The app is a 232px fixed sidebar with the content column capped at 1200px,
and below `lg` a bottom tab bar over a single column. It is built phone first
because the core job happens at a checkout.

Where available width depends on something other than the viewport, use
container queries rather than breakpoints: the Tracker's tiles, the category
bar and the calculators all sit in columns whose width can change.

## Elevation & Depth

Flat. Grouping comes from hairlines and spacing; shadow is one soft layer on
widgets and a lifted layer for things that genuinely float.

### Shadow Vocabulary
- **Soft** (`--cd-shadow-soft`): the resting widget. It does no work alone.
- **Lifted** (`--cd-shadow-lifted`): dialogs, the undo bar, the floating
  calculator button, cards in the isometric stack.

### Named Rules
**The Border Before Shadow Rule.** Separate with a hairline first. No stacked
shadows, no coloured halos; the one exception is a credit slot's glow while it
is being held.

## Shapes

Square-shouldered, not soft.

| Radius | Used for |
|---|---|
| `widget` 12px | Widgets, demo panels, plan panels, dialogs |
| `inner` 8px | Inputs, inner surfaces, credit slots, sidebar items |
| `control` 6px | Buttons, chips, inline labels |
| `card` 4.5% / 7.1% | Card faces; it scales, so a thumbnail keeps a real card's corner |
| `pill` 999px | Tracks, progress bars, dots, switches, round icon buttons |

The wordmark is the owner's CREDIT DASH lettering as a CSS mask painted with
`currentColor`, so one file serves both themes. Size it by height.

### Named Rules
**The Square Shoulder Rule.** Nothing picks a radius outside this scale, and
pill is never a text button or chip shape.

## Components

### Buttons
Small, square-shouldered, decisive.
- **Primary:** ink fill, page-colour text, 40px tall with 20px sides (32px
  and 14px at `sm`). One per screen.
- **Outline:** surface fill, hairline border that darkens to muted on hover.
- **Ghost:** muted text that turns ink on hover.
- **Accent:** sky fill and ink, for one action that should stand out without
  being the primary.
- **On the band:** colours invert; the outline variant is transparent with a
  `band-line` border.
- **States:** press scales to 0.97 over 140ms, focus is the global 2px
  outline offset 2px, disabled is 40% opacity.

### Chips
- **Category chips:** 6px, hairline, muted text, the icon in the category's
  colour; the chosen one is ink. A radio group with one tab stop and arrow
  keys; clicking the chosen chip clears it.
- **Earn chip:** hairline chip in ink, "4x Dining" or "3% Dining", the
  category's colour on its icon. An asterisk marks a rate that applies only
  in some places, and the footnote says where.

### Cards / Containers
- **Widget:** surface, hairline, 12px, 24px padding, the soft shadow.
- **Demo panel:** `panel` ground, no border or shadow, with white surfaces
  inside.
- Never nest a widget inside a widget.

### Inputs / Fields
8px, hairline border, transparent fill, 32px tall. Focus shifts the border to
the focus colour with a soft ring; errors use the destructive border and say
what to fix.

### Navigation
- **Marketing header:** bold tabs on black, the current one underlined.
- **App sidebar:** 15px items, 8px radius; the current page is a `panel` fill
  with a filled Phosphor icon, the rest muted. No sliding indicator: people
  navigate too often for motion to help.
- **Tab bar:** phones; items can shrink and labels truncate.

### CardFace
The issuer's art where a file exists, otherwise a face drawn from the card's
own data, so no card shows a broken image. A light follows the pointer across
the face and along its rim; mouse only, off under reduced motion.

### CardStack (signature)
The category picker as an isometric stack of real card faces. Picking a
category runs the real ranking (by value, never by multiplier): the winner
slides out, rises and settles on top. It tours categories by itself until
first touched and pauses off screen.

### CardRack
The pricing page's plans drawn as what they hold: real cards standing side by
side, each turned 32 degrees, one on Free and seven on Premium at the same
size. They stand still; hovering lifts one.

### WalletDeck (signature)
The Features page's opening: two to five real cards in a row that steps down
in size, best first. A new category glides every card to its new place by
transform.

### CheckmarkRow (signature)
One slot per period: twelve, four, two or one. The fill rises from the
bottom by the share used; a full slot carries a check, an auto-filled one
diagonal stripes and a lightning mark, the current period a muted ring. Press
and slide sets neighbours the same way.

### Laptop (signature)
The home hero: a laptop drawn in code that opens once, with the real Tracker
layout on its screen. On phones it shows part of the screen close up, so the
text is never drawn under 0.78 of its real size.

### Motion
Curves and durations are tokens, picked by element: press 140ms, hover 180ms,
popovers 200ms, menus 220ms, drawers and panels 280ms. Nothing routine runs
over 300ms; only the demos (`--cd-dur-glide`, `--cd-dur-roll`) and one-time moments go longer, and a
looping demo pauses off screen. Never `ease-in` on UI. Animate `transform`
and `opacity` only. Nothing enters from `scale(0)`. Reduced motion means
gentler, not none: opacity and colour still carry meaning, movement does not.

## Do's and Don'ts

### Do:
- **Do** put every colour, radius, duration and curve in `app/globals.css` and reference the token.
- **Do** write headlines two-tone: claim in ink, consequence in muted.
- **Do** keep the page and raised surfaces white, separated by hairlines, with `panel` for demos.
- **Do** demonstrate with the real component, in motion if it helps, rather than a picture of it.
- **Do** say the answer in words next to any visual that encodes it.
- **Do** give every interactive element hover, press, focus and disabled states, and check both themes.
- **Do** use container queries when the available width is not the viewport's.
- **Do** write real sample data and label it as sample on the page.

### Don't:
- **Don't** use an em dash or en dash in any visible string. Not one, anywhere.
- **Don't** introduce an accent hue, a warm tint, a gradient fill, gradient text or a glowing blob.
- **Don't** fill a chosen state with a pastel; chosen is ink.
- **Don't** use a pill radius on a text button or chip, or any radius outside the scale.
- **Don't** use Geist Mono for anything but measurements and axis labels, or load it in the app layout.
- **Don't** put an uppercase wide-tracking eyebrow above a heading.
- **Don't** use Instrument Serif or Fraunces.
- **Don't** nest a widget inside a widget.
- **Don't** use a status dot the reader cannot decode, number sections, or add scroll cues.
- **Don't** build a fake product screenshot out of divs; render the real layout.
- **Don't** ship a shadcn component in its default styling.
