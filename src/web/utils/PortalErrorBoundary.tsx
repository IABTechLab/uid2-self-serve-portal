import { useCallback } from 'react';

import { ErrorView } from '../components/Core/ErrorView/ErrorView';
import { ToastContainerWrapper } from '../components/Core/Popups/Toast';
import { useKeycloak } from '../contexts/KeycloakProvider';
import { toastOnError } from './apiError';
import { errorHandler, RenderedErrorProps } from './errorHandler';

import './PortalErrorBoundary.scss';

function PortalErrorComponent(props: Readonly<RenderedErrorProps>) {
  const { errorId, errorHash } = props;

  const { keycloak, initialized } = useKeycloak();
  const logout = useCallback(() => {
    // keycloak-js cannot log out until init() has run.
    if (!initialized) return;
    keycloak
      ?.logout()
      .catch(toastOnError('Could not log out. Please refresh the page and try again.'));
  }, [keycloak, initialized]);

  return (
    <div className='portal-error-boundary'>
      <button className='logout-button' type='button' onClick={logout}>
        Log Out
      </button>
      <ErrorView errorId={errorId} errorHash={errorHash} />
      {/* The app's toast container is unmounted while this error view is shown. */}
      <ToastContainerWrapper />
    </div>
  );
}

export const PortalErrorBoundary = errorHandler(PortalErrorComponent);
