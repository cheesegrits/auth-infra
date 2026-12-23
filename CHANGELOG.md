# CHANGELOG

## Emoji Cheatsheet
- :pencil2: doc updates
- :bug: when fixing a bug
- :rocket: when making general improvements
- :white_check_mark: when adding tests
- :arrow_up: when upgrading dependencies
- :tada: when adding new features

## Version History

### Pending Release

- :tada: Add `LoginPasswordChangeURL` parameter: "Change password" in the user settings, and the `default-password-change` flow's own address, redirect to it instead of showing the Authentik form
- :rocket: Login MFA is required for `authentik Admins` only. Other users are asked once they have enrolled a device and are no longer made to enroll; `akadmin` is exempt
- :tada: Machine and service accounts are refused at login and by the TAK Server and CloudTAK applications
- :tada: Add `COTAKWebsiteURL` parameter: creates the COTAK website's OIDC client, with its secret in `<stack>/cotak-oidc`, and a brand for the Authentik host name with a locale-only user settings flow. Blank, the default, creates neither
- :arrow_up: Authentik@2026.11.1
- :rocket: LDAP outpost image rebased onto 2026.11.1; it now carries one fix (the DN index), since successful-binds-only is in the release. Its Go builder image moves to the one upstream pins, as 2026.11.1 needs Go 1.27.5

### v3.18.1 - 2026-12-22

- :arrow_up: Aurora PostgreSQL@18.7. Existing stacks keep their `DatabaseVersion` until it is passed on deploy; changing it is an in-place major version upgrade with database downtime
- :rocket: DB instances set `AllowMajorVersionUpgrade` so the major version can change through the stack

### v3.18.0 - 2026-12-21

- :tada: Login page blueprint: username and password on one page, a passkey login button, and `LoginTitle`, `LoginBackground` and `LoginRecoveryURL` parameters
- :tada: Create a dedicated signing key, OAuth2 provider and `tak-server` application for TAK Server sign in, with the client credentials in the new `<stack>/tak-oidc` secret
- :tada: Add `TAKServerSubdomain` parameter (default `ops`) which sets the allowed redirect URI
- :tada: Create a `CloudTAK` OAuth2 provider and `cloudtak` application for CloudTAK sign in, signed by the same key, with the client credentials in the new `<stack>/cloudtak-oidc` secret
- :tada: Add `CloudTAKSubdomain` parameter (default `map`) which sets the allowed CloudTAK redirect URI

### v3.17.0 - 2026-12-12

- :rocket: Server and worker connect to Aurora with `sslmode=verify-full` against the RDS CA bundles (commercial and GovCloud) baked into the server image; they previously used Authentik's default, `disable`
- :rocket: `rds.force_ssl=1` via a new cluster parameter group. Reboot the DB instances after the deploy for the new group to apply
- :rocket: Persistent database connections (`CONN_MAX_AGE=300` with health checks)
- :rocket: Server, worker and LDAP outpost run on Graviton (ARM64) Fargate; both images cross-build on an x86 runner
- :rocket: Auth ALB writes access and connection logs to the `tak-vpc-<env>-bucket` bucket and adds `Strict-Transport-Security` and `X-Content-Type-Options: nosniff` response headers
- :rocket: Embedded outpost and startup analytics disabled; `AUTHENTIK_WEB__BASE_URL` set to `https://auth.<zone>`

### v3.16.0 - 2026-12-10

- :arrow_up: Authentik@2026.11.0
- :rocket: LDAP outpost image rebased onto 2026.11.0; it now carries two fixes (the DN index and successful-binds-only), since the cached-binder refresh fix is in the release
- :rocket: `PASSWORD_HASHERS_IMPORT_ALLOWED` names plain bcrypt, so the hash import API accepts the hashes the COTAK website pushes
- :pencil2: Before deploying: the `ldap-authentication-login` stage needs a session duration above zero (60 minutes agreed), or 2026.11.0 caches no LDAP bind

### v3.15.1 - 2026-12-04

- :rocket: Build & push `wftak-prod` images to ECR alongside `cotak-prod` & `cotak-staging`

### v3.15.0 - 2026-12-04

- :bug: Stack updates no longer reset the Authentik server service to a single task: `DesiredCount` is left to autoscaling
- :rocket: Server and LDAP outpost deploys start replacement tasks before stopping running ones (`MinimumHealthyPercent: 100`)
- :rocket: Server ALB health check tolerates a busy server: 10s timeout, 5 consecutive failures before a task is replaced
- :rocket: Server autoscaling minimum follows `EnvType` (2 in prod, 1 otherwise); the `ServerAutoScalingMinCapacity` parameter is removed

### v3.14.0 - 2026-12-04

- :rocket: Require TLS v1.2 or higher for all ELBs

### v3.13.1 - 2026-11-24

- :arrow_up: Update all GH Action Dependencies to latest versions

### v3.13.0 - 2026-11-23

- :bug: LDAP outpost no longer caches refused binds: a failed TAK login can no longer stick after the password or account is fixed

### v3.12.0 - 2026-11-16

- :arrow_up: Authentik@2026.8.6
- :rocket: LDAP outpost image rebased onto 2026.8.6, now also carrying the cached-binder refresh fix (provider bind settings apply without a restart)

### v3.11.1 - 2026-11-16

- :rocket: `LdapPageSize` parameter on the LDAP stack: users and groups per API page when the outpost rebuilds its snapshot (`AUTHENTIK_LDAP__PAGE_SIZE`, default 50). Raise the core's Maximum page size setting before going above 100.

### v3.11.0 - 2026-10-20

- :rocket: Significantly reduce LDAP Query overhead by switching to temporary in-house fork

### v3.10.1 - 2026-10-15

- :bug: Switch to full ARN for Secrets

### v3.10.0 - 2026-10-15

- :arrow_up: Authentik@2026.8.4
- :rocket: Migrate secrets to Task Definition `Secrets` instead of `Environment`

### v3.9.1 - 2026-09-25

- :bug: Remove old SCIM builds

### v3.9.0 - 2026-09-17

- :arrow_up: Authentik@2026.8.3, dropping the patched LDAP outpost build now that the memory fix is upstream

### v3.8.0 - 2026-09-09

- :bug: Fix significant Memory Leak in Authentik LDAP Outpost
- :arrow_up: Update GH Actions to Node 24

### v3.7.0 - 2026-08-26

- :rocket: Add Authentik Log Level configuration to the module

### v3.6.0 - 2026-08-18

- :tada: S3 media storage, replacing the EFS /media mount

### v3.5.0 - 2026-07-27

- :arrow_up: Authentik@2026.5.6

### v3.4.0 - 2026-07-10

- :arrow_up: Authentik@2026.5.4

### v3.3.0 - 2026-06-11

- :arrow_up: Authentik@2026.5.3

### v3.2.0 - 2026-05-02

- :arrow_up: Authentik@2026.5.2

### v3.1.0 - 2026-04-20

- :arrow_up: Update to latest Authentik

### v3.0.0 - 2025-08-17

- :tada: Move to Authentik

### v2.1.0 - 2025-06-16

- :tada: Add Retention on AWS Secrets

### v2.0.0 - 2025-06-16

- :tada: Update to VPC 2.0

### v1.4.0 - 2025-03-10

- :tada: Add build script for folks building outside the context of GH Actions
- :rocket: Update GH Actions to use the included build script

### v1.3.0

- :rocket: Restrict all Task Traffic to ELB SG

### v1.2.0

- :rocket: Add SG Names to policy

### v1.1.0

- :rocket: Update to latest alarms package which makes topic conditional

### v1.0.0

- :rocket: Initial Release

