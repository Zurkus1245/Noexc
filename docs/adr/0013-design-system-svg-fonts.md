# 0013 Design system from the GymBro prototypes: SVG icons and brand fonts

Status: accepted (founder approval, 2026-12-01: «Да, оба»). Extends ADR 0007 (visual language).

## Context
The app must look like `docs/design/gymbro-prototypes/gymbro-client.html` and `gymbro-trainer.html`, on phones and,
later, in a web app for coaches (decided 2026-12-01; web auth and hosting need their own ADR). The prototypes use their
own SVG icon family and the Golos Text / Oswald fonts; the app had neither.

## Decision
- `react-native-svg` (MIT, Expo SDK standard, native + web): the prototype icon set is copied as data into
  `packages/ui` (`icons.ts`) and drawn by one `Icon` component; charts will use it too. Alternative `@expo/vector-icons`
  was rejected: a different icon family, so the app would not match the design.
- `expo-font` + `@expo-google-fonts/golos-text` + `@expo-google-fonts/oswald` (OFL): font files ship inside the app
  bundle, nothing is fetched from Google at runtime. Typography tokens name one family per weight (no `fontWeight`
  with custom fonts). A font that fails to load falls back to the system font.
- Final prototype theme values (computed styles of the rendered prototype, not the layered CSS source) become the dark
  palette in `tokens.ts`. The liquid glass is ported as the prototype's own CSS values in `glass` tokens: translucent
  gradients and layered inset/outer shadows on surfaces (`backgroundImage`, `boxShadow`, rendered natively by React
  Native 0.88 and on web, no dependency) over a screen lit by radial gradients. Corrected 2026-12-01: the first version
  wrongly assumed React Native had no inset shadows and flattened the glass to solid surfaces.
- Shared components added to `packages/ui`: `Icon`, `Meter`, `Pill`, `Stepper`, `WeekStrip`; `Button` gains `ghost`;
  `Screen` and the tab bar keep a centred column (`layout.contentMaxWidth`) on wide screens.

## Consequences
- Screens use these components instead of styling their own; a new visual element from the prototypes goes into
  `packages/ui` first.
- Every component must render on native and web.
