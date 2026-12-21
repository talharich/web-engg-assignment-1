import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth.jsx';
import { ConfirmProvider } from './components/ConfirmDialog.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { Layout, RequireRole } from './components/Layout.jsx';
import ProgrammePage from './pages/ProgrammePage.jsx';
import SessionPage from './pages/SessionPage.jsx';
import SessionEditorPage from './pages/SessionEditorPage.jsx';
import SummaryPage from './pages/SummaryPage.jsx';
import { MySessionsPage, ReviewPage, SchedulePage } from './pages/ListPages.jsx';
import { LoginPage, SignupPage } from './pages/AuthPages.jsx';
import { NotFound } from './components/ui.jsx';
import './styles.css';

const ORGANISERS = ['organiser', 'chair'];

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<ProgrammePage />} />
                <Route path="summary" element={<SummaryPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route path="signup" element={<SignupPage />} />
                <Route path="sessions/:id" element={<SessionPage />} />
                <Route path="schedule" element={<RequireRole><SchedulePage /></RequireRole>} />
                <Route path="my-sessions" element={<RequireRole roles={ORGANISERS}><MySessionsPage /></RequireRole>} />
                <Route path="sessions/new" element={<RequireRole roles={ORGANISERS}><SessionEditorPage /></RequireRole>} />
                <Route path="sessions/:id/edit" element={<RequireRole roles={ORGANISERS}><SessionEditorPage /></RequireRole>} />
                <Route path="review" element={<RequireRole roles={['chair']}><ReviewPage /></RequireRole>} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
