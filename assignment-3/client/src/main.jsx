import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth.jsx';
import { ConfirmProvider } from './components/ConfirmDialog.jsx';
import { Layout, RequireRole } from './components/Layout.jsx';
import ProgrammePage from './pages/ProgrammePage.jsx';
import SessionEditorPage from './pages/SessionEditorPage.jsx';
import SummaryPage from './pages/SummaryPage.jsx';
import { MySessionsPage, ReviewPage, SchedulePage } from './pages/ListPages.jsx';
import { LoginPage, SignupPage } from './pages/AuthPages.jsx';
import { Empty } from './components/ui.jsx';
import './styles.css';

const ORGANISERS = ['organiser', 'chair'];

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ConfirmProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<ProgrammePage />} />
              <Route path="summary" element={<SummaryPage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="signup" element={<SignupPage />} />
              <Route path="schedule" element={<RequireRole><SchedulePage /></RequireRole>} />
              <Route path="my-sessions" element={<RequireRole roles={ORGANISERS}><MySessionsPage /></RequireRole>} />
              <Route path="sessions/new" element={<RequireRole roles={ORGANISERS}><SessionEditorPage /></RequireRole>} />
              <Route path="sessions/:id/edit" element={<RequireRole roles={ORGANISERS}><SessionEditorPage /></RequireRole>} />
              <Route path="review" element={<RequireRole roles={['chair']}><ReviewPage /></RequireRole>} />
              <Route path="*" element={<Empty>That page does not exist. <Link to="/">Back to the programme</Link>.</Empty>} />
            </Route>
          </Routes>
        </ConfirmProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
