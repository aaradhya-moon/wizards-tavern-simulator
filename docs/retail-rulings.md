# Wizards Tavern: rule decisions surfaced by the simulator

The simulator uses the supplied December 2 rulebook and December 10 card print PDF. **Strict** stops at an unresolved case. **Preview** continues with a clearly recorded test assumption. A finished preview match is useful for finding implementation bugs and potential playtest issues, not as an official answer or a balance verdict.

## First decisions to confirm

| Decision | Source | Strict check / preview choice |
| --- | --- | --- |
| How do attacks on every other player roll? | Rulebook PDF p. 12; Flamethrower p. 9, Tornado p. 99, Hailstorm p. 145, Acid Splash p. 205 in the card PDF | General combat describes one target. Preview uses one caster roll and a separate defense from each eligible target. Thunderstorm is separate: its card explicitly has each affected player make a special d20 roll. |
| Does Frenzy count as a spell toward the raised cap? | Frenzy, card PDF p. 77; rulebook PDF p. 11 | Preview counts Frenzy as one of the three spells (four for Nature), then uses the modified cost schedule. |
| Does a spell resolve when it spends the caster’s last Mana? | Rulebook PDF pp. 10–12 | Preview resolves the paid spell and ends the turn; the check is flagged rather than treated as verified. |
| When exactly does a wizard revival power resolve? | Rulebook PDF pp. 7, 10, 14; wizard references card PDF pp. 342–356 | Wizard references say “on death,” while the core rules say rejoin next round. Preview applies revival when the wizard returns to take a turn in the next round. |
| How much damage does Companion deal, and is there a separate defense? | Companion, card PDF p. 281 | The card describes a 5+ attack gate but does not specify its damage. Preview uses one HP and a normal defense roll. |

The runner also records other triggered assumptions separately, such as Swirl reflecting added damage, automatic attacks with several target reactions, event-caused knockouts with no player attacker, Banshee and Sire dice ties, exhausted draw piles, and how to represent Hands Up without physical timers. Preview bots choose to comply with accent, gesture and Sire instructions unless the event needs a seeded outcome. The Sire penalty is separately testable. Physical and social behavior must be playtested; this simulator does not measure it.

## Coverage checks

1. Use scripted cases for print-specific thresholds, timing, stacked effects, forced targeting, and revival effects.
2. Use the full-match bot runner for discovery and replay. An ordered card pair in a report means those two cards were played consecutively in the trace, not that every applicable effect was active or every legal combination possible was tested.
3. When the engine finds a missing ruling, verify the exact card and rulebook language, record the decision if the team confirms one, then add a fixed regression case before promoting it to a verified answer.
