import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Paper, Stack, TextField } from '@mui/material';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { Page, Pending } from '@/components/ui/page';
import { useOwnOpening, useSaveOpening } from '@/hooks/use-company';
import { CONTRACT_LABELS, WORK_MODE_LABELS } from '@/models/job';
import type { OwnOpening } from '@/models/opening';
import { type OpeningInput, openingSchema, type OpeningValues } from '@/validations/company';

export function NewOpening() {
  return (
    <Page title="Publicar vacante" maxWidth="md">
      <OpeningForm />
    </Page>
  );
}

export function EditOpening() {
  const { id = '' } = useParams();
  const query = useOwnOpening(id);
  return (
    <Page title="Editar vacante" maxWidth="md">
      <Pending query={query} />
      {query.data !== undefined && <OpeningForm key={id} opening={query.data.opening} />}
    </Page>
  );
}

const PAIR = { display: 'grid', gap: 2.5, gridTemplateColumns: { sm: '1fr 1fr' } } as const;

function OpeningForm({ opening }: { readonly opening?: OwnOpening }) {
  const navigate = useNavigate();
  const save = useSaveOpening(opening?.id);
  const { register, handleSubmit, formState } = useForm<OpeningInput, unknown, OpeningValues>({
    resolver: zodResolver(openingSchema),
    defaultValues: {
      title: opening?.title ?? '',
      city: opening?.city ?? '',
      workMode: opening?.workMode ?? 'onsite',
      contract: opening?.contract ?? 'indefinite',
      salaryMin: opening?.salaryMin?.toString() ?? '',
      salaryMax: opening?.salaryMax?.toString() ?? '',
      description: opening?.description ?? '',
    },
  });
  const { errors } = formState;
  const submit = handleSubmit((values) => {
    save.mutate(values, { onSuccess: ({ id }) => void navigate(`/empresa/vacantes/${id}`) });
  });
  const field = (name: keyof OpeningInput, label: string, hint?: string) => ({
    ...register(name),
    label,
    error: errors[name] !== undefined,
    helperText: errors[name]?.message ?? hint,
  });
  const select = { select: { native: true }, inputLabel: { shrink: true } };

  return (
    <Paper elevation={0} sx={{ p: { xs: 2.5, md: 4 } }}>
      <Stack component="form" noValidate spacing={2.5} onSubmit={(event) => void submit(event)}>
        <TextField {...field('title', 'Cargo', 'Por ejemplo, auxiliar contable.')} />
        <TextField {...field('city', 'Ciudad')} />
        <Box sx={PAIR}>
          <TextField {...field('workMode', 'Modalidad')} select slotProps={select}>
            {Object.entries(WORK_MODE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </TextField>
          <TextField {...field('contract', 'Tipo de contrato')} select slotProps={select}>
            {Object.entries(CONTRACT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </TextField>
        </Box>
        <Box sx={PAIR}>
          <TextField
            {...field('salaryMin', 'Salario mínimo', 'Pesos al mes. Vacío: a convenir.')}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
          <TextField
            {...field('salaryMax', 'Salario máximo')}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
        </Box>
        <TextField {...field('description', 'Descripción', 'Funciones, requisitos y horario.')} multiline minRows={6} />
        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" size="large" loading={save.isPending}>
            {opening === undefined ? 'Publicar' : 'Guardar cambios'}
          </Button>
          <Button
            component={Link}
            to={opening === undefined ? '/empresa' : `/empresa/vacantes/${opening.id}`}
            variant="outlined"
            size="large"
          >
            Cancelar
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
}
