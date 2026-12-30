import { Container, Typography } from '@mui/material';
import { BRAND } from '@/app/brand';

const SECTIONS = [
  { title: 'Qué guardamos', text: 'Tu correo, nombre, ciudad, cargo que buscas, resumen y postulaciones. La contraseña se guarda cifrada con una función de un solo sentido: nadie puede leerla.' },
  { title: 'Para qué lo usamos', text: 'Para que las empresas evalúen tus postulaciones y puedan escribirte. No lo usamos para nada más.' },
  { title: 'Quién lo ve', text: 'Solo las empresas a las que te postulas ven tu perfil y tu correo; si retiras la postulación, dejan de verlos. El administrador ve tu nombre, correo y ciudad para gestionar las cuentas. Otros aspirantes nunca ven tus datos.' },
  { title: 'Tus derechos', text: 'La Ley 1581 de 2012 te permite conocer, actualizar y suprimir tus datos, y retirar tu autorización. Hazlo cuando quieras desde Mi perfil: puedes editarlos, descargar una copia o eliminar tu cuenta.' },
] as const;

export function Privacy() {
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 3, md: 6 } }}>
      <Typography variant="h1">
        Tratamiento de datos personales
      </Typography>
      <Typography color="textSecondary" sx={{ mt: 1 }}>
        {BRAND} es un proyecto de demostración. Este texto describe lo que hace la aplicación y no reemplaza una política revisada por un abogado.
      </Typography>
      {SECTIONS.map(({ title, text }) => (
        <section key={title}>
          <Typography variant="h2" sx={{ mt: 3, mb: 0.5 }}>
            {title}
          </Typography>
          <Typography>{text}</Typography>
        </section>
      ))}
    </Container>
  );
}
