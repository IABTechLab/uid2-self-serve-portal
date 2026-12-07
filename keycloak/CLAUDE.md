# Keycloak realm config

## `realm/realm-export.json` is imported into every environment

`Dockerfile_keycloak` bakes this file into every deployed image and starts Keycloak with `--import-realm`, which creates the realm whenever it does not exist yet. Treat it as production config:

- It must contain no user accounts except `service-account-self_serve_portal_apis`, which carries the `realm-management` roles the portal backend's admin client needs, and no password credentials.
- Users for local development live in `local-dev/self-serve-portal-users-0.json`. Only `docker-compose.yml` mounts that folder, and `start.sh` imports it next to the realm file with `kc.sh import --dir`. Keep those users free of credentials too; developers set a password through Forgot Password and MailHog.

## Event settings

The realm saves user events and admin events, with admin event details, for three years. `enabledEventTypes` lists every type explicitly, because an empty list saves only the types Keycloak marks save-by-default. The list matches the `EventType` enum of the Keycloak version in `Dockerfile_keycloak`, so when that version changes, add any new types here and on each deployed realm, and update the count in `realmExport.test.ts`. `--import-realm` skips realms that already exist, so a change to these settings must also be made by hand on each deployed realm.

## The user profile is stored in Keycloak 20 format on purpose

The file declares `keycloakVersion: 20.0.3`, so Keycloak runs its import migrations against it. Keep the user profile in `config-piece-0` with `config-pieces-count: ["1"]`, and keep `userProfileEnabled: "true"`. Otherwise the migrations replace or delete the pinned profile. `src/api/tests/realmExport.test.ts` checks this.
