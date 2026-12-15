# Local credentials setup

1. Copy `.env.example` to `.env` in the project root. Fill in the Auth0 issuer URL, SPA client ID, and authorized administrator emails (comma-separated).
2. Generate a new Firebase Admin SDK service account JSON from Firebase project settings and save it as `server/serviceAccountKey.json`. The example JSON shows the expected fields; it is not a working credential.
3. Run `npm ci`, then `npm run dev` and `npm start` in separate terminals. Webpack regenerates `dist/`.
4. Revoke the previously exposed Firebase private key in Google Cloud IAM. Removing it from this ZIP does not remove it from Git history or revoke it.

Do not commit `.env` or `server/serviceAccountKey.json`. Auth0 SPA client IDs and tenant URLs are public configuration, not client secrets. Never put an Auth0 client secret into the browser bundle.
