import { faker } from '@faker-js/faker';
import { jest } from '@jest/globals';
import { Response } from 'express';
import { Knex } from 'knex';

import { TestConfigure } from '../../../database/TestSelfServeDatabase';
import {
  createParticipant,
  createParticipantRequest,
  createResponseObject,
  createUser,
} from '../../../testHelpers/apiTestHelpers';
import { Participant } from '../../entities/Participant';
import { PrimaryContact } from '../../entities/PrimaryContact';
import { User } from '../../entities/User';
import { verifyAndEnrichParticipant } from '../../middleware/participantsMiddleware';
import { ParticipantRequest, UserParticipantRequest } from '../../services/participantsService';
import { handleUpdatePrimaryContact } from './participants';

const createPrimaryContactRequest = (participant: Participant, user: User, userId: number) =>
  ({
    participant,
    user,
    body: { userId },
    headers: { traceId: faker.string.uuid() },
  }) as unknown as UserParticipantRequest;

const createSendStatusResponse = () => {
  const response = createResponseObject();
  response.res.sendStatus = jest.fn(() => response.res) as (code: number) => Response;
  return response;
};

describe('#handleUpdatePrimaryContact', () => {
  test.each([
    [
      'an unknown user',
      async (knex: Knex) => {
        const otherParticipant = await createParticipant(knex, {});
        return createUser({ participantToRoles: [{ participantId: otherParticipant.id }] });
      },
    ],
    [
      'a locked user',
      async (_knex: Knex, participant: Participant) => {
        const user = await createUser({ participantToRoles: [{ participantId: participant.id }] });
        return User.query().patchAndFetchById(user.id, { locked: true });
      },
    ],
  ])('returns 400 for %s', async (_name, createTargetUser) => {
    const knex = await TestConfigure();
    const participant = await createParticipant(knex, {});
    const admin = await createUser({ participantToRoles: [{ participantId: participant.id }] });
    const targetUser = await createTargetUser(knex, participant);
    const { res } = createSendStatusResponse();

    await handleUpdatePrimaryContact(
      createPrimaryContactRequest(participant, admin, targetUser.id),
      res
    );

    expect(res.status).toHaveBeenLastCalledWith(400);
    expect(await PrimaryContact.query().where({ participantId: participant.id })).toEqual([]);
  });

  test('sets a known user and returns only contact fields', async () => {
    const knex = await TestConfigure();
    const participant = await createParticipant(knex, {});
    const admin = await createUser({ participantToRoles: [{ participantId: participant.id }] });
    const knownUser = await createUser({
      participantToRoles: [{ participantId: participant.id }],
    });
    const { res } = createSendStatusResponse();

    await handleUpdatePrimaryContact(
      createPrimaryContactRequest(participant, admin, knownUser.id),
      res
    );
    expect(res.sendStatus).toHaveBeenLastCalledWith(204);

    const req = createParticipantRequest(admin.email, participant.id) as ParticipantRequest;
    const next = jest.fn();
    await verifyAndEnrichParticipant(req, createResponseObject().res, next);

    expect(next).toHaveBeenCalled();
    expect(req.participant?.primaryContact).toEqual({
      id: knownUser.id,
      firstName: knownUser.firstName,
      lastName: knownUser.lastName,
      email: knownUser.email,
    });
  });
});
