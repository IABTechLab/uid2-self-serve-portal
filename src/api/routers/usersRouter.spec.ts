import { jest } from '@jest/globals';
import { Response } from 'express';

import { KeycloakRequest } from '../services/usersService';

type TestUser = { id: string; email: string; enabled: boolean; emailVerified: boolean };
const find = jest.fn<(query: object) => Promise<TestUser[]>>();
const executeActionsEmail = jest.fn(() => Promise.resolve());

jest.unstable_mockModule('../keycloakAdminClient', () => ({
  getKcAdminClient: jest.fn(() => Promise.resolve({ users: { find, executeActionsEmail } })),
}));

const { handleSelfResendInvitation } = await import('./usersRouter');

const pendingUser: TestUser = {
  id: 'user-1',
  email: 'user@example.com',
  enabled: true,
  emailVerified: false,
};

const resendInvitation = async (email: string) => {
  const sendStatus = jest.fn();
  await handleSelfResendInvitation(
    { body: { email }, headers: {} } as unknown as KeycloakRequest,
    { sendStatus } as unknown as Response
  );
  return sendStatus;
};

describe('#handleSelfResendInvitation', () => {
  beforeEach(() => jest.clearAllMocks());

  test('sends the invitation to a user with a pending invitation', async () => {
    find.mockResolvedValueOnce([pendingUser]);

    const sendStatus = await resendInvitation('user@example.com');

    expect(find).toHaveBeenCalledWith({ email: 'user@example.com', exact: true });
    expect(executeActionsEmail).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-1' }));
    expect(sendStatus).toHaveBeenCalledWith(200);
  });

  test('responds 200 before sending, and still 200 when the send fails', async () => {
    find.mockResolvedValueOnce([pendingUser]);
    executeActionsEmail.mockRejectedValueOnce(new Error('SMTP unavailable'));

    const sendStatus = await resendInvitation('user@example.com');

    expect(sendStatus).toHaveBeenCalledWith(200);
    expect(sendStatus.mock.invocationCallOrder[0]).toBeLessThan(
      executeActionsEmail.mock.invocationCallOrder[0]
    );
  });

  test.each([
    ['no user matches', []],
    ['several users match', [pendingUser, { ...pendingUser, id: 'user-2' }]],
    ['the user is active', [{ ...pendingUser, emailVerified: true }]],
    ['the user is disabled', [{ ...pendingUser, enabled: false }]],
    ['the user is internal', [{ ...pendingUser, email: 'user@thetradedesk.com' }]],
  ])('gives the same response and sends no email when %s', async (_, users) => {
    find.mockResolvedValueOnce(users);

    const sendStatus = await resendInvitation('user@example.com');

    expect(executeActionsEmail).not.toHaveBeenCalled();
    expect(sendStatus).toHaveBeenCalledWith(200);
  });

  test.each([
    ['an empty', ''],
    ['a too-long', `${'a'.repeat(244)}@example.com`],
  ])('rejects %s email without a lookup', async (_, email) => {
    const sendStatus = await resendInvitation(email);

    expect(find).not.toHaveBeenCalled();
    expect(sendStatus).toHaveBeenCalledWith(400);
  });
});
