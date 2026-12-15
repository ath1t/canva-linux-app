# Canva API / OAuth integration

Status: scaffold only. Real integration requires a Canva Connect app, client ID/secret, redirect URI, approved scopes, and user consent. Never commit secrets.

Planned flow: OAuth 2.0 Authorization Code + PKCE, tokens in OS keyring, least-privilege scopes, refresh-token rotation, disconnect/revoke UI.


PKCE helper: `src/oauth-pkce.js` generates verifier/challenge/state; wire redirect handler + keyring storage once credentials exist.
