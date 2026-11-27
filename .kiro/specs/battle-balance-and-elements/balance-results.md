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

## Search

Only the CPU scale (`CPU_SCALE`) and the rarity multipliers (`RARITIES`) were searched, with the overrides of the simulation and fixed seeds. Findings:

- The win rates of the two kinds of player move together, and the random choice stays about 24 points below the best choice. The rarity multipliers move both up or down and do not change the difference.
- With the first ranges (best choice 75–85%, random choice 60–70%), no setting was inside with both seeds. Smaller element multipliers (1.2 / 0.85 and 1.15 / 0.9) lowered the difference by only about 1 point and did not help either.
- The growth stage breakdown showed the main cause: in chapters 2 to 10 the best choice sends an ultimate partner into about 46% of the battles and a hatchling into about 10%; the random choice sends an ultimate into about 11% and a hatchling into about 22%. Only the partner sent into battle evolves, and a partner met in town starts as a hatchling. With the stage distribution of the best choice and its own win rate per stage, the random choice would win about 74% instead of about 54% (chapters 2 to 10, before the tuning), so the stages explain about 19 of the 30 points.
- The targets from chapter 2 on were relaxed to 75–86% (best choice) and 58–70% (random choice). With the element multipliers kept at 1.3 / 0.8, the setting below was inside with both seeds and had the largest margin (0.7 points from every boundary).

## After the tuning

Chosen values: `CPU_SCALE` base 0.94, step 0.10, cap 2.0 (the cap does not bind in the first 10 chapters); rarity multipliers R 1.0, SR 1.25, SSR 1.6 (weights unchanged); element multipliers 1.3 / 0.8 (unchanged).

| Chapter | Best choice (seed 1) | Best choice (seed 2) | Random choice (seed 1) | Random choice (seed 2) |
|---|---|---|---|---|
| 1 | 76.0% | 76.7% | 76.9% | 76.6% |
| 2 | 88.9% | 89.1% | 68.5% | 68.8% |
| 3 | 86.1% | 86.0% | 56.2% | 57.1% |
| 4 | 86.2% | 86.2% | 57.5% | 57.8% |
| 5 | 84.9% | 84.9% | 58.5% | 58.3% |
| 6 | 84.9% | 84.8% | 58.3% | 58.0% |
| 7 | 84.5% | 84.8% | 58.5% | 58.8% |
| 8 | 84.7% | 84.3% | 58.0% | 58.8% |
| 9 | 84.1% | 83.8% | 58.6% | 58.6% |
| 10 | 83.6% | 83.4% | 58.2% | 57.8% |
| Average of 2 to 10 | 85.3% | 85.3% | 59.1% | 59.3% |

Check against the targets: chapter 1 is 76.0–76.9% (75–85%); the averages of chapters 2 to 10 are 85.3% for the best choice (75–86%) and 59.1–59.3% for the random choice (58–70%); no chapter is more than 5 points outside its range (best choice at most 89.1%, random choice at least 56.2%); the best choice is at least 20.3 points above the random choice in every chapter from 2 to 10.

Full output of the run with seed 1:

```text
Win rate simulation: 20000 adventures for each player type, 10 chapters, seed 1
CPU scale: base 0.94, step 0.1, cap 2
Rarity multipliers: R 1, SR 1.25, SSR 1.6
Element multipliers: strong 1.3, weak 0.8

=== Best choice (chooses the partner by the element relation to the opponent)
Chapter  Battles    Wins  Win rate
      1    20000   15210   76.0%
      2    20000   17772   88.9%
      3    20000   17218   86.1%
      4    20000   17241   86.2%
      5    20000   16986   84.9%
      6    20000   16971   84.9%
      7    20000   16910   84.5%
      8    20000   16947   84.7%
      9    20000   16824   84.1%
     10    20000   16714   83.6%
Average of chapters 2 to 10: 85.3% (153583 wins in 180000 battles)

By skill of the partner (effect)
Group           Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
bond_surge        41924   21.0%   92.4%                     38550   21.4%   93.7%
power_strike      67016   33.5%   97.0%                     60600   33.7%   97.0%
speed_boost       55259   27.6%   64.8%                     49317   27.4%   65.6%
wisdom_barrier    35801   17.9%   81.6%                     31533   17.5%   83.4%

By opponent card
Group                     Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
Dawnbringer Seraph          33973   17.0%   91.1%                     29932   16.6%   93.5%
Freya, the Flame Empress    32518   16.3%   96.5%                     29943   16.6%   97.2%
Ironwall Golem              33899   16.9%   66.8%                     29933   16.6%   65.4%
Tidecaller Naiad            31590   15.8%   66.8%                     30226   16.8%   67.4%
Umbral Warden               33922   17.0%   87.2%                     29814   16.6%   90.6%
Windblade Sylph             34098   17.0%   97.1%                     30152   16.8%   98.1%

By rarity of the partner card
Group     Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
R          101668   50.8%   76.3%                     89676   49.8%   78.4%
SR          67859   33.9%   90.5%                     61830   34.4%   89.7%
SSR         30473   15.2%   97.9%                     28494   15.8%   97.8%

By element relation of the partner to the opponent (clash = light and dark)
Group     Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
clash       11989    6.0%   65.2%                     11989    6.7%   65.2%
neutral    131527   65.8%   87.9%                    115498   64.2%   90.1%
strong      46782   23.4%   77.4%                     42811   23.8%   76.1%
weak         9702    4.9%   94.7%                      9702    5.4%   94.7%

By growth stage of the partner sent into battle (the share is the distribution of the stages)
Group        Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
0 hatchling    39743   19.9%   58.7%                     19743   11.0%   41.1%
1 juvenile     33060   16.5%   70.7%                     33060   18.4%   70.7%
2 adult        25776   12.9%   86.6%                     25776   14.3%   86.6%
3 perfect      21846   10.9%   96.1%                     21846   12.1%   96.1%
4 ultimate     79575   39.8%   99.0%                     79575   44.2%   99.0%

=== Random choice (chooses the partner at random)
Chapter  Battles    Wins  Win rate
      1    20000   15380   76.9%
      2    20000   13696   68.5%
      3    20000   11239   56.2%
      4    20000   11499   57.5%
      5    20000   11708   58.5%
      6    20000   11656   58.3%
      7    20000   11700   58.5%
      8    20000   11592   58.0%
      9    20000   11726   58.6%
     10    20000   11638   58.2%
Average of chapters 2 to 10: 59.1% (106454 wins in 180000 battles)

By skill of the partner (effect)
Group           Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
bond_surge        40599   20.3%   69.7%                     37299   20.7%   68.8%
power_strike      77131   38.6%   68.5%                     70590   39.2%   65.8%
speed_boost       53236   26.6%   43.4%                     47311   26.3%   41.6%
wisdom_barrier    29034   14.5%   60.6%                     24800   13.8%   59.1%

By opponent card
Group                     Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
Dawnbringer Seraph          34009   17.0%   63.5%                     29909   16.6%   62.0%
Freya, the Flame Empress    32911   16.5%   63.7%                     30180   16.8%   61.3%
Ironwall Golem              34017   17.0%   51.2%                     29982   16.7%   47.8%
Tidecaller Naiad            31287   15.6%   49.3%                     29985   16.7%   49.0%
Umbral Warden               33736   16.9%   54.9%                     29874   16.6%   53.8%
Windblade Sylph             34040   17.0%   82.1%                     30070   16.7%   80.9%

By rarity of the partner card
Group     Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
R          119987   60.0%   48.3%                    108033   60.0%   46.8%
SR          60235   30.1%   75.4%                     54176   30.1%   72.8%
SSR         19778    9.9%   93.5%                     17791    9.9%   92.8%

By element relation of the partner to the opponent (clash = light and dark)
Group     Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
clash        6820    3.4%   61.5%                      6820    3.8%   61.5%
neutral    142647   71.3%   60.6%                    126683   70.4%   59.1%
strong      27231   13.6%   82.9%                     23195   12.9%   81.4%
weak        23302   11.7%   36.8%                     23302   12.9%   36.8%

By growth stage of the partner sent into battle (the share is the distribution of the stages)
Group        Battles   Share  Win rate  Chapters 2-10: battles   Share  Win rate
0 hatchling    58781   29.4%   43.8%                     38781   21.5%   26.8%
1 juvenile     53437   26.7%   52.8%                     53437   29.7%   52.8%
2 adult        41645   20.8%   66.2%                     41645   23.1%   66.2%
3 perfect      26436   13.2%   81.6%                     26436   14.7%   81.6%
4 ultimate     19701    9.9%   94.8%                     19701   10.9%   94.8%
```
