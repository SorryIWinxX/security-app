import { Box, Container, type ContainerProps, Skeleton, Typography } from '@mui/material';
import type React from 'react';
import { FadeIn } from '@/components/ui/fade-in';
import { LoadError } from '@/components/ui/load-error';

interface Properties {
  readonly title: string;
  readonly action?: React.ReactNode;
  readonly maxWidth?: ContainerProps['maxWidth'];
  readonly children: React.ReactNode;
}

/** A page of a private area: its title, the main action, and the content. */
export function Page({ title, action, maxWidth = 'lg', children }: Properties) {
  return (
    <Container maxWidth={maxWidth} sx={{ py: { xs: 3, md: 5 } }}>
      <FadeIn>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 4 }}>
          <Typography variant="h1" sx={{ mr: 'auto', fontSize: 'clamp(2.25rem, 5vw, 3.75rem)', overflowWrap: 'anywhere' }}>
            {title}
          </Typography>
          {action}
        </Box>
        {children}
      </FadeIn>
    </Container>
  );
}

interface Query {
  readonly data: unknown;
  readonly error: Error | null;
  readonly refetch: () => Promise<unknown>;
}

/** What a page shows while its data is not there. */
export function Pending({ query: { data, error, refetch } }: { readonly query: Query }) {
  if (error !== null) return <LoadError message={error.message} onRetry={() => void refetch()} />;
  return data === undefined ? <Skeleton variant="rounded" height={320} /> : null;
}
