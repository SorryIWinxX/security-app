import BlockIcon from '@mui/icons-material/Block';
import { Box, Typography } from '@mui/material';
import type { Block } from '@/models/candidate';

/** The reason an action is blocked, followed by what to do about it. */
export function BlockNotice({ block }: { readonly block: Block }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
      <BlockIcon color="warning" fontSize="small" aria-hidden />
      <Typography variant="body2">
        <Box component="span" sx={{ color: 'warning.main', fontWeight: 500 }}>
          {block.message}
        </Box>{' '}
        {block.action}
      </Typography>
    </Box>
  );
}
