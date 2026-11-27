# Balance results

Win rates measured with `scripts/simulate-win-rate.mjs` (20,000 adventures for each player type, 10 chapters). The best choice player chooses the partner by the element relation to the opponent, and the random choice player chooses at random. The scene choices are random, and the skill is used whenever one is left. Targets (Requirement 5, relaxed after the first tuning): chapter 1 between 75% and 85%; from chapter 2 on, best choice between 75% and 86% and random choice between 58% and 70% (first 75–85% and 60–70%); the best choice at least 5 points above the random choice in every chapter from 2 to 10; the averages of chapters 2 to 10 inside the ranges, and no single chapter more than 5 points outside.

## Before the tuning

The baseline uses the new rules (element advantages, working skill buffs, six opponents, the chapter 1 opponent rule) with the numbers as they were before the tuning: `CPU_SCALE` base 0.88, step 0.12, cap 1.6, and the rarity multipliers R 1.0, SR 1.08, SSR 1.16. The rules before this feature cannot be measured with this script, because it uses the current reducer.

| Chapter | Best choice (seed 1) | Best choice (seed 2) | Random choice (seed 1) | Random choice (seed 2) |
|---|---|---|---|---|
| 1 | 84.3% | 84.1% | 84.3% | 85.0% |
| 2 | 88.3% | 87.7% | 63.9% | 63.7% |
| 3 | 84.4% | 84.2% | 50.9% | 51.2% |
| 4 | 84.1% | 83.5% | 50.0% | 49.8% |
| 5 | 82.5% | 82.6% | 48.5% | 47.8% |
| 6 | 81.6% | 82.2% | 47.4% | 47.5% |
| 7 | 81.2% | 81.0% | 46.1% | 46.2% |
| 8 | 83.2% | 83.0% | 53.9% | 53.8% |
| 9 | 85.1% | 84.6% | 61.7% | 61.4% |
| 10 | 86.5% | 86.1% | 68.0% | 68.5% |
| Average of 2 to 10 | 84.1% | 83.9% | 54.5% | 54.4% |

Full output of the run with seed 1 (the breakdowns are for chapters 1 to 10 and, in the last columns, for chapters 2 to 10):

```text
Win rate simulation: 20000 adventures for each player type, 10 chapters, seed 1
CPU scale: base 0.88, step 0.12, cap 1.6
Rarity multipliers: R 1, SR 1.08, SSR 1.16

=== Best choice (chooses the partner by the element relation to the opponent)
Chapter  Battles    Wins  Win rate
      1    20000   16866   84.3%
      2    20000   17670   88.3%
      3    20000   16871   84.4%
      4    20000   16828   84.1%
      5    20000   16510   82.5%
      6    20000   16321   81.6%
      7    20000   16234   81.2%
      8    20000   16634   83.2%
      9    20000   17028   85.1%
     10    20000   17293   86.5%
Average of chapters 2 to 10: 84.1% (151389 wins in 180000 battles)

By skill of the partner (effect)
Group           Battles  Win rate  Chapters 2-10: battles  Win rate
bond_surge        42016   92.9%                     38637   93.3%
power_strike      66230   96.9%                     59845   96.6%
speed_boost       55479   63.7%                     49518   63.2%
wisdom_barrier    36275   82.0%                     32000   81.9%

By opponent card
Group                     Battles  Win rate  Chapters 2-10: battles  Win rate
Dawnbringer Seraph          34123   92.6%                     30095   93.8%
Freya, the Flame Empress    32990   97.0%                     30252   97.0%
Ironwall Golem              34030   64.3%                     30047   61.4%
Tidecaller Naiad            31420   65.4%                     30062   65.3%
Umbral Warden               33550   87.1%                     29579   89.4%
Windblade Sylph             33887   97.5%                     29965   97.8%

By rarity of the partner card
Group     Battles  Win rate  Chapters 2-10: battles  Win rate
R          114816   82.0%                    102757   82.5%
SR          62815   86.1%                     56818   85.4%
SSR         22369   89.4%                     20425   88.5%

By element relation of the partner to the opponent (clash = light and dark)
Group     Battles  Win rate  Chapters 2-10: battles  Win rate
clash       11511   62.8%                     11511   62.8%
neutral    131766   88.2%                    115687   89.2%
strong      46571   74.9%                     42650   72.9%
weak        10152   97.1%                     10152   97.1%

=== Random choice (chooses the partner at random)
Chapter  Battles    Wins  Win rate
      1    20000   16867   84.3%
      2    20000   12782   63.9%
      3    20000   10176   50.9%
      4    20000    9998   50.0%
      5    20000    9698   48.5%
      6    20000    9473   47.4%
      7    20000    9212   46.1%
      8    20000   10777   53.9%
      9    20000   12348   61.7%
     10    20000   13600   68.0%
Average of chapters 2 to 10: 54.5% (98064 wins in 180000 battles)

By skill of the partner (effect)
Group           Battles  Win rate  Chapters 2-10: battles  Win rate
bond_surge        40482   67.9%                     37229   66.0%
power_strike      76853   64.4%                     70308   61.2%
speed_boost       53485   39.4%                     47485   36.0%
wisdom_barrier    29180   57.7%                     24978   53.5%

By opponent card
Group                     Battles  Win rate  Chapters 2-10: battles  Win rate
Dawnbringer Seraph          34132   60.5%                     30075   57.3%
Freya, the Flame Empress    32655   60.8%                     30005   57.6%
Ironwall Golem              33915   47.2%                     29912   41.9%
Tidecaller Naiad            31555   44.6%                     30156   43.4%
Umbral Warden               33679   51.3%                     29723   48.9%
Windblade Sylph             34064   79.6%                     30129   77.7%

By rarity of the partner card
Group     Battles  Win rate  Chapters 2-10: battles  Win rate
R          119147   52.5%                    107297   49.7%
SR          60779   62.8%                     54656   59.5%
SSR         20074   70.8%                     18047   67.6%

By element relation of the partner to the opponent (clash = light and dark)
Group     Battles  Win rate  Chapters 2-10: battles  Win rate
clash        6771   58.6%                      6771   58.6%
neutral    142816   57.1%                    126730   54.1%
strong      27202   80.8%                     23288   78.1%
weak        23211   31.9%                     23211   31.9%
```
