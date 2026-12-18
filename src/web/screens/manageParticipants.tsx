import { Suspense, useContext, useEffect, useState } from 'react';
import { Await, useNavigate, useRevalidator } from 'react-router-dom';

import { ParticipantDTO } from '../../api/entities/Participant';
import { Loading } from '../components/Core/Loading/Loading';
import { ErrorToast, SuccessToast } from '../components/Core/Popups/Toast';
import { ScreenContentContainer } from '../components/Core/ScreenContentContainer/ScreenContentContainer';
import AddParticipantDialog from '../components/ParticipantManagement/AddParticipantDialog';
import ParticipantManagementTable from '../components/ParticipantManagement/ParticipantManagementTable';
import { CurrentUserContext } from '../contexts/CurrentUserProvider';
import { ParticipantContext } from '../contexts/ParticipantProvider';
import { GetAllEnabledApiRoles } from '../services/apiKeyService';
import {
  AddParticipant,
  AddParticipantForm,
  GetAllParticipants,
  GetUsersDefaultParticipant,
  UpdateParticipant,
  UpdateParticipantForm,
} from '../services/participant';
import { GetAllParticipantTypes } from '../services/participantType';
import { makeLoader, useTypedLoaderData } from '../utils/loaderHelpers';
import { resolveAll } from '../utils/resolveAll';
import { RouteErrorBoundary } from '../utils/RouteErrorBoundary';
import { PortalRoute } from './routeUtils';

import './manageParticipants.scss';

const loader = makeLoader(() => {
  const participantTypes = GetAllParticipantTypes();
  const apiRoles = GetAllEnabledApiRoles();
  return {
    participants: GetAllParticipants(),
    participantTypesAndApiRoles: resolveAll({ participantTypes, apiRoles }),
  };
});

function ManageParticipants() {
  const [showAddParticipantsDialog, setShowAddParticipantsDialog] = useState<boolean>(false);
  const { participant, setParticipant } = useContext(ParticipantContext);
  const { LoggedInUser } = useContext(CurrentUserContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (!LoggedInUser?.user?.isUid2Support && participant) {
      Promise.resolve(navigate(`/participant/${participant.id}/home`)).catch(() => {});
      ErrorToast(`You do not have access to this page. Rerouting back to Home.`);
    }
  });

  const data = useTypedLoaderData<typeof loader>();

  const reloader = useRevalidator();

  const onUpdateParticipant = async (
    form: UpdateParticipantForm,
    updatedParticipant: ParticipantDTO
  ) => {
    await UpdateParticipant(form, updatedParticipant.id);
    // if updating the current user's participant, update the ParticipantContext
    if (updatedParticipant.id === participant?.id) {
      const p = await GetUsersDefaultParticipant();
      setParticipant(p);
    }
    SuccessToast('Participant updated.');
    reloader.revalidate().catch(() => {});
  };

  const onAddParticipant = async (form: AddParticipantForm) => {
    const response = await AddParticipant(form);
    reloader.revalidate().catch(() => {});
    return response;
  };

  const onOpenChangeAddParticipantDialog = () => {
    setShowAddParticipantsDialog(!showAddParticipantsDialog);
  };

  return (
    <div>
      <div className='manage-participants-header'>
        <div className='manage-participants-header-left'>
          <h1>Manage Participants</h1>
          <p className='heading-details'>View and manage UID2 Portal participants.</p>
        </div>
        <div className='manage-participants-header-right'>
          <button type='button' onClick={onOpenChangeAddParticipantDialog}>
            Add Participant
          </button>
        </div>
      </div>
      <ScreenContentContainer>
        <Suspense fallback={<Loading />}>
          <Await resolve={data.participantTypesAndApiRoles}>
            {(loadedData) => (
              <>
                {showAddParticipantsDialog && (
                  <AddParticipantDialog
                    apiRoles={loadedData.apiRoles}
                    participantTypes={loadedData.participantTypes}
                    onAddParticipant={onAddParticipant}
                    onOpenChange={onOpenChangeAddParticipantDialog}
                  />
                )}
                <Suspense fallback={<Loading />}>
                  <Await resolve={data.participants}>
                    {(participants) => (
                      <ParticipantManagementTable
                        participants={participants}
                        apiRoles={loadedData.apiRoles}
                        participantTypes={loadedData.participantTypes}
                        onUpdateParticipant={onUpdateParticipant}
                      />
                    )}
                  </Await>
                </Suspense>
              </>
            )}
          </Await>
        </Suspense>
      </ScreenContentContainer>
    </div>
  );
}

export const ManageParticipantsRoute: PortalRoute = {
  path: '/participant/:participantId/manageParticipants',
  description: 'Manage Participants',
  element: <ManageParticipants />,
  errorElement: <RouteErrorBoundary />,
  loader,
};
