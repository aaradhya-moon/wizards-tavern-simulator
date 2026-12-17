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

## Automated bot matches (fixture sandbox)

`npm run bots -- batch 1000 100 4 --fixtures` runs unattended from opening draw to fifth-gem win (or a configurable safety cutoff), saves each result to private SQLite, and prints coverage counts, winner/starting-seat tallies, the longest match, and IDs for flagged replays. Arguments are games, initial seed, seats, max turns and no-damage limit. Bot policies include aggressive, economy, random and passive. Try `npm run bots -- batch 1 100 4 100 12 --fixtures --passive` to see a stall report. Use `npm run bots -- replay <match-id>` to reconstruct the exact moves, rolls, turns and findings.

**This sandbox uses invented test cards, not the Wizards Tavern deck.** It exercises draft-free setup, draws/redraws, spell limits, opposed rolls, health/mana/gems, synthetic counters/combos/events, knockouts and baseline revival. Its item/event effects, counters, exhaustion ordering, tiebreak repeats, and policies are test assumptions; it does not validate specific printed cards, wizard bonuses, advanced timing, Team Mode, or retail balance. These reports are not eligible for chatbot ingestion and do not appear in the reviewed report export. A high match count does not close those gaps.

## Actual December 10 deck (targeted combo lab)

`npm run retail -- coverage` lists the full 170-copy inventory from the 356-page print PDF (76 distinct names: 32 spells, 18 items and 26 events). The separate eight wizard reference fronts are not deck cards. The executable subset uses visually checked cards, not OCR guesses. The API keeps bottom-right legend icons separate from the coded card effects; written instructions govern the precise timing. All PDF page references are one-based.

`npm run retail -- scenario <input.json>` runs a deterministic ordered case with the actual supported cards. See [the combination test suite](test/retail.test.ts) for concrete inputs. It can stop on a missing card effect, an unresolved timing question, or an illegal move. It is not a full game runner: scenarios explicitly supply hands, turn starts, targets and rolls rather than modeling an entire match or trying to infer every legal order. See the full-match commands below for the separate 170-card runner. The earlier runner now requires `--fixtures` explicitly and never runs placeholder matches by default.

Verified examples include Wand of Magic before vs. after Fireball, all 400 dice pairs for that combo, Amplify versus the attack roll, Swirl on ties and failed defense rolls, counters without a defense roll, and Ice Armour expiry. Combo reports are not official rulings or chatbot input. Planned coverage: verify **each card in isolation**, then execute relevant ordered pairs and repeat/expiry boundaries, then exercise sequences of three or more cards with seeded full matches. A passed pair does not imply all longer sequences are covered. Treat physical/social Event choices as explicit inputs or documented policy, never silent automatic success.

## Automated matches with the actual printed deck

- `npm run retail -- full 60 100 4` runs 60 four-player matches in **strict** mode. On an interaction that needs a ruling, the match stops and the report points to its reason and seed. This is the default for fidelity checks.
- `npm run retail -- full 600 100 4 --preview` runs **exploratory full matches** using the real cards with explicit, logged decisions at ambiguous points. This does not certify those decisions or all combinations. Arguments are number of games, initial seed, player count, and optional turn cap.
- `npm run retail -- replay <match-id>` rebuilds the exact sequence for a result saved on your machine, including card order, rolls and provisional decisions.
- `npm run retail -- coverage` describes the separate, smaller set of isolated card effects usable by the hand-scripted scenario command.

The full runner deals all 120 Spell, 24 Item and 26 Event card copies as specified, keeps Events separate, assigns wizard elements, handles turn and counter windows, and checks card conservation. It includes all eight revival powers. The simulator makes no drinking requests; liquid state is represented only as HP and Mana. Team Mode is not implemented. The reports live in the local SQLite database and **neither strict nor preview results are automatically allowed as chatbot training or retrieval data**. The card effects in the full engine are a first implementation, not an exhaustive independent verification. Random runs report which card transitions they reached. They do not prove all possible pair orders, multistep chains, and timing boundaries are covered.

Read [Known rule decisions](docs/retail-rulings.md) before using batch outcomes as evidence about gameplay.

### Printed sigil audit and combo coverage

`npm run retail -- sigils` exports the observed bottom-right marks of all 76 card designs, including cards with no mark. The reference is rulebook PDF pages 19–20. Compound roll/target symbols count as one mark; top-corner resource glyphs and lower-left elemental seals are separate. Sigils describe where to look, not effect timing, legal targets or stacking arithmetic.

`npm run retail -- sigil-candidates` produces a list of directed test candidates for counter windows, roll order, duration and stacking, special d20 rules, and other printed features. A reverse order may be a deliberate rejection test. A full batch reports which of those orders appeared consecutively and which did not. Absence is a cue for a targeted test, not proof a combo is legal or even possible. Presence is not a passing test. For example, Frostbite carries Counter but no roll-modifier mark; its text still changes attack and defense rolls. Yes Sire! calls for a d20 in its text without printing the Special d20 mark.

[Print-file breakdown and the eight colored dice](docs/deck-and-wizard-dice.md) maps each die’s current specialization and revival power to the supplied references. Tests cover the matching spell for every die, Power Exchange moving both powers, and Light’s eight-die 100-point cutoff.
