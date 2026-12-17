# Wizards Tavern Simulator

Private, offline-first rules project. The eventual goal is a standalone digital adaptation and a source of reviewed examples for the separate chatbot. Shopify is not part of this repository.

## Run

Use Node.js 24 or newer. Run `npm ci` to install the pinned dependencies.

- `npm test` verifies the rules and SQLite persistence.
- `npm start` opens a loopback-only page at http://127.0.0.1:8787.
- `npm run simulate` enumerates the 400 unmodified opposed-roll outcomes.
- `npm run replay -- run <report-id>` verifies an exact recorded replay.
- `npm run replay -- export-csv` exports the recent report index.
- `npm run replay -- approve <report-id>` records an explicit review after checking the evidence.
- `npm run replay -- export-reviewed` exports only reviewed examples for possible chatbot ingestion.

## Scope and evidence

This initial rules lab covers one standard opposed attack, costs, modifiers, defender ties, damage, gem awards, and the fifth-gem win. It does **not** implement the full match, card hands/deck, counters/combos, round events, wizard revival, or Team Mode. Browser fields are test inputs, not real card data. Nothing here should be presented to players as a complete game.

Source: December 2, 2026 supplied 24-page rulebook, PDF pages 7–8 and 10–14 (printed pp. 4–5 and 7–11). Do not substitute public product-page copy. The confirmed matching December 10 card print file has not been transcribed. Read and verify original card text before implementing the effects. Keep unresolved timings out of official chatbot sources.

## Stack and reporting

TypeScript domain engine with a Node.js test runner and SQLite. React and Vite provide the private table UI against the same typed engine. Never expose this internal report service to the public as-is. SQLite holds exact input, result, timestamp, edition, and approval flag automatically. It is ignored by Git. CSV is for team review; reviewed JSON is for a later separate chatbot ingestion step, not an automatic sync. The original rulebook, card assets, raw simulation files and any credentials do not belong in Git. See [build checklist](docs/full-game.md).
