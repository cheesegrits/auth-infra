<h1 align=center>TAK Auth Infra</h1>

<p align=center>Infrastructure to support LDAP based auth in TAK via <a href="https://goauthentik.io/">Authentik</a></p>

## AWS Deployment

### 1. Pre-Reqs

> [!IMPORTANT]
> The Auth-Infra service assumes some pre-requisite dependencies are deployed before
> initial deployment.

The following are dependencies which need to be created:

| Name                  | Notes |
| --------------------- | ----- |
| `tak-vpc-<name>`      | VPC & networking to place tasks in - [repo](https://github.com/dfpc-coe/vpc)      |

An AWS ACM certificate must also be generated that covers the subdomain that the Auth-Infra is deployed to.

### 2. Installing Dependencies

From the root directory, install the deploy dependencies

```sh
npm install
```

### 3. Authentik Server Deployment

Deployment to AWS is handled via AWS Cloudformation. The template can be found in the `./cloudformation`
directory. The deployment itself is performed by [Deploy](https://github.com/openaddresses/deploy) which
was installed in the previous step.

> [!NOTE]
> The deploy tool can be run via the following
>
> ```sh
> npx deploy
> ```
>
> To install it globally - view the deploy [README](https://github.com/openaddresses/deploy)
>
> Deploy uses your existing AWS credentials. Ensure that your `~/.aws/credentials` has an entry like:
>
> ```
> [coe]
> aws_access_key_id = <redacted>
> aws_secret_access_key = <redacted>
> ```

Deployment can then be performed via the following:

```
npx deploy create <stack>
npx deploy update <stack>
npx deploy info <stack> --outputs
npx deploy info <stack> --parameters
```

Stacks can be created, deleted, cancelled, etc all via the deploy tool. For further information
information about `deploy` functionality run the following for help.

```sh
npx deploy
```

#### Sub-Stack Deployment

The CloudFormation is split into two stacks to ensure consistent deploy results.

The first portion deploys the Authentik Server itself. The second portion deploys the Authentik LDAP Outpost.

Step 1: Create the Authenik Server Portion

```
npx deploy create <stack>
```

The custom Authentik server image in this repository bakes in
[docker/authentik-server/user_settings.py](docker/authentik-server/user_settings.py), which is copied to
`/data/user_settings.py` inside the container. Authentik loads that file automatically on startup for both the
server and worker processes. It is currently used to enable Django BCrypt password hashers for imported legacy
passwords.

#### Media Storage

Authentik media is stored in S3 per the [S3 storage guide](https://docs.goauthentik.io/sys-mgmt/ops/storage-s3/).
The server stack creates a `<stack>-<region>-media` bucket, KMS encrypted with all public access blocked, and a
CORS rule allowing `GET` from `https://auth.<hosted-zone-name>`.

`AUTHENTIK_STORAGE__BACKEND`, `AUTHENTIK_STORAGE__S3__REGION` and `AUTHENTIK_STORAGE__S3__BUCKET_NAME` are set on
the server and worker containers. There is no access key - the ECS task role carries the bucket permissions.

The bucket is retained on stack delete.

The Authentik server ECS service now always uses target-tracking autoscaling. CPU utilization is hardcoded to a
60% target and memory utilization is hardcoded to a 75% target. The minimum task count follows
`EnvType` (2 in prod, 1 otherwise) and the `ServerAutoScalingMaxCapacity` parameter can be used to bound cost. Stack updates leave
the running task count to the autoscaler.

When updating both stacks, update the server stack first and wait for it to finish before updating the LDAP
outpost stack. A restarting outpost reloads every user and group from the server, and a server that is itself
mid-deploy cannot absorb that load.

Step 2: Configure the Authentik LDAP Provider

Follow the instructions of the Authentik documentation to [create and LDAP provider](https://docs.goauthentik.io/docs/add-secure-apps/providers/ldap/generic_setup).

* **LDAP Service Account:** The username and password have been created by the above CloudFormation template as a Secrets Manager secret in `coe-auth-<stack>>/svc`.
* **LDAP Outpost AUTHENTIK_TOKEN:** The Authentik server will create an AUTHENTIK_TOKEN for the LDAP Outpost, which needs to be saved in Secrets Manager as the secret for `coe-auth-<stack>>/authentik-ldap-token`

Step 3: Create the Authentik LDAP Outpost

```
npx deploy create <stack> --template ./cloudformation/ldap.template.js
```

Step 4: Verify the LDAP DNS record

The LDAP stack now creates an `ldap.<hosted-zone-name>` Route53 alias automatically and points it at the internal NLB. For example, if the hosted zone is `epatak.org`, the stack will create `ldap.epatak.org`.

The LDAP outpost is exposed as LDAPS only on port `636`. The LDAP CloudFormation template automatically associates the VPC ACM certificate with the secure listener.

TLS terminates on the NLB at port `636` and the decrypted LDAP traffic is forwarded internally to the outpost on port `3389`.

```
ldapsearch -x -H ldaps://ldap.<domain>:636 -D "cn=akadmin,ou=users,dc=ldap,dc=goauthentik,dc=io" -W -b "ou=users,dc=ldap,dc=goauthentik,dc=io" -s sub "(objectClass=person)" dn cn uid mail
```

### Login Page

The [tak-login.yaml](docker/authentik-server/blueprints/tak-login.yaml) blueprint customizes Authentik's
`default-authentication-flow`: username and password are on one page, and compatibility mode is on so that password
managers find the fields. The logo, favicon and CSS stay in the brand, which the blueprint does not touch; a deployment
with `COTAKWebsiteURL` set has its brand managed by the [COTAK Website](#cotak-website-oidc) blueprints instead.

| Parameter | Default | Notes |
| --------- | ------- | ----- |
| `LoginTitle` | `Log in` | Page heading |
| `LoginBackground` | blank | Background image URL. Blank leaves the current background unchanged |
| `LoginRecoveryURL` | blank | Where "Forgot password" sends the user. Blank adds no link. Clearing it later does not remove the link |
| `LoginPasswordChangeURL` | blank | Where "Change password" in the user settings sends the user, for deployments where another system owns the passwords. Blank keeps the Authentik form. Clearing it later does not remove the redirect |

The passkey button opens the `tak-passkey` flow, which signs the user in without a password or a separate MFA step. Users
first enroll a passkey in their Authentik user settings. Authentik labels the button "Use a security key"; to rename it,
add this to the custom CSS of the brand:

```css
[data-ouia-component-id="passwordless"] {
    font-size: 0 !important;
}

[data-ouia-component-id="passwordless"]::before {
    content: "Log in with a passkey";
    font-size: 1rem;
}
```

MFA is required for members of `authentik Admins`: one with no device is sent to set up a passkey or an authenticator
app before the login completes. Everyone else is asked for MFA only once they have enrolled a device, and is never made
to enroll. `akadmin` is exempt and stays password only, as the way back in if an admin's device is lost. The blueprint
leaves the device classes the MFA stage accepts as the deployment has them.

Machine and service accounts have no web login. An account is one when its type is a service account or when the
system that created it set `attributes.machine_user`. Both login flows refuse it at the end, once its password or
passkey has been accepted, and the TAK Server, CloudTAK and COTAK Website applications refuse it too. Superusers are
never refused at login. LDAP binds are not affected as long as the LDAP provider binds through a flow of its own and not
through `default-authentication-flow`.

### TAK Server OIDC

The server stack configures everything [tak-infra](https://github.com/dfpc-coe/tak-infra) needs to sign users in through
OIDC. Deploy this stack before a tak-infra release that has `EnableOIDC` set.

| What | Where |
| ---- | ----- |
| Client ID & secret | Secrets Manager secret `<stack>/tak-oidc`, generated by CloudFormation |
| `TAK Server OIDC` signing key | Generated in the Authentik database on first start by [tak_oidc](docker/authentik-server/tak_oidc/apps.py) |
| `TAK Server` provider & application | [tak-server-oidc.yaml](docker/authentik-server/blueprints/tak-server-oidc.yaml) blueprint |

The redirect URI is `https://<TAKServerSubdomain>.<hosted-zone-name>/login/redirect`.

TAK Server only checks token signatures, so the `TAK Server OIDC` key must only sign for this provider and the
[CloudTAK](#cloudtak-oidc) one.

Authentik re-applies the blueprint when the file or one of its environment variables changes. ECS only reads the secret
when a task starts, so after changing the secret restart the Authentik worker and then TAK Server.

### CloudTAK OIDC

The server stack also creates the client that [CloudTAK](https://github.com/dfpc-coe/CloudTAK) signs users in with.

| What | Where |
| ---- | ----- |
| Client ID & secret | Secrets Manager secret `<stack>/cloudtak-oidc`, generated by CloudFormation |
| `CloudTAK` provider & `cloudtak` application | [cloudtak-oidc.yaml](docker/authentik-server/blueprints/cloudtak-oidc.yaml) blueprint |

The redirect URI is `https://<CloudTAKSubdomain>.<hosted-zone-name>/api/login/oidc/callback`.

In the CloudTAK login settings, enable OIDC SSO and enter:

| Setting | Value |
| ------- | ----- |
| OIDC Discovery URL | `https://auth.<hosted-zone-name>/application/o/cloudtak/.well-known/openid-configuration` |
| Client ID | `clientId` of the secret |
| Client Secret | `clientSecret` of the secret |

The provider signs with the `TAK Server OIDC` key: CloudTAK requests a user's TAK client certificate with their access
token, and TAK Server has to accept it.

CloudTAK rejects a login whose `email_verified` claim is false, which is what the default Authentik `email` mapping
sends. The blueprint adds a mapping that sends `true`, so keep "Allow users to change email" off in the Authentik
system settings.

TAK Server names the user by `preferred_username` and CloudTAK by `email`. The certificate request fails when they
differ, so the Authentik username of every user must be their email address.

After changing the secret, restart the Authentik worker and update the client secret in CloudTAK.

### COTAK Website OIDC

The COTAK website provisions the accounts in this Authentik and signs its own users in through it. Setting the
`COTAKWebsiteURL` parameter (ie `https://cotak.gov`, no trailing slash) creates its client and a brand for the Authentik
host name. Left blank, which is the default, neither blueprint does anything.

| What | Where |
| ---- | ----- |
| Client ID & secret | Secrets Manager secret `<stack>/cotak-oidc`, generated by CloudFormation |
| `COTAK` provider & `cotak` application | [cotak-oidc.yaml](docker/authentik-server/blueprints/cotak-oidc.yaml) blueprint |
| Brand for `auth.<hosted-zone-name>` & `cotak-user-settings` flow | [cotak-brand.yaml](docker/authentik-server/blueprints/cotak-brand.yaml) blueprint |

The redirect URI is `<COTAKWebsiteURL>/auth/authentik/callback`. In the website's environment set:

| Setting | Value |
| ------- | ----- |
| `AUTHENTIK_OIDC_ISSUER` | `https://auth.<hosted-zone-name>/application/o/cotak/` |
| `AUTHENTIK_OIDC_CLIENT_ID` | `clientId` of the secret |
| `AUTHENTIK_OIDC_CLIENT_SECRET` | `clientSecret` of the secret |

The provider uses `default-authentication-flow`, the same login as TAK Server and CloudTAK, and signs with the
`authentik Self-signed Certificate` key because the website verifies RS256 only. The application admits only accounts
that carry the `cotak_id` attribute the website writes, so `akadmin` and other accounts made in Authentik cannot sign in
to the website.

Logging out of the website ends the Authentik session without the screen that TAK Server and CloudTAK show. When any
Authentik session ends, the website is told through back-channel logout at `<COTAKWebsiteURL>/auth/authentik/backchannel-logout`
and ends its own session for that user.

The brand sets the title, takes the logo, favicon and login background from the website, and owns the custom CSS: a
rule added in the admin interface is lost when the blueprint applies again, so add rules to the blueprint. Its user
settings flow offers only the locale, because the website is the record of each account's name, email and username.

After changing the secret, restart the Authentik worker and update the client secret in the website's environment.

### Bind Examples

```
ldapsearch -x -H ldaps://ldap.<domain>:636 -D "cn=<username>,ou=users,dc=ldap,dc=goauthentik,dc=io" -W -b "ou=users,dc=ldap,dc=goauthentik,dc=io" -s sub "(objectClass=person)" dn cn uid mail
```

```
ldapsearch -x -H ldaps://ldap.cotak.gov:636   -D "cn=nicholas.ingalls@state.co.us,ou=users,dc=ldap,dc=goauthentik,dc=io" -W   -b "ou=groups,dc=ldap,dc=goauthentik,dc=io"   -s sub "(member=cn=nicholas.ingalls@state.co.us,ou=users,dc=ldap,dc=goauthentik,dc=io)" dn cn description
```
