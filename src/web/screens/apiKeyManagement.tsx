import { Suspense, useContext, useState } from 'react';
import { Await, NavLink, useRevalidator } from 'react-router-dom';

import KeyCreationDialog from '../components/ApiKeyManagement/KeyCreationDialog';
import { OnApiKeyDisable } from '../components/ApiKeyManagement/KeyDisableDialog';
import { OnApiKeyEdit } from '../components/ApiKeyManagement/KeyEditDialog';
import KeyTable from '../components/ApiKeyManagement/KeyTable';
import { Loading } from '../components/Core/Loading/Loading';
import { SuccessToast } from '../components/Core/Popups/Toast';
import { ScreenContentContainer } from '../components/Core/ScreenContentContainer/ScreenContentContainer';
import { ParticipantContext } from '../contexts/ParticipantProvider';
import {
  CreateApiKey,
  CreateApiKeyFormDTO,
  DisableApiKey,
  EditApiKey,
} from '../services/apiKeyService';
import {
  GetParticipantApiKey,
  GetParticipantApiKeys,
  GetParticipantApiRoles,
} from '../services/participant';
import { handleErrorToast } from '../utils/apiError';
import { makeParticipantLoader, useTypedLoaderData } from '../utils/loaderHelpers';
import { resolveAll } from '../utils/resolveAll';
import { RouteErrorBoundary } from '../utils/RouteErrorBoundary';
import { PortalRoute } from './routeUtils';

const loader = makeParticipantLoader((participantId) => {
  const apiKeys = GetParticipantApiKeys(participantId);
  const apiRoles = GetParticipantApiRoles(participantId);
  return { apiKeysAndRoles: resolveAll({ apiKeys, apiRoles }) };
});

function ApiKeyManagement() {
  const [showKeyCreationDialog, setShowKeyCreationDialog] = useState<boolean>(false);
  const data = useTypedLoaderData<typeof loader>();
  const { participant } = useContext(ParticipantContext);

  const reloader = useRevalidator();

  const onKeyCreation = async (form: CreateApiKeyFormDTO) => {
    try {
      const keySecret = await CreateApiKey(form, participant!.id);
      reloader.revalidate().catch(() => {});
      return keySecret;
    } catch (e) {
      handleErrorToast(e);
    }
  };

  const onKeyEdit: OnApiKeyEdit = async (form, setApiKey) => {
    try {
      await EditApiKey(form, participant!.id);
      setApiKey(await GetParticipantApiKey(form.keyId, participant!.id));
      SuccessToast('Your key has been updated');
    } catch (e) {
      handleErrorToast(e);
    }
  };

  const onKeyDisable: OnApiKeyDisable = async (apiKey) => {
    try {
      await DisableApiKey(apiKey, participant!.id);
      reloader.revalidate().catch(() => {});
      SuccessToast('Your key has been deleted.');
    } catch (e) {
      handleErrorToast(e);
    }
  };

  const onKeyCreationDialogChange = () => {
    setShowKeyCreationDialog(!showKeyCreationDialog);
  };

  return (
    <>
      <h1>API Keys</h1>
      <p className='heading-details'>
        View and manage your API keys for client-server or server-side integrations. For more
        information, see{' '}
        <a
          target='_blank'
          className='outside-link'
          href='https://unifiedid.com/docs/portal/api-keys'
          rel='noreferrer'
        >
          managing and rotating API keys
        </a>
        .
      </p>
      <div>
        For an implementation option that generates UID2 tokens on the client side, go to{' '}
        <NavLink
          to={`/participant/${participant?.id}/clientSideIntegration`}
          className='outside-link'
        >
          Client-Side Integration
        </NavLink>
        .
      </div>
      <ScreenContentContainer>
        <Suspense fallback={<Loading />}>
          <Await resolve={data.apiKeysAndRoles}>
            {(loadedData) => (
              <>
                <KeyTable
                  apiKeys={loadedData.apiKeys}
                  onKeyEdit={onKeyEdit}
                  onKeyDisable={onKeyDisable}
                  availableRoles={loadedData.apiRoles}
                />
                {loadedData.apiRoles.length > 0 && (
                  <div className='create-new-key'>
                    <button
                      className='small-button'
                      type='button'
                      onClick={onKeyCreationDialogChange}
                    >
                      Add API Key
                    </button>
                    {showKeyCreationDialog && (
                      <KeyCreationDialog
                        availableRoles={loadedData.apiRoles}
                        onKeyCreation={onKeyCreation}
                        onOpenChange={onKeyCreationDialogChange}
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </Await>
        </Suspense>
      </ScreenContentContainer>
    </>
  );
}

export const ApiKeyManagementRoute: PortalRoute = {
  path: '/participant/:participantId/apiKeys',
  description: 'API Keys',
  element: <ApiKeyManagement />,
  errorElement: <RouteErrorBoundary />,
  loader,
};
