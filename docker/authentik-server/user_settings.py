INSTALLED_APPS = ["data.tak_oidc"]

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher",
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.BCryptSHA256PasswordHasher",
    "django.contrib.auth.hashers.BCryptPasswordHasher",
]

# From authentik 2026.11.0, which hash types the set_password_hash API imports
# without "override". This is authentik's default list plus plain bcrypt, on
# purpose: the COTAK website pushes its users' bcrypt hashes through that API.
# The website also sends "override", because the same check refuses a hash
# whose cost differs from authentik's own (bcrypt 12; the website's are 10).
# Earlier versions ignore this setting.
PASSWORD_HASHERS_IMPORT_ALLOWED = [
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.BCryptSHA256PasswordHasher",
    "django.contrib.auth.hashers.ScryptPasswordHasher",
    "django.contrib.auth.hashers.BCryptPasswordHasher",
]
