import { useContext, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { CurrentUserContext } from '../contexts/CurrentUserProvider';
import { UserIdParticipantId } from '../contexts/ParticipantProvider';
import { GetSelectedParticipant, GetUsersDefaultParticipant } from '../services/participant';

export function HomeRedirector() {
  const navigate = useNavigate();
  const { participantId } = useParams();
  const { LoggedInUser } = useContext(CurrentUserContext);
  const user = LoggedInUser?.user ?? null;

  useEffect(() => {
    const loadParticipant = async () => {
      const lastSelectedParticipantIds = (JSON.parse(
        localStorage.getItem('lastSelectedParticipantIds') ?? '{}'
      ) ?? {}) as UserIdParticipantId;
      const lastSelectedParticipantId = user ? lastSelectedParticipantIds[user.id] : undefined;

      let currentParticipant;

      if (lastSelectedParticipantId && user) {
        try {
          // Check if user still has access to this participant
          const userHasAccess = user.participants?.some(p => p.id === lastSelectedParticipantId);
          if (userHasAccess) {
            currentParticipant = await GetSelectedParticipant(lastSelectedParticipantId);
          } else {
            delete lastSelectedParticipantIds[user.id];
            localStorage.setItem('lastSelectedParticipantIds', JSON.stringify(lastSelectedParticipantIds));
          }
        } catch (error) {
          delete lastSelectedParticipantIds[user.id];
          localStorage.setItem('lastSelectedParticipantIds', JSON.stringify(lastSelectedParticipantIds));
        }
      }

      if (!currentParticipant) {
        currentParticipant = await GetUsersDefaultParticipant();
      }

      if (currentParticipant) {
        await navigate(`/participant/${currentParticipant.id}/home`);
      }
    };
    // Wait for the current user: the request needs an authenticated, known user, and this
    // effect re-runs once `user` is set.
    if (!participantId && user) {
      // ParticipantProvider loads the same default participant and reports a failure to the
      // error boundary, so a failure here only skips the redirect.
      loadParticipant().catch(() => {});
    }
  }, [navigate, participantId, user]);

  return null;
}
