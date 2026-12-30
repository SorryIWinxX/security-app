import { Alert, Button } from '@mui/material';

interface Properties {
  readonly message: string;
  readonly onRetry: () => void;
}

export function LoadError({ message, onRetry }: Properties) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Reintentar
        </Button>
      }
    >
      {message}
    </Alert>
  );
}
