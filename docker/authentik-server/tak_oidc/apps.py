from authentik.blueprints.apps import ManagedAppConfig

SIGNING_KEY_NAME = "TAK Server OIDC"


class TAKOIDCConfig(ManagedAppConfig):
    name = "data.tak_oidc"
    label = "tak_oidc"
    verbose_name = "TAK Server OIDC"
    default = True

    @ManagedAppConfig.reconcile
    def signing_key(self):
        from authentik.crypto.builder import CertificateBuilder
        from authentik.crypto.models import CertificateKeyPair

        if CertificateKeyPair.objects.filter(name=SIGNING_KEY_NAME).exists():
            return

        builder = CertificateBuilder(SIGNING_KEY_NAME)
        builder.build(validity_days=3650)
        CertificateKeyPair.objects.get_or_create(
            name=SIGNING_KEY_NAME,
            defaults={
                "certificate_data": builder.certificate,
                "key_data": builder.private_key,
            },
        )
