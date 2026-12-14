import { type ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';

import { MatchProvider } from '~/contexts';
import { useAuth } from '~/helpers';
import { AppLayout } from '~/layouts';
import { HomePage, LoginPage, MatchFormPage, MatchPage } from '~/pages';

function PublicRouter(): ReactNode {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="*" element={<LoginPage />} />
      </Route>
    </Routes>
  );
}

function AuthRoutes(): ReactNode {
  return (
    <MatchProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/new" element={<MatchFormPage />} />
          <Route path="/match/:matchId" element={<MatchPage />} />
        </Route>
      </Routes>
    </MatchProvider>
  );
}

export function Router(): ReactNode {
  const { isAuthenticated } = useAuth();

  return <BrowserRouter>{isAuthenticated ? <AuthRoutes /> : <PublicRouter />}</BrowserRouter>;
}
