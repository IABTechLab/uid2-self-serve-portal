import { Suspense } from 'react';
import { Await, useRevalidator } from 'react-router-dom';

import { Loading } from '../components/Core/Loading/Loading';
import { ScreenContentContainer } from '../components/Core/ScreenContentContainer/ScreenContentContainer';
import UserManagementTable from '../components/UserManagement/UserManagementTable';
import { ChangeUserLock, GetAllUsers, ResetPassword } from '../services/userAccount';
import { makeLoader, useTypedLoaderData } from '../utils/loaderHelpers';
import { RouteErrorBoundary } from '../utils/RouteErrorBoundary';
import { PortalRoute } from './routeUtils';

const loader = makeLoader(() => {
  const userList = GetAllUsers();
  return { userList };
});

function ManageUsers() {
  const data = useTypedLoaderData<typeof loader>();
  const reloader = useRevalidator();

  const onChangeUserLock = async (userId: number, isLocked: boolean) => {
    await ChangeUserLock(userId, isLocked);
    reloader.revalidate().catch(() => {});
  };

  return (
    <>
      <h1>Manage Users</h1>
      <p className='heading-details'>
        Manage portal users. Search users by email, first name or last name.
      </p>
      <ScreenContentContainer>
        <Suspense fallback={<Loading message='Loading users...' />}>
          <Await resolve={data.userList}>
            {(users) => (
              <UserManagementTable
                users={users}
                onChangeUserLock={onChangeUserLock}
                resetPassword={ResetPassword}
              />
            )}
          </Await>
        </Suspense>
      </ScreenContentContainer>
    </>
  );
}

export const ManageUsersRoute: PortalRoute = {
  description: 'Manage Users',
  element: <ManageUsers />,
  errorElement: <RouteErrorBoundary />,
  path: '/participant/:participantId/manageUsers',
  loader,
};
