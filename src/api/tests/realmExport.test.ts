import { readFileSync } from 'fs';
import path from 'path';

// realm-export.json is imported by every deployed Keycloak image. See keycloak/CLAUDE.md for why
// the user profile is stored as config-piece-0 with userProfileEnabled "true".
type Realm = {
  eventsEnabled?: boolean;
  eventsExpiration?: number;
  enabledEventTypes?: string[];
  adminEventsEnabled?: boolean;
  adminEventsDetailsEnabled?: boolean;
  users?: { username: string; credentials?: unknown[] }[];
  attributes?: Record<string, string>;
  components?: Record<string, { providerId: string; config: Record<string, string[]> }[]>;
  clients?: { clientId: string; directAccessGrantsEnabled?: boolean }[];
};

const realmPath = path.resolve(process.cwd(), 'keycloak/realm/realm-export.json');
const raw = readFileSync(realmPath, 'utf8');
const realm = JSON.parse(raw) as Realm;

describe('keycloak realm-export.json', () => {
  it('contains only the backend service account and no credentials', () => {
    expect(realm.users?.map((u) => u.username)).toEqual(['service-account-self_serve_portal_apis']);
    expect(realm.users?.every((u) => !u.credentials?.length)).toBe(true);
    expect(raw).not.toContain('secretData');
  });

  it('turns off direct access grants (the password grant) on every client', () => {
    expect(realm.clients?.length).toBeGreaterThan(0);
    const withPasswordGrant = realm.clients
      ?.filter((c) => c.directAccessGrantsEnabled !== false)
      .map((c) => c.clientId);
    expect(withPasswordGrant).toEqual([]);
  });

  it('keeps unmanaged attributes admin-only after Keycloak import migrations', () => {
    expect(realm.attributes?.userProfileEnabled).toBe('true');

    const profiles = realm.components?.['org.keycloak.userprofile.UserProfileProvider'] ?? [];
    expect(profiles).toHaveLength(1);
    const { config } = profiles[0];
    expect(config['kc.user.profile.config']).toBeUndefined();
    expect(config['config-pieces-count']).toEqual(['1']);

    const profile = JSON.parse(config['config-piece-0'][0]) as {
      unmanagedAttributePolicy?: string;
    };
    expect(profile.unmanagedAttributePolicy).toBe('ADMIN_EDIT');
  });

  it('saves user events and admin events with details for three years', () => {
    const threeYearsInSeconds = 3 * 365 * 24 * 60 * 60;
    expect(realm.eventsEnabled).toBe(true);
    // An empty list saves only Keycloak's save-by-default types, so the types are listed explicitly.
    // The list is every EventType in the Keycloak version Dockerfile_keycloak ships (132 in 26.8.2).
    expect(new Set(realm.enabledEventTypes).size).toBe(realm.enabledEventTypes?.length);
    expect(realm.enabledEventTypes).toHaveLength(132);
    expect(realm.enabledEventTypes).toEqual(
      expect.arrayContaining([
        'LOGIN',
        'LOGIN_ERROR',
        'CODE_TO_TOKEN',
        'LOGOUT',
        'IDENTITY_PROVIDER_LOGIN',
        'UPDATE_PROFILE',
        'UPDATE_PROFILE_ERROR',
        'IMPERSONATE',
        'IMPERSONATE_ERROR',
        'RESET_PASSWORD',
        'UPDATE_PASSWORD',
        'EXECUTE_ACTIONS',
      ])
    );
    expect(realm.eventsExpiration).toBe(threeYearsInSeconds);
    expect(realm.adminEventsEnabled).toBe(true);
    expect(realm.adminEventsDetailsEnabled).toBe(true);
    expect(realm.attributes?.adminEventsExpiration).toBe(String(threeYearsInSeconds));
  });
});
