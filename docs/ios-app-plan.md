# CreditDash for iPhone: first version

Written 27 December 2026. Status: all six steps are built, and steps 1 to 5 were
tried on the owner's iPhone. Next: a week of use, then the decision below.
The owner opened it in the App Store's Expo Go without an Apple membership, and
the test notification reached the lock screen. Work is on the `ios-app` branch.

## What this version is for

To answer one question on a real iPhone: **does CreditDash feel good enough
as a native app to be worth building in full?** It is a prototype for the
owner, not an App Store release.

| In | Out, until the answer is yes |
|---|---|
| Wallet: add, reorder and remove cards, "Use which card?" | Sign-in and syncing with an account |
| Tracker: tick credits, partial amounts | Payments and Premium |
| Credit reset notifications | Calculators, Compare, Points, Notes |
| Light and dark | Auto-fill, history by year, Customize, undo |
| Saved on the phone only | Home Screen widgets, Android, iPad layouts |

It never touches Supabase, so nothing in it can affect a real user's records.

## Tools

- **Expo SDK 58** (React Native 0.88, React 19.3.0, the same React as the
  site). The App Store's Expo Go opens SDK 58 projects only.
- **Expo Router** for screens and tabs, **Reanimated** and **Gesture
  Handler** for motion, **expo-haptics**, **expo-image**,
  **expo-notifications**. Use only libraries included in Expo Go.
- Developed on Windows. No Mac.

### Cost

| Stage | Cost |
|---|---|
| This version, run through Expo Go | Free (proven in step 1) |
| An installable build, TestFlight, the App Store | Apple Developer Program, $99 a year |
| Cloud builds | Expo's free plan lists 15 iOS builds |

**Proven on 27 December 2026:** the App Store's Expo Go opens the app with a free
Expo account. Expo's setup page mentions a paid Apple membership, but only for
its TestFlight route.

## How it fits this repository

The app lives in `mobile/`, with **its own `package.json` and lockfile, not an
npm workspace**. The website's install, build and deploy stay as they are.

- **Root changes:** exclude `mobile` in `tsconfig.json` (its `**/*.ts` would
  otherwise pull the app into the Next build) and ignore it in
  `eslint.config.mjs`.
- **Every push to `main` deploys the site**, so work on a branch.
- `mobile/` maps `@/*` to the repository root, so shared files import
  unchanged. Metro watches `lib/`, `data/` and the card art only.

### Shared, used as it is

| Code | Gives the app |
|---|---|
| `data/cards.seed.ts`, `data/types.ts`, `data/programs.ts` | The whole card catalog |
| `lib/credits/reset.ts`, `limited.ts`, `lib/credits.ts` | When credits reset, what is used and left |
| `lib/calculators/engine.ts`, `lib/valuations.ts` | "Use which card?" |
| `lib/data/schema.ts` | The saved shape, and safe reading of it |
| `lib/search.ts`, `lib/format.ts`, category names | Card search and wording |

None of the logic above uses the browser. **A card data fix then reaches both
the site and the app**, though the app needs an update to receive it.

### Not shared

- **`lib/data/store.ts`, `supabase.ts` and `index.ts`** depend on browser
  storage, cookies and page events. The app gets a small store of its own,
  holding the same `Persisted` shape so it can join accounts later.
- **Every component.** They are HTML and CSS.
- **Colors** come from a file generated from `app/globals.css`, so that file
  stays the only source.
- **Card art:** the 960 px cuts (2.1 MB for all 61), bundled in the app so cards
  appear at once and offline. A full-width card needs about 1,060 pixels.

## The screens

**Wallet**
- Large native title that shrinks on scroll. Real card faces.
- "Use which card?": tap a category, the answer card moves to the front.
- Add cards in a native sheet with search and bank filters.
- Press and hold to lift a card, drag to reorder, with haptics.
- Tap a card for its details in a sheet you can drag closed.

**Tracker**
- Swipe between cards; the face at the top follows the finger.
- Summary: used, left, resetting soon.
- Tap a period to fill it, with a light haptic. Slide across to fill several,
  as on the site. Press and hold to enter an amount.

**Reminders** (from the Tracker's header)
- On or off, per card, the time of day, and "Send a test in 10 seconds".

## Reminders

A new file, `lib/credits/reminders.ts`: dependency-free apart from
`reset.ts` and `limited.ts`, and unit tested like them. It takes the wallet,
the usage and the time, and returns the list of reminders to schedule. The
app only hands that list to iOS.

**Proposed rules**

| Credit | Reminder before it resets |
|---|---|
| Monthly | 3 days |
| Quarterly | 7 days |
| Twice a year, yearly | 30 days, then 7 days |

- At 10 AM in the phone's own time zone.
- **Only for money still unused**, and it states what is left: "$10 of Uber
  Cash left. It resets in 3 days."
- **Reminders for the same day become one:** "4 credits reset in 3 days. $57
  left to use." Most monthly credits reset together, so without this the
  month would end in a burst of alerts.
- A credit that is ending for good says "ends", and counts from its last day.
- Hidden credits get none. Credits that need spending to unlock get none,
  because the app cannot know whether they were unlocked.
- Tapping a reminder opens that credit; a grouped one opens its largest.
  The settings list what is coming up.
- **The Tracker offers reminders once there is a card**, in the page, saying
  what they are for. iOS asks its own question only after "Turn on". Never on
  first launch.

**The iOS limit:** an app can have 64 reminders waiting. The app schedules the
nearest 60, and rebuilds the list whenever a credit changes or the app opens.
Grouping by day should keep most wallets well under it.

**Tests:** used, partly used and unused credits; calendar and anniversary
cycles; short months and February 29; December into January; a credit that
ends mid-period; a clock change; grouping; the 60 cap; and no reminder in the
past. Run in several time zones, as the reset tests are.

## Steps

Each one ends with something to try on the phone.

1. **Prove the setup.** A bare app opens in Expo Go on the owner's iPhone,
   lists real cards from `data/`, shows a real credit's next reset date and
   fires one test notification. The site's build, lint and tests still pass.
   Done, 27 December 2026.
2. **Foundations.** Colors in both themes, Geist, tabs, card face, storage.
   Native tabs work in Expo Go. Done, 27 December 2026.
3. **Wallet.** Add, reorder, remove, details, "Use which card?".
   Done, 27 December 2026. Left out: store search, nicknames, and picking a
   bonus category (the issuer's default counts).
4. **Tracker.** Ticks, sliding, amounts, summary. Done, 27 December 2026.
   "Left" counts only the open period and later ones, unlike the website,
   which also counts periods that have closed.
5. **Reminders.** `reminders.ts` and its tests first, then the settings,
   scheduling and opening from a tap. Done, 27 December 2026.
6. **Polish.** Every gesture can be interrupted. VoiceOver labels, larger text
   sizes, Reduce Motion, empty states. Done, 28 December 2026.

## Deciding at the end

Use it for a week, then judge:

- Scrolling, dragging and sheets keep up with the finger. Judge this with
  `npx expo start --no-dev --minify`: normal development mode is slower than
  a finished app.
- Ticking a credit is quicker than on the website.
- Reminders arrived on the right day with the right amount, and were useful
  rather than annoying.

**If yes, next:** the $99 membership, account sign-in and sync (Google plus
Sign in with Apple), account deletion in the app, Apple purchases alongside
Stripe, then TestFlight. Those carry the real risk to users' records and
money, and each needs a plan of its own.

**If no:** delete `mobile/`. The website is unchanged, and `reminders.ts`
could still serve reminders there.

## For the owner to decide

1. The reminder timings above. They are easy to change.
2. Whether reminders are Free or Premium. Not needed for this version.
3. Principle 5 ("no fixed running costs at launch") against Apple's $99 a
   year. Not needed until this version is judged.

## Sources, checked 27 December 2026

- [Expo SDK 58](https://expo.dev/changelog/sdk-58)
- [Expo Go on the App Store](https://apps.apple.com/us/app/expo-go/id982107779)
- [Expo's setup page](https://docs.expo.dev/get-started/set-up-your-environment/?platform=ios&device=physical&mode=expo-go)
- [Expo notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [Expo pricing](https://expo.dev/pricing)
- [Apple forum on the 64 limit](https://developer.apple.com/forums/thread/811171)
