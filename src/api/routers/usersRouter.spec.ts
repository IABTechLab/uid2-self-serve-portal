import { jest } from '@jest/globals';
import { Response } from 'express';

import { KeycloakRequest } from '../services/usersService';

const find = jest.fn<(query: object) => Promise<{ id: string }[]>>();
const executeActionsEmail = jest.fn(() => Promise.resolve());

jest.unstable_mockModule('../keycloakAdminClient', () => ({
  getKcAdminClient: jest.fn(() => Promise.resolve({ users: { find, executeActionsEmail } })),
}));

const { handleSelfResendInvitation } = await import('./usersRouter');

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

  test('sends the invitation when exactly one user matches the exact email', async () => {
    find.mockResolvedValueOnce([{ id: 'user-1' }]);

    const sendStatus = await resendInvitation('user@example.com');

    expect(find).toHaveBeenCalledWith({ email: 'user@example.com', exact: true });
    expect(executeActionsEmail).toHaveBeenCalledWith(expect.objectContaining({ id: 'user-1' }));
    expect(sendStatus).toHaveBeenCalledWith(200);
  });

  test.each([
    ['no user', []],
    ['several users', [{ id: 'user-1' }, { id: 'user-2' }]],
  ])('gives the same response and sends no email when %s matches', async (_, users) => {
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
