import { readFileSync } from 'fs';
import path from 'path';

// realm-export.json is imported by every deployed Keycloak image. See keycloak/CLAUDE.md for why
// the user profile is stored as config-piece-0 with userProfileEnabled "true".
type Realm = {
  users?: { username: string; credentials?: unknown[] }[];
  attributes?: Record<string, string>;
  components?: Record<string, { providerId: string; config: Record<string, string[]> }[]>;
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
});
