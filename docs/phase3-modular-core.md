# Phase 3 — Modular Core
Baseline: 35ee2a0e2f10fa27eec34f12d9889a95c80b7dc6 (merged PR #4). Backup v0.2.0: 14f98afac15e74752154fffef5166be5e4557a48.
Development version 0.2.2-dev; same debug and production application IDs and signing configuration.

## Architecture
- Android GameServer / MainActivity and controller transport stay unchanged. TV core/network.js wraps the native bridge and browser development mock.
- core/session.js owns roster, authenticated connection map, token pairing, identity replacement, scores and disconnect handling. It delegates validation to existing security.js.
- core/protocol.js parses native events and routes validated commands with host and game-state checks. Existing JSON wire format and allowlist remain unchanged.
- core/registry.js owns ordered bundled game registration and rejects invalid/duplicate entries.
- hub.js remains the Classic Engine facade, game lifecycle, timer and TV rendering. Existing six game scripts and controller assets remain byte-identical.
- Registry is not a dynamic SDK or marketplace. New protocol IDs require an explicit security schema. No Godot, new game or Phase 4 multiplayer feature is added.

## Acceptance
Run node tests/security.test.cjs and node tests/modular-core.test.cjs; the latter loads scripts in actual HTML order with mocked DOM, native bridge and virtual timers, tests module boundaries, pairing/host/reconnect/capacity and all six games through results and lobby. This is not Android runtime testing.
Build both debug APKs in CI. Before merge, physically retest TV remote, pairing, all six games, reconnect, camera and motion. Do not merge without owner approval.

## Release blockers carried forward from Phase 2
- Production key must be newly generated and privately stored outside repository; both signed release APKs and public certificate fingerprints must be verified. Old exposed key remains in history/backup and must never be reused. Migration from old production signature needs planning.
- Cleartext ws:// and unauthenticated TV identity remain vulnerable on hostile LAN. Trusted private LAN development only until transport/identity mitigation or documented risk decision.
- Cross-round replay and client-reported AR scoring remain unresolved; no full anti-cheat claim.
- Latest Phase 2 physical retest not independently confirmed; owner reported previous debug build passed. Phase 3 physical test required.
- CI debug signing is not proof of production signing.
