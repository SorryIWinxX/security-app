import '@fontsource-variable/figtree/wght.css';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { z } from 'zod';
import { theme } from '@/app/theme';
import { LoginView } from '@/components/auth/login';
import { OnlyAnonymous, RequireAccount } from '@/components/auth/session-gate';
import { SignUpView } from '@/components/auth/sign-up';
import { CandidateList } from '@/components/candidates/list';
import { CandidateProfileView } from '@/components/candidates/profile';
import { Jobs } from '@/components/portal/jobs';
import { Landing } from '@/components/portal/landing';
import { PortalLayout } from '@/components/portal/layout';
import { MyApplications } from '@/components/portal/my-applications';
import { MyProfile } from '@/components/portal/my-profile';
import { Privacy } from '@/components/portal/privacy';
import { FeedbackProvider } from '@/components/ui/feedback';
import { Layout } from '@/components/ui/layout';
import { ResponseError } from '@/services/http';
import { sessionStore } from '@/services/session';

// Zod would try `eval` to go faster, and the Content-Security-Policy does not allow it.
z.config({ jitless: true });

const root = document.getElementById('root');
if (root === null) throw new Error('index.html has no #root element.');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failures, error) =>
        failures < 2 && !(error instanceof ResponseError && error.status < 500),
    },
  },
});
// Nothing that one account loaded stays for the next one.
sessionStore.subscribe(() => {
  if (sessionStore.get().token === null) queryClient.clear();
});

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <FeedbackProvider>
          {/* With transitions the search text lags behind the URL and fast typing loses letters. */}
          <BrowserRouter useTransitions={false}>
            <Routes>
              <Route element={<PortalLayout />}>
                <Route path="/" element={<Landing />} />
                <Route path="/empleos/:id?" element={<Jobs />} />
                <Route path="/privacidad" element={<Privacy />} />
                <Route element={<OnlyAnonymous />}>
                  <Route path="/ingresar" element={<LoginView />} />
                  <Route path="/registro" element={<SignUpView />} />
                </Route>
                <Route element={<RequireAccount area="candidate" />}>
                  <Route path="/mis-postulaciones" element={<MyApplications />} />
                  <Route path="/mi-perfil" element={<MyProfile />} />
                </Route>
              </Route>
              <Route element={<RequireAccount area="staff" />}>
                <Route path="/panel" element={<Layout />}>
                  <Route index element={<CandidateList />} />
                  <Route path="candidates/:id" element={<CandidateProfileView />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </FeedbackProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
