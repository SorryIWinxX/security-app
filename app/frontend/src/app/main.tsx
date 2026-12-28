import '@fontsource-variable/figtree/wght.css';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { RecruiterProvider } from '@/app/recruiter-provider';
import { theme } from '@/app/theme';
import { CandidateList } from '@/components/candidates/list';
import { CandidateProfileView } from '@/components/candidates/profile';
import { FeedbackProvider } from '@/components/ui/feedback';
import { Layout } from '@/components/ui/layout';

const root = document.getElementById('root');
if (root === null) throw new Error('index.html has no #root element.');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <FeedbackProvider>
          <RecruiterProvider>
            {/* With transitions the search text lags behind the URL and fast typing loses letters. */}
            <BrowserRouter useTransitions={false}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/candidates/:id" element={<CandidateProfileView />} />
                  <Route path="*" element={<CandidateList />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </RecruiterProvider>
        </FeedbackProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
);
