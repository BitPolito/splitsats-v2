# `apps/mobile/src/app`

Expo Router screen wiring ONLY.
Screens here must stay thin: read state/actions from `@splitsats/app-state` and render themed components from `@splitsats/ui`.
Do NOT put Bitcoin/Nostr logic or direct SDK calls inside screen files.
