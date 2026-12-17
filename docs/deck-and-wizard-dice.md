# What is in the December 10 card PDF?

The source is a **356-page duplex print file**, not a 356-card deck. Each printed card uses two pages.

| PDF pages | Printed contents | Physical copies | Distinct designs |
| --- | --- | ---: | ---: |
| 1–240 | Elemental spells, 15 copies for each of eight elements | 120 | 32 |
| 241–288 | Items, such as Healing Potion, Force Field and Wand of Magic | 24 | 18 |
| 289–340 | Events, such as Black Hole, Power Exchange and Restoration | 26 | 26 |
| 341–356 | Wizard reference cards, with powers on the reverse | 8 | 8 |
| **Total** | **170 playable deck cards plus eight references** | **178** | **84** |

The playable draw piles are 144 Spell/Item cards and 26 Event cards. The eight references do not enter either pile. The card fronts may use corner resource glyphs, a lower-left element seal, and lower-right rules sigils. Read the written instructions for timing, quantities and constraints.

## Colored wizard dice

A wizard's colored d20 identifies their specialization. Casting a matching element grants the individual bonus written on that spell; it is not a blanket modifier to every roll. Each wizard also has a specific revival power. In standard matches the simulator ties both behaviors to the current die/element, so a Power Exchange Event changes the spell bonuses and eventual revival power for the recipient. It does not move HP, hands, Mana, Items or gems. The supplied PDFs do not prescribe different d20 face distributions. Team-mode die transfers are outside the standard-mode implementation.

| Die | Reference reverse | Revival power (paraphrased) | Example of matching spell bonus |
| --- | ---: | --- | --- |
| Fire | 342 | Search the deck for Fire spells to rebuild a hand. | Fireball deals 2 HP instead of 1. |
| Earth | 344 | Other players lose 1 Mana and discard a card; active Items are discarded. | Earth Slam deals 3 HP instead of 2. |
| Light | 346 | Roll all eight dice. On 100+, steal one gem each from two different players. | Healing Light restores 3 HP instead of 2. |
| Ice | 348 | May swap two cards with the discard pile; other players' spell bonuses are frozen for one round. | Ice Armour reduces damage by 2 instead of 1. |
| Dark | 350 | Rebuild from Spells in the discard, then optionally swap wizard types. | Acid Splash does 2 HP and −4 Defense instead of 1 HP and −3. |
| Lightning | 352 | Others lose Mana equal to your pre-defeat Mana, up to 4. | Amplify adds 2 damage rather than 1; it does not add to the roll. |
| Wind | 354 | Take one card from each other player until the hand is full; they draw replacements. | Gust can swap up to two cards instead of one. |
| Nature | 356 | Other players without a Nature spell lose 1 HP and 2 Mana. | Rejuvenate restores 3 HP and Mana instead of 2. |

Power Exchange is on card PDF page 325; the book summarizes specialization and revival on PDF pages 6–7. The match engine still records the unresolved order of revival timing instead of calling the preview timing official. Prismatic Sphere can grant matching *spell* bonuses for each element; it does not itself swap the colored die.
