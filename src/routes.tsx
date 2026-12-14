import { lazy, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';

import { MatchProvider } from '~/contexts';
import { useAuth } from '~/helpers';
import { AppLayout } from '~/layouts';

const HomePage = lazy(async () => {
  const { HomePage } = await import('~/pages/HomePage');

  return { default: HomePage };
});

const LoginPage = lazy(async () => {
  const { LoginPage } = await import('~/pages/LoginPage');

  return { default: LoginPage };
});

const MatchFormPage = lazy(async () => {
  const { MatchFormPage } = await import('~/pages/MatchFormPage');

  return { default: MatchFormPage };
});

const MatchPage = lazy(async () => {
  const { MatchPage } = await import('~/pages/MatchPage');

  return { default: MatchPage };
});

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
