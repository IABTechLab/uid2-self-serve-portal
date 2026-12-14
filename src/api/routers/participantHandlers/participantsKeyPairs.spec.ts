import { faker } from '@faker-js/faker';
import { jest } from "@jest/globals";
import { Response } from 'express';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { createResponseObject } from '../../../testHelpers/apiTestHelpers';
import { AuditTrail } from '../../entities/AuditTrail';
import { Participant } from '../../entities/Participant';
import { SSP_ADMIN_SERVICE_BASE_URL, SSP_OKTA_AUTH_SERVER_URL } from '../../envars';
import { KeyPairDTO } from '../../services/adminServiceHelpers';
import { ParticipantRequest, UserParticipantRequest } from '../../services/participantsService';
import {
  handleDeleteKeyPair,
  handleGetParticipantKeyPairs,
  handleUpdateKeyPair,
} from './participantsKeyPairs';

const noKeyPairsSiteId = 10;
const singleKeyPairSiteId = 11;
const multipleKeyPairsSiteId = 12;
const disabledKeyPairSiteId = 13;

const singleKeyPair: KeyPairDTO[] = [
  {
    name: faker.company.buzzNoun(),
    siteId: singleKeyPairSiteId,
    subscriptionId: faker.string.alphanumeric(8),
    publicKey: faker.string.alphanumeric(140),
    created: faker.number.int(50000000),
    disabled: false,
  },
];

const multipleKeyPairs: KeyPairDTO[] = [
  {
    name: faker.company.buzzNoun(),
    siteId: multipleKeyPairsSiteId,
    subscriptionId: faker.string.alphanumeric(8),
    publicKey: faker.string.alphanumeric(140),
    created: faker.number.int(50000000),
    disabled: false,
  },
  {
    name: faker.company.buzzNoun(),
    siteId: multipleKeyPairsSiteId,
    subscriptionId: faker.string.alphanumeric(8),
    publicKey: faker.string.alphanumeric(140),
    created: faker.number.int(50000000),
    disabled: false,
  },
];

const disabledKeyPair: KeyPairDTO[] = [
  {
    name: faker.company.buzzNoun(),
    siteId: disabledKeyPairSiteId,
    subscriptionId: faker.string.alphanumeric(8),
    publicKey: faker.string.alphanumeric(140),
    created: faker.number.int(50000000),
    disabled: true,
  },
];

const adminKeyPairUpdates: unknown[] = [];

const handlers = [
  http.post(`${SSP_OKTA_AUTH_SERVER_URL}/v1/token`, () => {
    return HttpResponse.json({ access_token: 'test-token', expires_in: 3600 }); // eslint-disable-line camelcase
  }),
  http.get(
    `${SSP_ADMIN_SERVICE_BASE_URL}/api/v2/sites/${noKeyPairsSiteId}/client-side-keypairs`,
    () => {
      return HttpResponse.json([]);
    }
  ),
  http.get(
    `${SSP_ADMIN_SERVICE_BASE_URL}/api/v2/sites/${singleKeyPairSiteId}/client-side-keypairs`,
    () => {
      return HttpResponse.json(singleKeyPair);
    }
  ),
  http.get(
    `${SSP_ADMIN_SERVICE_BASE_URL}/api/v2/sites/${multipleKeyPairsSiteId}/client-side-keypairs`,
    () => {
      return HttpResponse.json(multipleKeyPairs);
    }
  ),
  http.get(
    `${SSP_ADMIN_SERVICE_BASE_URL}/api/v2/sites/${disabledKeyPairSiteId}/client-side-keypairs`,
    () => {
      return HttpResponse.json(disabledKeyPair);
    }
  ),
  http.post(`${SSP_ADMIN_SERVICE_BASE_URL}/api/client_side_keypairs/update`, async ({ request }) => {
    adminKeyPairUpdates.push(await request.json());
    return HttpResponse.json({});
  }),
];

const server = setupServer(...handlers);

function createMockResponse(): Response {
	const res: Partial<Response> = {};
	res.status = jest.fn(() => res as Response) as (code: number) => Response;
	res.send = jest.fn(() => res as Response) as (body?: unknown) => Response;
	res.json = jest.fn(() => res as Response) as (body?: unknown) => Response;

	return res as Response;
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Get participant key pairs', () => {
  it('Should return 400 when no site id', async () => {
    const participantObject = Participant.fromJson({
      name: 'test',
      id: 5,
      allowSharing: true,
      completedRecommendations: true,
      apiRoles: [],
    });

    const participantRequest = {
      participant: participantObject,
    } as ParticipantRequest;

    const { res } = createResponseObject();

    await handleGetParticipantKeyPairs(participantRequest, res);

    expect(res.status).toHaveBeenLastCalledWith(400);
  });

  test.each([
    [noKeyPairsSiteId, []],
    [disabledKeyPairSiteId, []],
    [singleKeyPairSiteId, singleKeyPair],
    [multipleKeyPairsSiteId, multipleKeyPairs],
  ])('should return enabled keypairs on site id %p', async (siteId: number, keys: KeyPairDTO[]) => {
    const participantObject = Participant.fromJson({
      name: 'test',
      id: 5,
      allowSharing: true,
      completedRecommendations: true,
      apiRoles: [],
      siteId,
    });

    const participantRequest = {
      participant: participantObject,
    } as ParticipantRequest;

    const res = createMockResponse();
    const enabledKeys = keys.filter((key) => !key.disabled);

    await handleGetParticipantKeyPairs(participantRequest, res);

    expect(res.status).toHaveBeenLastCalledWith(200);
    expect(res.json).toHaveBeenLastCalledWith(enabledKeys);
  });
});

describe('Update and delete participant key pairs', () => {
  afterEach(() => {
    adminKeyPairUpdates.length = 0;
    jest.restoreAllMocks();
  });

  const createKeyPairRequest = (body: unknown) =>
    ({
      participant: Participant.fromJson({
        name: 'test',
        id: 5,
        allowSharing: true,
        completedRecommendations: true,
        apiRoles: [],
        siteId: singleKeyPairSiteId,
      }),
      user: { id: 1 },
      body,
    }) as unknown as UserParticipantRequest;

  const unknownKeyPair = {
    name: multipleKeyPairs[0].name,
    subscriptionId: multipleKeyPairs[0].subscriptionId,
    disabled: true,
  };

  const knownKeyPair = {
    name: singleKeyPair[0].name,
    subscriptionId: singleKeyPair[0].subscriptionId,
    disabled: true,
  };

  test.each([
    ['update', handleUpdateKeyPair, knownKeyPair],
    ['delete', handleDeleteKeyPair, { keyPair: knownKeyPair }],
  ])('should %s a known key pair', async (_action, handler, body) => {
    jest.spyOn(AuditTrail, 'query').mockReturnValue({
      insert: async () => ({ id: 1 }),
      patch: () => ({ where: async () => 1 }),
    } as never);
    const { res } = createResponseObject();
    res.sendStatus = jest.fn(() => res) as (code: number) => Response;

    await handler(createKeyPairRequest(body), res);

    expect(adminKeyPairUpdates).toEqual([
      expect.objectContaining({ subscription_id: knownKeyPair.subscriptionId, disabled: true }), // eslint-disable-line camelcase
    ]);
  });

  test.each([
    ['update', handleUpdateKeyPair, unknownKeyPair],
    ['delete', handleDeleteKeyPair, { keyPair: unknownKeyPair }],
  ])(
    'should return 404 on %s of an unknown key pair',
    async (_action, handler, body) => {
      const { res } = createResponseObject();

      await handler(createKeyPairRequest(body), res);

      expect(res.status).toHaveBeenLastCalledWith(404);
      expect(adminKeyPairUpdates).toHaveLength(0);
    }
  );
});
