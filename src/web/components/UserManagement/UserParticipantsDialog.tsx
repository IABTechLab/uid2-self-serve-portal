import { useEffect, useState } from 'react';

import { UserParticipantDTO } from '../../../api/entities/Participant';
import { UserDTO } from '../../../api/entities/User';
import { GetUserParticipants } from '../../services/participant';
import { toastOnError } from '../../utils/apiError';
import { Dialog } from '../Core/Dialog/Dialog';
import { Loading } from '../Core/Loading/Loading';
import UserParticipantsTable from './UserPartcipantsTable';

type UserParticipantsDialogProps = Readonly<{
  user: UserDTO;
  onOpenChange: () => void;
}>;

function UserParticipantsDialog({ user, onOpenChange }: UserParticipantsDialogProps) {
  const [userParticipants, setUserParticipants] = useState<UserParticipantDTO[]>();
  const [elevatedRole, setElevatedRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const getParticipants = async () => {
      const { participants, elevatedRole: elevatedRoleFromKeycloak } =
        await GetUserParticipants(user.id);
      setUserParticipants(participants);
      setElevatedRole(elevatedRoleFromKeycloak);
    };
    getParticipants()
      .catch(
        toastOnError('Could not load participants. Please close this dialog and try again.')
      )
      .finally(() => setIsLoading(false));
  }, [user]);

  return (
    <Dialog
      title={`Participants List for ${user.firstName} ${user.lastName}`}
      onOpenChange={onOpenChange}
      closeButtonText='Close'
    >
      {isLoading ? (
        <Loading message='Loading participants...' />
      ) : (
        <div>
          <UserParticipantsTable
            user={user}
            userParticipants={userParticipants ?? []}
            elevatedRole={elevatedRole}
          />
        </div>
      )}
    </Dialog>
  );
}

export default UserParticipantsDialog;
