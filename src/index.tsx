import { useCallback } from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, Navigate, RouteObject, RouterProvider } from 'react-router-dom';

import { App } from './web/App';
import { setAuthToken } from './web/axios';
import { CurrentUserProvider } from './web/contexts/CurrentUserProvider';
import { AuthClientTokens, KeycloakProvider } from './web/contexts/KeycloakProvider';
import { initializeFaro } from './web/initializeFaro';
import keycloak from './web/Keycloak';
import { configureLogging } from './web/logging';
import { reportWebVitals } from './web/reportWebVitals';
import { Routes } from './web/screens/routes';
import { revalidateIfLoaderError } from './web/utils/erroredRouteHelper';
import { waitForDataOnRevalidation } from './web/utils/loaderHelpers';
import { PortalErrorBoundary } from './web/utils/PortalErrorBoundary';

import './web/index.scss';

configureLogging();
// Telemetry is best-effort; the portal must load even if Faro fails to start.
initializeFaro().catch(() => {});
const routes: RouteObject[] = [
  {
    // Re-direct legacy routes
    path: '/dashboard/*',
    element: <Navigate to='/' replace />,
  },
  {
    element: (
      <PortalErrorBoundary>
        <CurrentUserProvider>
          <App />
        </CurrentUserProvider>
      </PortalErrorBoundary>
    ),
    children: Routes,
  },
];
const router = createBrowserRouter(routes, { dataStrategy: waitForDataOnRevalidation });
const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);

function Root() {
  const onUpdateToken = useCallback((tokens: AuthClientTokens) => {
    if (tokens.token) {
      setAuthToken(tokens.token);
      revalidateIfLoaderError(router);
    }
  }, []);

  return (
    <KeycloakProvider
      authClient={keycloak}
      initOptions={{
        checkLoginIframe: false,
      }}
      onTokens={onUpdateToken}
    >
      {/* Router updates render immediately, not as transitions: a transition would keep the
          previous participant's screen on display while a newly selected participant's data
          loads, and would hang on any <Await> promise created during render. */}
      <RouterProvider router={router} useTransitions={false} />
    </KeycloakProvider>
  );
}
root.render(<Root />);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
