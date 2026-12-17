# Card-combination audit

Scope: December 2 rulebook and December 10 card deck. The customer described a confusing combination, not an official Event. Their cards and play order are unknown; none of the following is identified as their case.

## Reproduced: Amplify → Flame Strike → Swirl
- A Lightning Wizard casts Amplify (card PDF p. 47), then Flame Strike (p. 17). A defender with Swirl (p. 107) rolls 19 against the attacker's 4, with no other modifiers.
- Flame Strike has 2 printed damage for this caster; Lightning Amplify adds 2 if the attack hits. Swirl reflects the spell's damage on a successful defense. Should it reflect only the 2 printed damage, or 4 including Amplify even though the attack did not hit?
- Strict flags `swirl-bonus`. Preview reflects 4, leaving the caster at 6 HP and the defender at 10. That is a simulation assumption, not a ruling.

## Other cases to review
- **Amplify (p. 47) + Flamethrower (p. 9):** does the bonus apply to the first opponent actually hit, or to every opponent hit by the same cast? Preview currently spends it on the first resolved target, even if that target defends.
- **Acid Splash twice, from different casters (p. 205):** it cannot stack, but does the second cast reset when the defense penalty expires? Preview replaces the earlier penalty.
- **Sixth Sense (p. 85) + Sorcerer's Pendant (p. 255):** does choosing one of the top six count as a draw that allows the Pendant, or does the Pendant wait for the next ordinary draw? Preview treats the selection separately from a draw. This is a wording question, not a verified simulator ruling.

## Discovery run
300 four-player preview matches, seeds 8000–8299, 450-turn cap: 296 finished with a winner; four reached the cap. Flag counts are per simulated match and overlapping: boosted Swirl 197, next-hit bonus with a group attack 289 (includes Attack Potion), lethal Thorns timing 139, overlapping Acid Splash 63. These reflect the current bots, not real-world frequencies or the reported combination's rarity.

For the customer case, capture card names or photos, their order, which cards were merely drawn versus played, the active wizard and relevant effects, and the disputed result. Recreate the setup with a fixed deck and dice, then test any alternate order that players could reasonably try. Treat unresolved results as questions for the team, not official chatbot answers. Do not change game rules based on preview behavior.
