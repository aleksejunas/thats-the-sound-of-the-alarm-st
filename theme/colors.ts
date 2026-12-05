// ***** app/theme/colors.ts *****
// Color palette definitions that can be used across the app

export const colorPalette = {
  white: '#ffffff',
  // Main brand colors
  // primary: '#272932',
  primaryWhite: '#ffffff',
  primary: '#4e6e58',
  // primary: '#FFBA49',
  primaryLight: '#818CF8',
  // primaryLight: '#FFFFFF',
  primaryDark: '#D64933',
  // The brand green is too dark to read on the dark background
  primaryOnDark: '#8fbf9f',

  // UI colors
  lightBackground: '#f8fafc',
  lightSurface: '#ffffff',
  lightCard: '#ffffff',
  lightCardHighlight: '#f1f5f9',
  lightBorder: '#e2e8f0',
  lightTextPrimary: '#0f172a',
  lightTextFocusTips: '#ffffff',
  lightTextSecondary: '#64748b',
  lightTextMuted: '#94a3b8',
  lightButtonBackground: '#ffffff',
  lightButtonText: '#0f172a',

  darkBackground: '#0f172a',
  // darkBackground: '#000000',
  darkSurface: '#1e293b',
  darkCard: '#1e293b',
  darkCardHighlight: '#334155',
  darkBorder: '#334155',
  darkTextPrimary: '#f8fafc',
  darkTextFocusTips: '#ffffff',
  darkTextSecondary: '#cbd5e1',
  darkTextMuted: '#94a3b8',
  darkButtonBackground: '#334155',
  darkButtonText: '#f8fafc',

  // System colors
  success: '#22c55e',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#0ea5e9',

  // Additional palette colors
  lilac: '#D0A3BF',
  teaRose: '#D6BBC0',
  skyMagenta1: '#C585B3',
  skyMagenta2: '#BC69AA',
  purpureus: '#AF42AE',
  sunglow: '#FFCA3A',
  bitterSweet: '#FF595E',
  steelBlue: '#1982C4',
  ultraViolet: '#6A4C93',
  pinkLavender: '#D1B1CB',
  hookersGreen: '#4E6E58',
  xhantous: '#FFBA49',
  lightSeaGreen: '#20A39E',
  icterine: '#F0F757',
  spaceCadet: '#34344A',
  dutchWhite: '#F2E3BC',
  carrotOrange: '#F49D37',
  crimson: '#D72638',
  raisinBlack: '#272932',
  redOrange: '#D64933',
  mintCream: '#EAF2EF',
  quinacridoneMagenta: '#912F56',
};

/** The colors of one theme in light or dark mode. */
type ThemeSet = {
  background: string;
  surface: string;
  card: string;
  cardHighlight: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  buttonBackground: string;
  buttonText: string;
  primary: string; // filled buttons, switches that are on
  onPrimary: string; // text and icons on top of primary
  accent: string; // icons and links, readable on the background
};

type Theme = {
  id: string;
  name: string;
  light: ThemeSet;
  dark: ThemeSet;
  /** Font for big numbers (clock, alarm times), or undefined for the normal font. */
  displayFont?: string;
};

// Default is the original green look; its values must stay as they were
const defaultTheme: Theme = {
  id: 'default',
  name: 'Default',
  light: {
    background: colorPalette.lightBackground,
    surface: colorPalette.lightSurface,
    card: colorPalette.lightCard,
    cardHighlight: colorPalette.lightCardHighlight,
    border: colorPalette.lightBorder,
    textPrimary: colorPalette.lightTextPrimary,
    textSecondary: colorPalette.lightTextSecondary,
    textMuted: colorPalette.lightTextMuted,
    buttonBackground: colorPalette.lightButtonBackground,
    buttonText: colorPalette.lightButtonText,
    primary: colorPalette.primary,
    onPrimary: colorPalette.white,
    accent: colorPalette.primary,
  },
  dark: {
    background: colorPalette.darkBackground,
    surface: colorPalette.darkSurface,
    card: colorPalette.darkCard,
    cardHighlight: colorPalette.darkCardHighlight,
    border: colorPalette.darkBorder,
    textPrimary: colorPalette.darkTextPrimary,
    textSecondary: colorPalette.darkTextSecondary,
    textMuted: colorPalette.darkTextMuted,
    buttonBackground: colorPalette.darkButtonBackground,
    buttonText: colorPalette.darkButtonText,
    primary: colorPalette.primary,
    onPrimary: colorPalette.white,
    // The brand green is too dark to read on the dark background
    accent: colorPalette.primaryOnDark,
  },
};

// Black, white and one red accent, like the widget and the alarm screen
const nothingTheme: Theme = {
  id: 'nothing',
  name: 'Nothing',
  displayFont: 'Doto',
  light: {
    background: '#f2f2f2',
    surface: '#ffffff',
    card: '#ffffff',
    cardHighlight: '#e8e8e8',
    border: '#dddddd',
    textPrimary: '#000000',
    textSecondary: '#555555',
    textMuted: '#888888',
    buttonBackground: '#ffffff',
    buttonText: '#000000',
    primary: '#000000',
    onPrimary: '#ffffff',
    accent: '#d71921',
  },
  dark: {
    background: '#000000',
    surface: '#141414',
    card: '#141414',
    cardHighlight: '#262626',
    border: '#2a2a2a',
    textPrimary: '#ffffff',
    textSecondary: '#bbbbbb',
    textMuted: '#777777',
    buttonBackground: '#1f1f1f',
    buttonText: '#ffffff',
    primary: '#ffffff',
    onPrimary: '#000000',
    accent: '#d71921',
  },
};

/** A colored theme: tinted backgrounds, with a fill and a readable accent. */
const tinted = (
  id: string,
  name: string,
  c: {
    lightBackground: string;
    lightHighlight: string;
    darkBackground: string;
    darkCard: string;
    darkHighlight: string;
    primary: string;
    lightAccent: string;
    darkAccent: string;
  },
): Theme => ({
  id,
  name,
  light: {
    ...defaultTheme.light,
    background: c.lightBackground,
    cardHighlight: c.lightHighlight,
    primary: c.primary,
    accent: c.lightAccent,
  },
  dark: {
    ...defaultTheme.dark,
    background: c.darkBackground,
    surface: c.darkCard,
    card: c.darkCard,
    cardHighlight: c.darkHighlight,
    border: c.darkHighlight,
    buttonBackground: c.darkHighlight,
    primary: c.primary,
    accent: c.darkAccent,
  },
});

export const THEMES: Theme[] = [
  defaultTheme,
  nothingTheme,
  tinted('sunrise', 'Sunrise', {
    lightBackground: '#fff8ee',
    lightHighlight: '#fdebd3',
    darkBackground: '#1f1a14',
    darkCard: '#2d251c',
    darkHighlight: '#40352a',
    primary: colorPalette.carrotOrange,
    lightAccent: '#c4610a',
    darkAccent: colorPalette.xhantous,
  }),
  tinted('ocean', 'Ocean', {
    lightBackground: '#f0f7fc',
    lightHighlight: '#dcecf7',
    darkBackground: '#0b1a26',
    darkCard: '#132a3b',
    darkHighlight: '#1f3d54',
    primary: colorPalette.steelBlue,
    lightAccent: colorPalette.steelBlue,
    darkAccent: '#5fb3e8',
  }),
  tinted('lavender', 'Lavender', {
    lightBackground: '#f8f4fb',
    lightHighlight: '#ece2f4',
    darkBackground: '#17121f',
    darkCard: '#241c30',
    darkHighlight: '#352a46',
    primary: colorPalette.ultraViolet,
    lightAccent: colorPalette.ultraViolet,
    darkAccent: '#c8a8e9',
  }),
];

export const DEFAULT_THEME_ID = defaultTheme.id;

// All colors for the chosen theme in dark or light mode
export const getThemedColors = (
  isDarkMode: boolean,
  themeId: string = DEFAULT_THEME_ID,
) => {
  const theme = THEMES.find((t) => t.id === themeId) ?? defaultTheme;
  const set = isDarkMode ? theme.dark : theme.light;
  return {
    background: set.background,
    surface: set.surface,
    card: set.card,
    cardHighlight: set.cardHighlight,
    border: set.border,
    text: {
      primary: set.textPrimary,
      info: colorPalette.info,
      white: colorPalette.white,
      focusTips: colorPalette.white,
      secondary: set.textSecondary,
      muted: set.textMuted,
    },
    button: {
      background: set.buttonBackground,
      text: set.buttonText,
    },
    primary: set.primary,
    onPrimary: set.onPrimary,
    accent: set.accent,
    primaryLight: colorPalette.primaryLight,
    primaryDark: colorPalette.primaryDark,
    success: colorPalette.success,
    warning: colorPalette.warning,
    error: colorPalette.error,
    info: colorPalette.info,
    displayFont: theme.displayFont,
    /** Style for big numbers: the dot font in Nothing. Spread it into a style. */
    displayText: theme.displayFont
      ? { fontFamily: theme.displayFont, fontWeight: 'normal' as const }
      : {},
  };
};

/** The round knob of a Switch: white when on, and visible when off in dark mode. */
export const switchThumb = (isDarkMode: boolean, on: boolean) =>
  on ? '#ffffff' : isDarkMode ? colorPalette.darkTextMuted : '#f4f3f4';

// This type represents the return value of getThemedColors
export type ThemeColors = ReturnType<typeof getThemedColors>;
