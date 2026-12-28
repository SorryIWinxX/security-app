import { Box, keyframes } from '@mui/material';
import type React from 'react';

const appear = keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

/** Fades its content in when it mounts, unless the person asked their system for less motion. */
export function FadeIn({ children }: { readonly children: React.ReactNode }) {
  return (
    <Box
      sx={{
        animation: `${appear} 300ms ease-out`,
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }}
    >
      {children}
    </Box>
  );
}
