# Full-game implementation checklist

1. Transcribe the matching card print file into a versioned catalog. Each record needs a stable ID, exact name, card category, cost, legal timing/targets, effects, and page reference. Validate sample rows against the actual cards, then expand. Do not install an LLM-generated guess as a printed rule.
2. Model match state and ordered actions: roll for first player, deal four, keep or redraw two, play up to two spells or any number of affordable items, refill cards, assign defense and counter windows, finalize the turn. Use immutable recorded rolls and draws for replays.
3. Add event draws by lowest HP with highest-roll tiebreak, duration and stacking, HP/mana exhaustion, knockouts, and all eight wizard revival behaviors. Add Team Mode separately; label any printed ambiguity and keep it outside approved answers.
4. Make the UI and headless runner call the same engine. Regression-test action timing, illegal plays, a complete match ending at five gems, and a restart/replay of a browser-generated report.
5. Add generated matches only after hand-checked fixed cases pass. Track coverage of timing, state transitions, and card interactions rather than a fixed number of games. For the bot, export only cases with independently reviewed answers and current edition/source references.
