import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { goToApplication } from '@/components/candidates/application-anchor';
import { BlockNotice } from '@/components/ui/block-notice';
import { Section } from '@/components/ui/section';
import { useAddApplication } from '@/hooks/use-applications';
import type { Candidate, OpeningOption } from '@/models/candidate';

interface Properties {
  readonly candidate: Candidate;
  readonly openings: readonly OpeningOption[];
}

/** Every opening with its answer: a button to add the candidate, or why that is not possible. */
export function OpeningsSection({ candidate, openings }: Properties) {
  const add = useAddApplication(candidate);

  return (
    <Section title="Add to an opening">
      <Stack component="ul" divider={<Divider component="li" aria-hidden />} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {openings.map((opening) => {
          const [blockingId] = opening.addBlock?.applicationIds ?? [];
          return (
            <Box
              component="li"
              key={opening.id}
              sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 2 }}
            >
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontWeight: 500, fontSize: '1.125rem' }}>{opening.title}</Typography>
                <Typography variant="body2" color="textSecondary">
                  {opening.client.name}
                </Typography>
                {opening.addBlock !== null && <BlockNotice block={opening.addBlock} />}
              </Box>
              {opening.addBlock === null && (
                <Button
                  variant="contained"
                  aria-label={`Add to ${opening.title}`}
                  loading={add.isPending && add.variables.id === opening.id}
                  disabled={add.isPending}
                  onClick={() => {
                    add.mutate(opening);
                  }}
                >
                  Add
                </Button>
              )}
              {blockingId !== undefined && (
                <Button
                  variant="outlined"
                  aria-label={`Show the application that blocks ${opening.title}`}
                  onClick={() => {
                    goToApplication(blockingId);
                  }}
                >
                  Show it
                </Button>
              )}
            </Box>
          );
        })}
      </Stack>
    </Section>
  );
}
