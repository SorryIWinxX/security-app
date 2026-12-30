import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { Section } from '@/components/ui/section';
import { useUpdateSummary } from '@/hooks/use-candidates';
import type { Candidate } from '@/models/candidate';
import { type SummaryFormValues, summarySchema } from '@/validations/summary';

interface Properties {
  readonly candidate: Candidate;
  readonly editing: boolean;
  readonly onEdit: () => void;
  readonly onClose: () => void;
}

export function SummarySection({ candidate, editing, onEdit, onClose }: Properties) {
  const empty = candidate.summary === '';
  return (
    <Section
      title="Resumen"
      action={!editing && <Button variant="outlined" onClick={onEdit}>{empty ? 'Añadir resumen' : 'Editar'}</Button>}
    >
      {editing ? (
        <SummaryForm candidate={candidate} onClose={onClose} />
      ) : (
        <Typography color={empty ? 'textSecondary' : 'textPrimary'} sx={{ whiteSpace: 'pre-line' }}>
          {empty ? 'Aún sin resumen. Hace falta para presentar a un cliente.' : candidate.summary}
        </Typography>
      )}
    </Section>
  );
}

function SummaryForm({ candidate, onClose }: Pick<Properties, 'candidate' | 'onClose'>) {
  const update = useUpdateSummary(candidate.id);
  const { register, handleSubmit, formState } = useForm<SummaryFormValues>({
    resolver: zodResolver(summarySchema),
    defaultValues: { summary: candidate.summary },
  });
  const save = handleSubmit(({ summary }) => {
    update.mutate(summary, { onSuccess: onClose });
  });

  return (
    <Stack component="form" noValidate spacing={2} onSubmit={(event) => void save(event)}>
      <TextField
        {...register('summary')}
        label="Resumen"
        multiline
        minRows={3}
        // The recruiter asked for the editor, maybe from further down the page: take them there.
        autoFocus
        error={formState.errors.summary !== undefined}
        helperText={formState.errors.summary?.message}
      />
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" loading={update.isPending}>
          Guardar resumen
        </Button>
        <Button variant="outlined" onClick={onClose}>Cancelar</Button>
      </Stack>
    </Stack>
  );
}
