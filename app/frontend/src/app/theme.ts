import { createTheme } from '@mui/material/styles';

const INK = '#0D0D0D';
const SURFACE = '#1A1A1A';
const CONTROL = '#2B2B2B';
const CONTROL_HOVER = '#3A3A3A';
const WHITE = '#FFFFFF';

/** Colours of a talent card: deep background, soft text, and a pale tag with dark text. */
export interface Tone {
  readonly background: string;
  readonly accent: string;
  readonly text: string;
  readonly tag: string;
  readonly tagText: string;
}

const TONES = [
  { background: '#271C00', accent: '#5C4300', text: '#FFF1C2', tag: '#FFFBEB', tagText: '#4A3600' },
  { background: '#420013', accent: '#8A0A30', text: '#FFD6E0', tag: '#FFF1F4', tagText: '#7A0024' },
  { background: '#002800', accent: '#0A5C14', text: '#C9F7CD', tag: '#EFFFF0', tagText: '#0A4A10' },
  { background: '#1B0063', accent: '#3D17B8', text: '#DDD3FF', tag: '#F6F3FF', tagText: '#2E0F94' },
  { background: '#00263A', accent: '#005A85', text: '#C2EBFF', tag: '#EDF9FF', tagText: '#00456B' },
  { background: '#3D1500', accent: '#8A3300', text: '#FFDCC7', tag: '#FFF4ED', tagText: '#702A00' },
] as const satisfies readonly Tone[];

/** Gives each candidate the same colour on the list and on their profile. It has no meaning. */
export function toneOf(candidateId: string): Tone {
  const sum = [...candidateId].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return TONES[sum % TONES.length] ?? TONES[0];
}

/**
 * Look: near-black page, borderless grey panels, very large light headings, pill buttons, and
 * magenta only for the main action. Every text colour has a contrast of at least 4.5:1.
 */
export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#F05CFF', contrastText: '#2B0033' },
    success: { main: '#7BE88A' },
    warning: { main: '#FFC94D' },
    error: { main: '#FF8FA8' },
    background: { default: INK, paper: SURFACE },
    text: { primary: WHITE, secondary: '#B3B3B3' },
    divider: CONTROL,
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: "'Figtree Variable', system-ui, sans-serif",
    h1: {
      fontSize: 'clamp(2.75rem, 7vw, 5rem)',
      fontWeight: 400,
      lineHeight: 1.05,
      letterSpacing: '-0.02em',
    },
    h2: { fontSize: '1.625rem', fontWeight: 400, letterSpacing: '-0.01em' },
    h3: { fontSize: '1.75rem', fontWeight: 400, lineHeight: 1.15 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, paddingInline: 18, flexShrink: 0 },
        // Secondary actions are grey pills, so magenta always marks the main one.
        outlined: {
          border: 0,
          color: WHITE,
          backgroundColor: CONTROL,
          '&:hover': { backgroundColor: CONTROL_HOVER },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { backgroundColor: SURFACE },
        notchedOutline: { borderColor: '#6B6B6B' },
      },
    },
  },
});
