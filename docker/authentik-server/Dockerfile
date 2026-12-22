ARG AUTHENTIK_VERSION=2026.11.0

# Commercial and GovCloud RDS CAs are published as separate bundles
FROM --platform=$BUILDPLATFORM docker.io/library/alpine:3 AS rds-ca

ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /tmp/commercial.pem
ADD https://truststore.pki.us-gov-west-1.rds.amazonaws.com/global/global-bundle.pem /tmp/govcloud.pem

RUN cat /tmp/commercial.pem /tmp/govcloud.pem > /tmp/global-bundle.pem \
    && [ "$(grep -c 'BEGIN CERTIFICATE' /tmp/global-bundle.pem)" -ge 20 ]

# The default blueprint resets the login title each time it applies, so it has to read the title itself
FROM --platform=$BUILDPLATFORM ghcr.io/goauthentik/server:${AUTHENTIK_VERSION} AS default-blueprints

RUN sed 's/^    title: Welcome to authentik!$/    title: !Env [TAK_LOGIN_TITLE, Log in]/' \
        /blueprints/default/flow-default-authentication-flow.yaml > /tmp/flow-default-authentication-flow.yaml \
    && grep -q TAK_LOGIN_TITLE /tmp/flow-default-authentication-flow.yaml

FROM ghcr.io/goauthentik/server:${AUTHENTIK_VERSION}

LABEL org.opencontainers.image.source=https://github.com/dfpc-coe/auth-infra
LABEL org.opencontainers.image.description="Authentik server for TAK server auth via LDAP"
LABEL org.opencontainers.image.licenses=MIT

COPY --from=rds-ca /tmp/global-bundle.pem /etc/rds/global-bundle.pem
COPY --chown=authentik:authentik user_settings.py /data/user_settings.py
COPY --chown=authentik:authentik tak_oidc /data/tak_oidc
COPY blueprints /blueprints/tak
COPY --from=default-blueprints /tmp/flow-default-authentication-flow.yaml /blueprints/default/flow-default-authentication-flow.yaml
