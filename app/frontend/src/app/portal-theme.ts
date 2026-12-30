import { createTheme } from '@mui/material/styles';

/** Name of the public site. Change it here and in `index.html`. */
export const BRAND = 'Rumbo';

export const PINE = '#0B3D33';
export const LIME = '#D8F26B';
const PAPER = '#F4F6F1';

/** The public site: light and calm for long reading. Lime only marks the search on dark green. */
export const portalTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#0B5D4B', contrastText: '#FFFFFF' },
    secondary: { main: LIME, contrastText: PINE },
    background: { default: PAPER, paper: '#FFFFFF' },
    text: { primary: '#14231F', secondary: '#51625C' },
    divider: '#DCE3DC',
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: "'Figtree Variable', system-ui, sans-serif",
    h1: {
      fontSize: 'clamp(2.25rem, 5.5vw, 4rem)',
      fontWeight: 700,
      lineHeight: 1.05,
      letterSpacing: '-0.03em',
      textWrap: 'balance',
    },
    h2: { fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 700, letterSpacing: '-0.02em' },
    h3: { fontSize: '1.125rem', fontWeight: 700, lineHeight: 1.3 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiPaper: { defaultProps: { elevation: 0 } },
    MuiOutlinedInput: {
      styleOverrides: { root: { backgroundColor: '#FFFFFF' }, notchedOutline: { borderColor: '#87968F' } },
    },
  },
});
