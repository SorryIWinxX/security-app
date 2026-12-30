import { Box, Link, Paper, Stack, Typography } from '@mui/material';
import type React from 'react';
import { Link as RouterLink } from 'react-router';

export function Rows({ label, children }: { readonly label: string; readonly children: React.ReactNode }) {
  return (
    <Stack component="ul" aria-label={label} spacing={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {children}
    </Stack>
  );
}

interface Properties {
  readonly title: string;
  readonly to?: string;
  readonly details: React.ReactNode;
  readonly status: React.ReactNode;
  readonly actions?: React.ReactNode;
  readonly children?: React.ReactNode;
}

/** One thing in a list: what it is, its status and what can be done with it. */
export function Row({ title, to, details, status, actions, children }: Properties) {
  return (
    <Paper component="li" elevation={0} sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
        <Box sx={{ flex: '1 1 260px', minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography variant="h3" component="h2" sx={{ fontSize: '1.375rem' }}>
            {to === undefined ? (
              title
            ) : (
              <Link component={RouterLink} to={to} underline="hover">
                {title}
              </Link>
            )}
          </Typography>
          <Typography color="textSecondary">{details}</Typography>
        </Box>
        {status}
        {actions !== undefined && (
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
            {actions}
          </Stack>
        )}
      </Box>
      {children}
    </Paper>
  );
}
