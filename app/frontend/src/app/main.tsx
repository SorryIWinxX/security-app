import '@fontsource-variable/figtree/wght.css';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { z } from 'zod';
import { theme } from '@/app/theme';
import { SessionGate } from '@/components/auth/session-gate';
import { CandidateList } from '@/components/candidates/list';
import { CandidateProfileView } from '@/components/candidates/profile';
import { FeedbackProvider } from '@/components/ui/feedback';
import { Layout } from '@/components/ui/layout';
import { sessionStore } from '@/services/session';

// Zod would try `eval` to go faster, and the Content-Security-Policy does not allow it.
z.config({ jitless: true });

const root = document.getElementById('root');
if (root === null) throw new Error('index.html has no #root element.');

const queryClient = new QueryClient();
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
          <SessionGate>
            {/* With transitions the search text lags behind the URL and fast typing loses letters. */}
            <BrowserRouter useTransitions={false}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/candidates/:id" element={<CandidateProfileView />} />
                  <Route path="*" element={<CandidateList />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </SessionGate>
        </FeedbackProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
