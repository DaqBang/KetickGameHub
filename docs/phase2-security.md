# Phase 2 — Security Hardening
Base: 14f98afac15e74752154fffef5166be5e4557a48. Development version 0.2.1-dev. Both TV and controller must be updated together; debug app IDs have .dev suffix and coexist with baseline.
- Six-digit PIN per TV activity, 256-bit session token, identity and active-player capacity checks, schema validation, rate limits.
- Local HTTPS asset loader, CSP, camera origin checks, no external navigation or file access.
- Old exposed keystore removed from this tree, not from baseline/history. Never reuse it. Release requires KETICK_KEYSTORE, KETICK_STORE_PASSWORD, KETICK_KEY_ALIAS, KETICK_KEY_PASSWORD from private environment. Generate new production key outside GitHub. New signature cannot update baseline APK in place.
- Cleartext ws:// remains trusted-LAN only; hostile peers/fake TV can intercept tokens. AR scores still partly client-reported. No dedicated idle unauthenticated timeout. Browser dev mode is not production pairing.
- Before merge: both debug APK builds, physical TV/phone smoke tests all six games, camera, reconnect, capacity, malformed/oversized messages and WebView isolation; private production signing verification. No Phase 3 work.
