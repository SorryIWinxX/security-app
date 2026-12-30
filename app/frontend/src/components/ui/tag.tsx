import { Box } from '@mui/material';
import type { Tone } from '@/app/theme';

/** Pale pill with a short fact about a job. */
export function Tag({ tone, label }: { readonly tone: Tone; readonly label: string }) {
  return (
    <Box
      component="span"
      sx={{
        alignSelf: 'flex-start',
        px: 1.5,
        py: 0.5,
        borderRadius: 999,
        bgcolor: tone.tag,
        color: tone.tagText,
        fontWeight: 500,
        fontSize: '0.9375rem',
      }}
    >
      {label}
    </Box>
  );
}
