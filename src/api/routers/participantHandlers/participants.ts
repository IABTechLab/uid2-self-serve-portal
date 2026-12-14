import { Response } from 'express';
import { z } from 'zod';

import { Participant } from '../../entities/Participant';
import { User } from '../../entities/User';
import {
  getAllParticipants,
  getParticipantVisibility,
  ParticipantRequest,
  setParticipantVisibility,
  updateParticipant,
  updatePrimaryContact,
  UserParticipantRequest,
} from '../../services/participantsService';

export const handleUpdateParticipant = async (req: UserParticipantRequest, res: Response) => {
  const { participant } = req;
  if (!participant) {
    return res.status(404).send('Unable to find participant');
  }
  await updateParticipant(participant, req);
  return res.sendStatus(200);
};

export const handleSetParticipantVisibility = async (
  req: UserParticipantRequest,
  res: Response
) => {
  const { participant } = req;
  if (!participant) {
    return res.status(404).send('Unable to find participant');
  }

  await setParticipantVisibility(participant, req);
  return res.sendStatus(200);
};

export const handleGetParticipant = async (req: ParticipantRequest, res: Response) => {
  const { participant } = req;
  return res.status(200).json(participant);
};

export const handleGetAllParticipants = async (_req: ParticipantRequest, res: Response) => {
  const participants = await getAllParticipants();
  const result = participants.sort((a, b) => a.name.localeCompare(b.name));
  return res.status(200).json(result);
};

export const handleCompleteRecommendations = async (req: ParticipantRequest, res: Response) => {
  const { participant } = req;
  const updatedParticipant = await Participant.query()
    .patchAndFetchById(participant!.id, {
      completedRecommendations: true,
    })
    .withGraphFetched('types');
  return res.status(200).json(updatedParticipant);
};

const isUserInParticipant = async (userId: number, participantId: number) =>
  !!(await User.query()
    .findById(userId)
    .where('deleted', 0)
    .where('locked', 0)
    .whereExists(
      User.relatedQuery('userToParticipantRoles').where('participantId', participantId)
    ));

export const handleUpdatePrimaryContact = async (req: UserParticipantRequest, res: Response) => {
  const { participant } = req;
  const { userId } = z.object({ userId: z.number() }).parse(req.body);

  if (!participant) {
    return res.status(404).send('Participant not found');
  }

  if (!(await isUserInParticipant(userId, participant.id))) {
    return res.status(400).send([{ message: 'Primary contact must be a team member.' }]);
  }

  await updatePrimaryContact(participant.id, userId, req);
  return res.sendStatus(204);
};

export const handleGetParticipantVisibility = async (req: ParticipantRequest, res: Response) => {
  const visible = await getParticipantVisibility(req);

  if (visible === null) {
    return res.status(404).json({ error: 'Participant has no siteId' });
  }

  return res.status(200).json({ visible });
};
