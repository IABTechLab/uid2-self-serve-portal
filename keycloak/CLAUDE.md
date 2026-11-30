# Keycloak realm config

## `realm/realm-export.json` is imported into every environment

`Dockerfile_keycloak` bakes this file into every deployed image and starts Keycloak with `--import-realm`, which creates the realm whenever it does not exist yet. Treat it as production config:

- It must contain no user accounts except `service-account-self_serve_portal_apis`, which carries the `realm-management` roles the portal backend's admin client needs, and no password credentials.
- Users for local development live in `local-dev/self-serve-portal-users-0.json`. Only `docker-compose.yml` mounts that folder, and `start.sh` imports it next to the realm file with `kc.sh import --dir`. Keep those users free of credentials too; developers set a password through Forgot Password and MailHog.

## The user profile is stored in Keycloak 20 format on purpose

The file declares `"keycloakVersion": "20.0.3"`, so on import Keycloak runs every realm migration from 21 onwards against it. Two of them rewrite the user profile:

- `MigrateTo24_0_0` sets `unmanagedAttributePolicy` to `ENABLED` unless the realm attribute `userProfileEnabled` is `"true"`. The portal requires unmanaged attributes to be admin-only.
- `MigrateTo23_0_0` always runs, but converts the profile only when `userProfileEnabled` is `"true"`. It then reads the profile from the pre-23 keys `config-pieces-count` / `config-piece-0`, converts it to `kc.user.profile.config`, and **deletes the whole user profile component** if `config-pieces-count` is missing.

So the `declarative-user-profile` component keeps its JSON in `config-piece-0` with `config-pieces-count: ["1"]`, and `userProfileEnabled` stays `"true"`. Writing the config as `kc.user.profile.config`, or removing `userProfileEnabled`, silently leaves new realms with unmanaged attributes enabled or with no profile config at all.

If the file is ever re-exported wholesale from a current Keycloak (new `keycloakVersion`, profile under `kc.user.profile.config`), these rules no longer apply, but check the import migrations the old version was relying on (for example the `basic` client scope added in 25) before switching.

To check a change, start Keycloak from an empty database and read `GET /admin/realms/self-serve-portal/users/profile`: `unmanagedAttributePolicy` must be `ADMIN_EDIT`.
