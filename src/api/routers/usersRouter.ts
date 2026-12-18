import UserRepresentation from '@keycloak/keycloak-admin-client/lib/defs/userRepresentation';
import express, { Response } from 'express';

import { isUid2Internal } from '../helpers/internalEmailHelpers';
import { getLoggers, getTraceId } from '../helpers/loggingHelpers';
import { getKcAdminClient } from '../keycloakAdminClient';
import { isSuperUserCheck } from '../middleware/userRoleMiddleware';
import { enrichCurrentUser } from '../middleware/usersMiddleware';
import {
  assignApiParticipantMemberRole,
  queryKeycloakUsersByEmail,
  resetUserPassword,
  sendInviteEmailToNewUser,
} from '../services/kcUsersService';
import {
  getCurrentUser,
  getDefaultParticipant,
  KeycloakRequestSchema,
} from '../services/userService';
import { KeycloakRequest, UserRequest } from '../services/usersService';

const handleGetCurrentUser = async (req: UserRequest, res: Response) => {
  const user = await getCurrentUser(req);
  return res.json(user);
};

const handleGetDefaultParticipant = async (req: UserRequest, res: Response) => {
  const participant = await getDefaultParticipant(req);
  return res.json(participant);
};

const handleAcceptTerms = async (req: UserRequest, res: Response) => {
  const doesUserHaveAParticipant = (req.user?.participants?.length ?? 0) >= 1;

  if (!doesUserHaveAParticipant) {
    res.status(403).json({
      message: 'Unauthorized. You do not have the necessary permissions.',
      errorHash: req.headers.traceId,
    });
  }

  const kcAdminClient = await getKcAdminClient();
  const promises = [
    req.user!.$query().patch({ acceptedTerms: true }),
    assignApiParticipantMemberRole(kcAdminClient, req.user?.email!),
  ];
  await Promise.all(promises);
  return res.sendStatus(200);
};

// The portal creates invited users with emailVerified false; Keycloak sets it when they accept.
const hasPendingInvitation = (user: UserRepresentation) =>
  user.enabled === true && user.emailVerified === false && !isUid2Internal(user.email ?? '');

const handleSelfResendInvitation = async (req: KeycloakRequest, res: Response) => {
  const parsed = KeycloakRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  const { email } = parsed.data;
  const { infoLogger, errorLogger } = getLoggers();
  const traceId = getTraceId(req);
  const kcAdminClient = await getKcAdminClient();
  const user = await queryKeycloakUsersByEmail(kcAdminClient, email);

  if (user.length !== 1 || !hasPendingInvitation(user[0])) {
    infoLogger.info(`No invitation sent: no pending invitation for ${email}`, traceId);
    // Same response as a match, so callers cannot tell which emails have accounts.
    return res.sendStatus(200);
  }

  infoLogger.info(`Resending invitation email for ${email}, keycloak ID ${user[0].id}`, traceId);
  // Respond before sending, so a send failure or delay does not show that the account exists.
  res.sendStatus(200);
  try {
    await sendInviteEmailToNewUser(kcAdminClient, user[0]);
  } catch (err) {
    errorLogger.error(`Failed to send invitation email for ${email}: ${String(err)}`, traceId);
  }
};

const handleResetPassword = async (req: KeycloakRequest, res: Response) => {
  const parsed = KeycloakRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  const { email } = parsed.data;
  const { infoLogger } = getLoggers();
  const traceId = getTraceId(req);
  const kcAdminClient = await getKcAdminClient();
  const user = await queryKeycloakUsersByEmail(kcAdminClient, email);

  if (user.length !== 1) {
    infoLogger.info(`Expected one user for ${email}, found ${user.length}`, traceId);
    return res.sendStatus(404);
  }

  infoLogger.info(`Setting password update for ${email}, keycloak ID ${user[0].id}`, traceId);
  await resetUserPassword(kcAdminClient, user[0]);
  res.sendStatus(200);
};

const createUsersRouter = () => {
  const usersRouter = express.Router();

  usersRouter.use('/current', enrichCurrentUser);
  usersRouter.get('/current', handleGetCurrentUser);
  usersRouter.get('/current/participant', handleGetDefaultParticipant);
  usersRouter.put('/current/acceptTerms', handleAcceptTerms);
  usersRouter.post('/selfResendInvitation', handleSelfResendInvitation);
  usersRouter.post('/resetPassword', isSuperUserCheck, handleResetPassword);

  return usersRouter;
};

export { createUsersRouter, handleSelfResendInvitation };
