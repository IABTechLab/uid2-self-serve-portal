import { Suspense } from 'react';
import { Await } from 'react-router-dom';

import AuditTrailTable from '../components/AuditTrail/AuditTrailTable';
import { Loading } from '../components/Core/Loading/Loading';
import { ScreenContentContainer } from '../components/Core/ScreenContentContainer/ScreenContentContainer';
import { GetParticipantAuditTrail } from '../services/auditTrailService';
import { makeParticipantLoader, useTypedLoaderData } from '../utils/loaderHelpers';
import { RouteErrorBoundary } from '../utils/RouteErrorBoundary';
import { PortalRoute } from './routeUtils';

const loader = makeParticipantLoader((participantId) => {
  const auditTrail = GetParticipantAuditTrail(participantId);
  return { auditTrail };
});

function AuditTrail() {
  const data = useTypedLoaderData<typeof loader>();

  return (
    <>
      <h1>Audit Trail</h1>
      <p className='heading-details'>
        View a detailed log of all past actions performed by, or on behalf of, the current
        participant.
      </p>
      <ScreenContentContainer>
        <Suspense fallback={<Loading message='Loading audit trail...' />}>
          <Await resolve={data.auditTrail}>
            {(auditTrail) => <AuditTrailTable auditTrail={auditTrail} />}
          </Await>
        </Suspense>
      </ScreenContentContainer>
    </>
  );
}

export const AuditTrailRoute: PortalRoute = {
  description: 'Audit Trail',
  element: <AuditTrail />,
  errorElement: <RouteErrorBoundary />,
  path: '/participant/:participantId/auditTrail',
  loader,
  isHidden: true,
};
