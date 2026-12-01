// Single source of visual values. Screens reference these tokens; literals in screens are defects.
// Visual language: GymBro dark-first (docs/adr/0007). Content sits on solid surfaces; orange and blue are accents only.
// Pairs are chosen for WCAG contrast (text 4.5:1, borders 3:1); tokens.test.ts verifies them for both palettes.

export const darkColors = {
  background: '#0A0A0B',
  surface: '#161618',
  surfaceRaised: '#202023',
  // Top edge of a card: the prototype's glass highlight, drawn as a hairline.
  highlight: '#3A3A3E',
  text: '#F4F4F5',
  textMuted: '#8E9099',
  primary: '#F2F2F4',
  primaryText: '#111214',
  secondary: '#202023',
  secondaryText: '#F4F4F5',
  accent: '#FF7A1A',
  accentContrast: '#140800',
  accentSurface: '#2A1A0E',
  info: '#2E9BFF',
  infoContrast: '#0B0C0E',
  border: '#6B7079',
  divider: '#262628',
  track: '#2A2A2D',
  danger: '#C81E3C',
  dangerContrast: '#FFFFFF',
  dangerSurface: '#371E29',
  dangerText: '#FF6B85',
  disabled: '#202023',
  disabledText: '#8E9099',
} as const;

export type Palette = { readonly [K in keyof typeof darkColors]: string };

export const lightColors: Palette = {
  background: '#F2EFE6',
  surface: '#FFFFFF',
  surfaceRaised: '#E9E5DA',
  highlight: '#FFFFFF',
  text: '#121318',
  textMuted: '#5F616B',
  primary: '#121318',
  primaryText: '#FFFFFF',
  secondary: '#E9E5DA',
  secondaryText: '#121318',
  accent: '#B94E00',
  accentContrast: '#FFFFFF',
  accentSurface: '#F7E3D3',
  info: '#1559B8',
  infoContrast: '#FFFFFF',
  border: '#7A7C85',
  divider: '#D9D4C7',
  track: '#E4E0D5',
  danger: '#B3122F',
  dangerContrast: '#FFFFFF',
  dangerSurface: '#FBE3E7',
  dangerText: '#9E0F29',
  disabled: '#E9E5DA',
  disabledText: '#55575F',
};

// The app renders the dark palette; the light palette is kept contrast-checked until theme switching lands (ADR 0007).
export const colors = darkColors;
export const COLOR_SCHEME = 'dark' as const;
export const STATUS_BAR_STYLE = 'light' as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 12,
  md: 20,
  lg: 28,
  full: 999,
} as const;

// Brand fonts (ADR 0013): Golos Text for all text, Oswald for the wordmark. One family name per weight, because a custom
// font plus fontWeight renders inconsistently across platforms. The app loads these names at startup.
export const fonts = {
  regular: 'GolosText_400Regular',
  medium: 'GolosText_500Medium',
  semibold: 'GolosText_600SemiBold',
  bold: 'GolosText_700Bold',
  display: 'Oswald_600SemiBold',
} as const;

// Sizes follow the GymBro prototype (h1 28, body 15, sm 13, xs 11, tab label 10).
export const typography = {
  // Brand wordmark only (sign-in): condensed, tight, uppercase.
  hero: { fontFamily: fonts.display, fontSize: 56, lineHeight: 60, letterSpacing: -1 },
  display: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 38, letterSpacing: -0.7 },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 31, letterSpacing: -0.56 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14 },
  tab: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 12 },
} as const;

export const borders = {
  hairline: 1,
  control: 1.5,
} as const;

// Minimum touch target per platform guidance.
export const TOUCH_TARGET_MIN_HEIGHT = 48;

// Floating capsule tab bar: height and gap to the screen edge.
export const tabBar = {
  height: 62,
  inset: spacing.md,
  iconSize: 22,
} as const;

// Wide screens (web, tablets): content keeps a readable column instead of stretching edge to edge.
export const layout = {
  contentMaxWidth: 720,
} as const;

export const icon = {
  size: 22,
  stroke: 1.75,
} as const;

export const tokens = { colors, fonts, spacing, radii, typography, borders, tabBar, layout, icon, TOUCH_TARGET_MIN_HEIGHT } as const;
export type Tokens = typeof tokens;
export type ColorToken = keyof typeof darkColors;
export type TypographyVariant = keyof typeof typography;
