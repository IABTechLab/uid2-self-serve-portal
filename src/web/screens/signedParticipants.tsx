import { Suspense } from 'react';
import { Await } from 'react-router-dom';

import { Loading } from '../components/Core/Loading/Loading';
import { ScreenContentContainer } from '../components/Core/ScreenContentContainer/ScreenContentContainer';
import { SignedParticipantsTable } from '../components/SignedParticipants/SignedParticipantsTable';
import { GetSignedParticipants } from '../services/participant';
import { makeLoader, useTypedLoaderData } from '../utils/loaderHelpers';
import { RouteErrorBoundary } from '../utils/RouteErrorBoundary';
import { PortalRoute } from './routeUtils';

const loader = makeLoader(() => {
  const signedParticipants = GetSignedParticipants();
  return { signedParticipants };
});

export function SignedParticipants() {
  const data = useTypedLoaderData<typeof loader>();

  return (
    <>
      <h1>Signed Participants</h1>
      <p className='heading-details'>
        Participants that have signed the UID2 Participation Policy.
      </p>
      <ScreenContentContainer>
        <Suspense fallback={<Loading />}>
          <Await resolve={data.signedParticipants}>
            {(signedParticipants) => (
              <SignedParticipantsTable signedParticipants={signedParticipants} />
            )}
          </Await>
        </Suspense>
      </ScreenContentContainer>
    </>
  );
}

export const SignedParticipantsRoute: PortalRoute = {
  path: '/signedParticipants',
  description: 'Signed Participants',
  element: <SignedParticipants />,
  errorElement: <RouteErrorBoundary />,
  loader,
};
