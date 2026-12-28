import { Box, Paper, Typography } from '@mui/material';
import React from 'react';

interface Properties {
  readonly title: string;
  readonly action?: React.ReactNode;
  readonly children: React.ReactNode;
}

export function Section({ title, action, children }: Properties) {
  const titleId = React.useId();
  return (
    <Paper component="section" elevation={0} aria-labelledby={titleId} sx={{ p: { xs: 2.5, md: 3 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography id={titleId} variant="h2">
          {title}
        </Typography>
        {action}
      </Box>
      {children}
    </Paper>
  );
}
