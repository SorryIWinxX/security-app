import { Box, Button, TextField } from '@mui/material';
import { useNavigate } from 'react-router';

interface Properties {
  readonly search?: string;
  readonly city?: string;
}

/** The two questions of every job search. It opens the results, where the filters are. */
export function JobSearch({ search = '', city = '' }: Properties) {
  const navigate = useNavigate();
  const submit = (event: React.SyntheticEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const query = new URLSearchParams();
    for (const name of ['search', 'city']) {
      const value = form.get(name);
      if (typeof value === 'string' && value.trim() !== '') query.set(name, value.trim());
    }
    void navigate(`/empleos?${query.toString()}`);
  };

  return (
    <Box
      component="form"
      role="search"
      onSubmit={submit}
      sx={{
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: { sm: '3fr 2fr auto' },
      }}
    >
      <TextField
        name="search"
        label="Cargo, empresa o palabra clave"
        defaultValue={search}
        slotProps={{ htmlInput: { maxLength: 100 } }}
      />
      <TextField
        name="city"
        label="Ciudad"
        defaultValue={city}
        slotProps={{ htmlInput: { maxLength: 100 } }}
      />
      <Button type="submit" variant="contained" size="large" sx={{ px: 4, minHeight: 56 }}>
        Buscar empleo
      </Button>
    </Box>
  );
}
