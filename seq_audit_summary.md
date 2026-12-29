# Sequential ISR relevance audit · CS2Italy 2027
Nine scenarios × 9,150 synthetic profiles. Totals count memberships across scenarios. Primary settings use μ + 3σ, city z₀ = 1.5 and z cap 3.5. All five v03 checks passed.
**At the primary settings**, 35,965 pairs pass D and 28,906 pass geography. Weighted SEQ-A retains 18,077. Strict SEQ-B retains 2,692 with city calibration or 1,591 with survivor calibration. These are routing counts. The benchmark supplies no ground truth for affectedness.
**Kinship alone never reaches 0.15.** The largest observed capped increment is 0.05. Accepting every relative increases the city-calibrated A and B totals to 40,783 and 15,192. In ID 44 the corresponding under-65 counts are 3,938 and 1,371 (302 for survivor-calibrated B). These are possible caregiver ties. The graph does not verify caregiving.
## Baselines and role bleed
M4_v03 applies calibrated scoring and restricted social expansion after historical pruning. M4_pure stops at D∩G. M3 thresholds weighted D and home G. SEQ_res instead uses D and a fixed 3σ home gate. ID 90 passes both registry gates.

| id | N | M0 | M1 | M2 | M3 | M4_v03 | M4_pure | SEQ_res | M2_leak |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 9150 | 9150 | 1043 | 441 | 409 | 83 | 83 | 83 | 326 |
| 21 | 9150 | 9150 | 5551 | 2031 | 1923 | 2031 | 4123 | 3769 | 0 |
| 32 | 9150 | 9150 | 8388 | 5785 | 5608 | 2197 | 2197 | 2034 | 649 |
| 86 | 9150 | 9150 | 8720 | 3884 | 2695 | 930 | 930 | 882 | 1587 |
| 44 | 9150 | 9150 | 8979 | 7285 | 6766 | 1079 | 1079 | 1075 | 3157 |
| 82 | 9150 | 9150 | 9150 | 8276 | 7762 | 112 | 112 | 112 | 7587 |
| 98 | 9150 | 9150 | 9102 | 4775 | 4762 | 4714 | 4714 | 4714 | 0 |
| 97 | 9150 | 9150 | 9150 | 9150 | 9150 | 6518 | 6518 | 6518 | 0 |
| 90 | 9150 | 9150 | 9150 | 519 | 0 | 519 | 9150 | 9150 | 0 |
| Total | 82350 | 82350 | 69233 | 42146 | 39075 | 18183 | 28906 | 28337 | 13306 |

A leak means D = 0 and no incoming eligible one-hop link from any D-positive profile. Neutral scenarios have no role restriction and contribute zero. M2 has 13,306 such admissions. All sequential configurations have zero by construction. For example, minors connected to eligible adults are excluded from this leak count even if admitted by M2 directly.
## Primary funnels
B counts only new relatives. The threshold rule adds zero throughout, so its final count equals Core A. The last two columns give the all-links expansion and union. Pool moments are recomputed inside each gate.

### SEQ-A · city

| ID | N | D | D∩G | Core A | B thresh | Final thresh | B all | Final all |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 9150 | 83 | 83 | 83 | 0 | 83 | 167 | 250 |
| 21 | 9150 | 9150 | 4123 | 1950 | 0 | 1950 | 2071 | 4021 |
| 32 | 9150 | 4226 | 2197 | 2197 | 0 | 2197 | 2783 | 4980 |
| 86 | 9150 | 930 | 930 | 930 | 0 | 930 | 3769 | 4699 |
| 44 | 9150 | 1082 | 1079 | 1079 | 0 | 1079 | 3939 | 5018 |
| 82 | 9150 | 112 | 112 | 112 | 0 | 112 | 653 | 765 |
| 98 | 9150 | 4714 | 4714 | 4714 | 0 | 4714 | 4323 | 9037 |
| 97 | 9150 | 6518 | 6518 | 6518 | 0 | 6518 | 2632 | 9150 |
| 90 | 9150 | 9150 | 9150 | 494 | 0 | 494 | 2369 | 2863 |
| Total | 82350 | 35965 | 28906 | 18077 | 0 | 18077 | 22706 | 40783 |

### SEQ-A · pool

| ID | N | D | D∩G | Core A | B thresh | Final thresh | B all | Final all |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 9150 | 83 | 83 | 83 | 0 | 83 | 167 | 250 |
| 21 | 9150 | 9150 | 4123 | 1950 | 0 | 1950 | 2071 | 4021 |
| 32 | 9150 | 4226 | 2197 | 2197 | 0 | 2197 | 2783 | 4980 |
| 86 | 9150 | 930 | 930 | 930 | 0 | 930 | 3769 | 4699 |
| 44 | 9150 | 1082 | 1079 | 1079 | 0 | 1079 | 3939 | 5018 |
| 82 | 9150 | 112 | 112 | 112 | 0 | 112 | 653 | 765 |
| 98 | 9150 | 4714 | 4714 | 4714 | 0 | 4714 | 4323 | 9037 |
| 97 | 9150 | 6518 | 6518 | 6518 | 0 | 6518 | 2632 | 9150 |
| 90 | 9150 | 9150 | 9150 | 494 | 0 | 494 | 2369 | 2863 |
| Total | 82350 | 35965 | 28906 | 18077 | 0 | 18077 | 22706 | 40783 |

### SEQ-B · city

| ID | N | D | D∩G | Core A | B thresh | Final thresh | B all | Final all |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 9150 | 83 | 83 | 9 | 0 | 9 | 71 | 80 |
| 21 | 9150 | 9150 | 4123 | 141 | 0 | 141 | 759 | 900 |
| 32 | 9150 | 4226 | 2197 | 19 | 0 | 19 | 80 | 99 |
| 86 | 9150 | 930 | 930 | 454 | 0 | 454 | 2162 | 2616 |
| 44 | 9150 | 1082 | 1079 | 318 | 0 | 318 | 1486 | 1804 |
| 82 | 9150 | 112 | 112 | 53 | 0 | 53 | 332 | 385 |
| 98 | 9150 | 4714 | 4714 | 440 | 0 | 440 | 2105 | 2545 |
| 97 | 9150 | 6518 | 6518 | 764 | 0 | 764 | 3136 | 3900 |
| 90 | 9150 | 9150 | 9150 | 494 | 0 | 494 | 2369 | 2863 |
| Total | 82350 | 35965 | 28906 | 2692 | 0 | 2692 | 12500 | 15192 |

### SEQ-B · pool

| ID | N | D | D∩G | Core A | B thresh | Final thresh | B all | Final all |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 9150 | 83 | 83 | 9 | 0 | 9 | 71 | 80 |
| 21 | 9150 | 9150 | 4123 | 157 | 0 | 157 | 844 | 1001 |
| 32 | 9150 | 4226 | 2197 | 5 | 0 | 5 | 18 | 23 |
| 86 | 9150 | 930 | 930 | 62 | 0 | 62 | 317 | 379 |
| 44 | 9150 | 1082 | 1079 | 61 | 0 | 61 | 338 | 399 |
| 82 | 9150 | 112 | 112 | 6 | 0 | 6 | 28 | 34 |
| 98 | 9150 | 4714 | 4714 | 312 | 0 | 312 | 1629 | 1941 |
| 97 | 9150 | 6518 | 6518 | 485 | 0 | 485 | 2316 | 2801 |
| 90 | 9150 | 9150 | 9150 | 494 | 0 | 494 | 2369 | 2863 |
| Total | 82350 | 35965 | 28906 | 1591 | 0 | 1591 | 7930 | 9521 |

## Gains beyond the home registry
Gains are set differences. For new core members the nearest qualifying non-home anchor determines attribution. New relatives outside the registry count once as X. No direct member can cross the geographic gate by semantics alone, and ID 90 already has everyone in SEQ_res. S boost separately counts core scores that would fall below 0.15 without S. Loss counts registry members absent from the final public. Final = registry + gains − losses.
The primary A core gains 184 workplace and 42 property memberships. Of 505 S boosts, 494 are global and 11 belong to ID 21. The strict filter also rejects otherwise high-scoring stakeholders.

### SEQ-A · city

| ID | X rule | Gain | Work | Property | S only | X | Loss | S boost | 44 under 65 | Leaks |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 21 | +X_thresh | 11 | 11 | 0 | 0 | 0 | 1830 | 11 | 0 | 0 |
| 32 | +X_thresh | 163 | 121 | 42 | 0 | 0 | 0 | 0 | 0 | 0 |
| 86 | +X_thresh | 48 | 48 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 44 | +X_thresh | 4 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 82 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 98 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 97 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 90 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 8656 | 494 | 0 | 0 |
| Total | +X_thresh | 226 | 184 | 42 | 0 | 0 | 10486 | 505 | 0 | 0 |
| 1 | +X_all | 167 | 0 | 0 | 0 | 167 | 0 | 0 | 0 | 0 |
| 21 | +X_all | 1502 | 11 | 0 | 0 | 1491 | 1250 | 11 | 0 | 0 |
| 32 | +X_all | 2946 | 121 | 42 | 0 | 2783 | 0 | 0 | 0 | 0 |
| 86 | +X_all | 3817 | 48 | 0 | 0 | 3769 | 0 | 0 | 0 | 0 |
| 44 | +X_all | 3943 | 4 | 0 | 0 | 3939 | 0 | 0 | 3938 | 0 |
| 82 | +X_all | 653 | 0 | 0 | 0 | 653 | 0 | 0 | 0 | 0 |
| 98 | +X_all | 4323 | 0 | 0 | 0 | 4323 | 0 | 0 | 0 | 0 |
| 97 | +X_all | 2632 | 0 | 0 | 0 | 2632 | 0 | 0 | 0 | 0 |
| 90 | +X_all | 0 | 0 | 0 | 0 | 0 | 6287 | 494 | 0 | 0 |
| Total | +X_all | 19983 | 184 | 42 | 0 | 19757 | 7537 | 505 | 3938 | 0 |

### SEQ-A · pool

| ID | X rule | Gain | Work | Property | S only | X | Loss | S boost | 44 under 65 | Leaks |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 21 | +X_thresh | 11 | 11 | 0 | 0 | 0 | 1830 | 11 | 0 | 0 |
| 32 | +X_thresh | 163 | 121 | 42 | 0 | 0 | 0 | 0 | 0 | 0 |
| 86 | +X_thresh | 48 | 48 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 44 | +X_thresh | 4 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 82 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 98 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 97 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 90 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 8656 | 494 | 0 | 0 |
| Total | +X_thresh | 226 | 184 | 42 | 0 | 0 | 10486 | 505 | 0 | 0 |
| 1 | +X_all | 167 | 0 | 0 | 0 | 167 | 0 | 0 | 0 | 0 |
| 21 | +X_all | 1502 | 11 | 0 | 0 | 1491 | 1250 | 11 | 0 | 0 |
| 32 | +X_all | 2946 | 121 | 42 | 0 | 2783 | 0 | 0 | 0 | 0 |
| 86 | +X_all | 3817 | 48 | 0 | 0 | 3769 | 0 | 0 | 0 | 0 |
| 44 | +X_all | 3943 | 4 | 0 | 0 | 3939 | 0 | 0 | 3938 | 0 |
| 82 | +X_all | 653 | 0 | 0 | 0 | 653 | 0 | 0 | 0 | 0 |
| 98 | +X_all | 4323 | 0 | 0 | 0 | 4323 | 0 | 0 | 0 | 0 |
| 97 | +X_all | 2632 | 0 | 0 | 0 | 2632 | 0 | 0 | 0 | 0 |
| 90 | +X_all | 0 | 0 | 0 | 0 | 0 | 6287 | 494 | 0 | 0 |
| Total | +X_all | 19983 | 184 | 42 | 0 | 19757 | 7537 | 505 | 3938 | 0 |

### SEQ-B · city

| ID | X rule | Gain | Work | Property | S only | X | Loss | S boost | 44 under 65 | Leaks |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 74 | 0 | 0 | 0 |
| 21 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 3628 | 11 | 0 | 0 |
| 32 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 2015 | 0 | 0 | 0 |
| 86 | +X_thresh | 15 | 15 | 0 | 0 | 0 | 443 | 0 | 0 | 0 |
| 44 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 757 | 0 | 0 | 0 |
| 82 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 59 | 0 | 0 | 0 |
| 98 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 4274 | 0 | 0 | 0 |
| 97 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 5754 | 0 | 0 | 0 |
| 90 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 8656 | 494 | 0 | 0 |
| Total | +X_thresh | 15 | 15 | 0 | 0 | 0 | 25660 | 505 | 0 | 0 |
| 1 | +X_all | 51 | 0 | 0 | 0 | 51 | 54 | 0 | 0 | 0 |
| 21 | +X_all | 286 | 0 | 0 | 0 | 286 | 3155 | 11 | 0 | 0 |
| 32 | +X_all | 34 | 0 | 0 | 0 | 34 | 1969 | 0 | 0 | 0 |
| 86 | +X_all | 2084 | 15 | 0 | 0 | 2069 | 350 | 0 | 0 | 0 |
| 44 | +X_all | 1371 | 0 | 0 | 0 | 1371 | 642 | 0 | 1371 | 0 |
| 82 | +X_all | 330 | 0 | 0 | 0 | 330 | 57 | 0 | 0 | 0 |
| 98 | +X_all | 1153 | 0 | 0 | 0 | 1153 | 3322 | 0 | 0 | 0 |
| 97 | +X_all | 1033 | 0 | 0 | 0 | 1033 | 3651 | 0 | 0 | 0 |
| 90 | +X_all | 0 | 0 | 0 | 0 | 0 | 6287 | 494 | 0 | 0 |
| Total | +X_all | 6342 | 15 | 0 | 0 | 6327 | 19487 | 505 | 1371 | 0 |

### SEQ-B · pool

| ID | X rule | Gain | Work | Property | S only | X | Loss | S boost | 44 under 65 | Leaks |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 74 | 0 | 0 | 0 |
| 21 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 3612 | 11 | 0 | 0 |
| 32 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 2029 | 0 | 0 | 0 |
| 86 | +X_thresh | 2 | 2 | 0 | 0 | 0 | 822 | 0 | 0 | 0 |
| 44 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 1014 | 0 | 0 | 0 |
| 82 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 106 | 0 | 0 | 0 |
| 98 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 4402 | 0 | 0 | 0 |
| 97 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 6033 | 0 | 0 | 0 |
| 90 | +X_thresh | 0 | 0 | 0 | 0 | 0 | 8656 | 494 | 0 | 0 |
| Total | +X_thresh | 2 | 2 | 0 | 0 | 0 | 26748 | 505 | 0 | 0 |
| 1 | +X_all | 51 | 0 | 0 | 0 | 51 | 54 | 0 | 0 | 0 |
| 21 | +X_all | 312 | 0 | 0 | 0 | 312 | 3080 | 11 | 0 | 0 |
| 32 | +X_all | 6 | 0 | 0 | 0 | 6 | 2017 | 0 | 0 | 0 |
| 86 | +X_all | 298 | 2 | 0 | 0 | 296 | 801 | 0 | 0 | 0 |
| 44 | +X_all | 302 | 0 | 0 | 0 | 302 | 978 | 0 | 302 | 0 |
| 82 | +X_all | 28 | 0 | 0 | 0 | 28 | 106 | 0 | 0 | 0 |
| 98 | +X_all | 890 | 0 | 0 | 0 | 890 | 3663 | 0 | 0 | 0 |
| 97 | +X_all | 748 | 0 | 0 | 0 | 748 | 4465 | 0 | 0 | 0 |
| 90 | +X_all | 0 | 0 | 0 | 0 | 0 | 6287 | 494 | 0 | 0 |
| Total | +X_all | 2635 | 2 | 0 | 0 | 2633 | 21451 | 505 | 302 | 0 |

## Cosine evaluations
Counts are per run. Each spatial pass reuses its survivor cosines for both variants, both reference populations and all cutoffs. The city reference uses moments cached from M2. Without those moments, estimating a new city baseline requires all 82,350 pairs. Pool calibration needs only survivors. Savings measure cosine calls, not elapsed time.

| ID | Flat | 3σ | Saved | Saved % | 2σ | Saved | Saved % |
|:---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 9150 | 83 | 9067 | 99.093 | 83 | 9067 | 99.093 |
| 21 | 9150 | 4123 | 5027 | 54.94 | 2421 | 6729 | 73.541 |
| 32 | 9150 | 2197 | 6953 | 75.989 | 1354 | 7796 | 85.202 |
| 86 | 9150 | 930 | 8220 | 89.836 | 930 | 8220 | 89.836 |
| 44 | 9150 | 1079 | 8071 | 88.208 | 1079 | 8071 | 88.208 |
| 82 | 9150 | 112 | 9038 | 98.776 | 112 | 9038 | 98.776 |
| 98 | 9150 | 4714 | 4436 | 48.481 | 2193 | 6957 | 76.033 |
| 97 | 9150 | 6518 | 2632 | 28.765 | 6518 | 2632 | 28.765 |
| 90 | 9150 | 9150 | 0 | 0 | 9150 | 0 | 0 |
| Total | 82350 | 28906 | 53444 | 64.899 | 23840 | 58510 | 71.05 |

## Semantic enrichment and verbosity
Rank by descending raw cosine, breaking ties by ascending numeric profile ID. U denotes unemployed in the first occupation. Length is the character count of the exact t1 embedding input. Δ compares the unemployed median to the entire same pool. Lift divides top-25 prevalence by pool prevalence. A dash indicates no unemployed comparison group.
At 3σ the city-wide +54.96% gap shrinks to −0.49% for ID 44 and +1.02% for ID 82. Unemployed profiles still account for 25/25 and 10/25 top matches respectively. ID 86 excludes unemployed profiles. ID 90 retains the full population. These associations cannot isolate a causal length effect.

| ID | Gate | Pool | U | Median | U median | Δ % | Top U | Top median | U lift | Tie at 25 |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 86 | city | 9150 | 1407 | 242 | 375 | 54.959 | 0 | 443 | 0 | no |
| 86 | 3 | 930 | 0 | 434.5 | — | — | 0 | 443 | — | no |
| 86 | 2 | 930 | 0 | 434.5 | — | — | 0 | 443 | — | no |
| 44 | city | 9150 | 1407 | 242 | 375 | 54.959 | 22 | 368 | 5.723 | no |
| 44 | 3 | 1079 | 830 | 405 | 403 | -0.494 | 25 | 389 | 1.3 | no |
| 44 | 2 | 1079 | 830 | 405 | 403 | -0.494 | 25 | 389 | 1.3 | no |
| 82 | city | 9150 | 1407 | 242 | 375 | 54.959 | 21 | 445 | 5.463 | no |
| 82 | 3 | 112 | 19 | 98 | 99 | 1.02 | 10 | 107 | 2.358 | yes |
| 82 | 2 | 112 | 19 | 98 | 99 | 1.02 | 10 | 107 | 2.358 | yes |
| 90 | city | 9150 | 1407 | 242 | 375 | 54.959 | 4 | 544 | 1.041 | no |
| 90 | 3 | 9150 | 1407 | 242 | 375 | 54.959 | 4 | 544 | 1.041 | no |
| 90 | 2 | 9150 | 1407 | 242 | 375 | 54.959 | 4 | 544 | 1.041 | no |

Most frequent tags in the top 25 appear below with counts and enrichment over the same pool. Tags can overlap. JSON gives up to five per category.

| ID | Gate | Job | Activity | Specialization |
|:---|---:|---:|---:|---:|
| 86 | city | Shift Supervisor (25, 166.364×) | Chess (1, 4.946×) · Painting (1, 6.31×) | Business Admin (17, 10.37×) · Engineering (4, 1.638×) |
| 86 | 3 | Shift Supervisor (24, 22.32×) · Plant Operator (1, 0.138×) | Baking (1, 9.3×) · Camping (1, 6.2×) | Business Admin (15, 4.612×) · Business (4, 2.918×) |
| 86 | 2 | Shift Supervisor (24, 22.32×) · Plant Operator (1, 0.138×) | Baking (1, 9.3×) · Camping (1, 6.2×) | Business Admin (15, 4.612×) · Business (4, 2.918×) |
| 44 | city | unemployed (22, 5.723×) · Admin / Assistants (1, 1.989×) | Volunteering (5, 33.889×) · Cooking (1, 3.66×) | IT (5, 3.327×) · Hotel Management (2, 4.463×) |
| 44 | 3 | unemployed (25, 1.3×) | Cooking (1, 8.632×) · Cycling (1, 4.796×) | Public Administration (5, 5.832×) · IT (4, 2.577×) |
| 44 | 2 | unemployed (25, 1.3×) | Cooking (1, 8.632×) · Cycling (1, 4.796×) | Public Administration (5, 5.832×) · IT (4, 2.577×) |
| 82 | city | unemployed (21, 5.463×) · Art/Craft Instructor (4, 16.449×) | Baking (1, 5.463×) · Basketball (1, 3.211×) | Music (16, 16.589×) · Arts (7, 13.701×) |
| 82 | 3 | unemployed (10, 2.358×) · child (5, 0.723×) | Music (playing instrument) (19, 1.199×) · Singing (6, 0.656×) | Fine Arts (5, 3.733×) · Music (4, 2.987×) |
| 82 | 2 | unemployed (10, 2.358×) · child (5, 0.723×) | Music (playing instrument) (19, 1.199×) · Singing (6, 0.656×) | Fine Arts (5, 3.733×) · Music (4, 2.987×) |
| 90 | city | Business Analyst / Manager (7, 20.829×) · unemployed (4, 1.041×) | Language Learning (1, 7.625×) | Business Admin (12, 7.32×) · Engineering (10, 4.094×) |
| 90 | 3 | Business Analyst / Manager (7, 20.829×) · unemployed (4, 1.041×) | Language Learning (1, 7.625×) | Business Admin (12, 7.32×) · Engineering (10, 4.094×) |
| 90 | 2 | Business Analyst / Manager (7, 20.829×) · unemployed (4, 1.041×) | Language Learning (1, 7.625×) | Business Admin (12, 7.32×) · Engineering (10, 4.094×) |

## Sensitivity
Columns give final membership. Thresholded totals also equal core size. The fixed home comparator remains at 3σ throughout. JSON includes all funnel and recovery fields for each row.

### Nine-scenario total

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 19853 | 45590 | 9430 | 36727 |
| 3 | city | 1 | 18781 | 43441 | 5887 | 28118 |
| 3 | city | 1.5 | 18077 | 40783 | 2692 | 15192 |
| 3 | city | 2 | 17728 | 38849 | 1258 | 7809 |
| 3 | pool | 0.5 | 19857 | 45602 | 7651 | 30767 |
| 3 | pool | 1 | 18782 | 43441 | 4279 | 21120 |
| 3 | pool | 1.5 | 18077 | 40783 | 1591 | 9521 |
| 3 | pool | 2 | 17728 | 38849 | 584 | 3717 |
| 2 | city | 0.5 | 16486 | 41787 | 8154 | 32176 |
| 2 | city | 1 | 15414 | 39638 | 5096 | 24515 |
| 2 | city | 1.5 | 14710 | 36980 | 2441 | 13711 |
| 2 | city | 2 | 14362 | 35046 | 1173 | 7226 |
| 2 | pool | 0.5 | 16494 | 41808 | 6547 | 26679 |
| 2 | pool | 1 | 15416 | 39640 | 3634 | 18040 |
| 2 | pool | 1.5 | 14710 | 36980 | 1438 | 8505 |
| 2 | pool | 2 | 14362 | 35046 | 538 | 3385 |

### ID 1

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 83 | 250 | 22 | 132 |
| 3 | city | 1 | 83 | 250 | 14 | 99 |
| 3 | city | 1.5 | 83 | 250 | 9 | 80 |
| 3 | city | 2 | 83 | 250 | 3 | 31 |
| 3 | pool | 0.5 | 83 | 250 | 20 | 118 |
| 3 | pool | 1 | 83 | 250 | 13 | 95 |
| 3 | pool | 1.5 | 83 | 250 | 9 | 80 |
| 3 | pool | 2 | 83 | 250 | 3 | 31 |
| 2 | city | 0.5 | 83 | 250 | 22 | 132 |
| 2 | city | 1 | 83 | 250 | 14 | 99 |
| 2 | city | 1.5 | 83 | 250 | 9 | 80 |
| 2 | city | 2 | 83 | 250 | 3 | 31 |
| 2 | pool | 0.5 | 83 | 250 | 20 | 118 |
| 2 | pool | 1 | 83 | 250 | 13 | 95 |
| 2 | pool | 1.5 | 83 | 250 | 9 | 80 |
| 2 | pool | 2 | 83 | 250 | 3 | 31 |

### ID 21

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 1976 | 4111 | 492 | 2395 |
| 3 | city | 1 | 1956 | 4036 | 288 | 1630 |
| 3 | city | 1.5 | 1950 | 4021 | 141 | 900 |
| 3 | city | 2 | 1946 | 4010 | 69 | 472 |
| 3 | pool | 0.5 | 1980 | 4123 | 522 | 2499 |
| 3 | pool | 1 | 1957 | 4036 | 309 | 1722 |
| 3 | pool | 1.5 | 1950 | 4021 | 157 | 1001 |
| 3 | pool | 2 | 1946 | 4010 | 78 | 511 |
| 2 | city | 0.5 | 1973 | 4099 | 489 | 2371 |
| 2 | city | 1 | 1953 | 4024 | 285 | 1606 |
| 2 | city | 1.5 | 1947 | 4009 | 138 | 868 |
| 2 | city | 2 | 1944 | 3998 | 67 | 448 |
| 2 | pool | 0.5 | 1981 | 4120 | 551 | 2574 |
| 2 | pool | 1 | 1955 | 4026 | 322 | 1796 |
| 2 | pool | 1.5 | 1947 | 4009 | 173 | 1072 |
| 2 | pool | 2 | 1944 | 3998 | 83 | 528 |

### ID 32

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 2197 | 4980 | 1007 | 3904 |
| 3 | city | 1 | 2197 | 4980 | 778 | 3320 |
| 3 | city | 1.5 | 2197 | 4980 | 19 | 99 |
| 3 | city | 2 | 2197 | 4980 | 1 | 5 |
| 3 | pool | 0.5 | 2197 | 4980 | 864 | 3560 |
| 3 | pool | 1 | 2197 | 4980 | 679 | 3011 |
| 3 | pool | 1.5 | 2197 | 4980 | 5 | 23 |
| 3 | pool | 2 | 2197 | 4980 | 0 | 0 |
| 2 | city | 0.5 | 1354 | 3288 | 610 | 2461 |
| 2 | city | 1 | 1354 | 3288 | 470 | 2077 |
| 2 | city | 1.5 | 1354 | 3288 | 12 | 69 |
| 2 | city | 2 | 1354 | 3288 | 1 | 5 |
| 2 | pool | 0.5 | 1354 | 3288 | 528 | 2274 |
| 2 | pool | 1 | 1354 | 3288 | 412 | 1885 |
| 2 | pool | 1.5 | 1354 | 3288 | 4 | 18 |
| 2 | pool | 2 | 1354 | 3288 | 0 | 0 |

### ID 86

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 930 | 4699 | 760 | 4027 |
| 3 | city | 1 | 930 | 4699 | 593 | 3260 |
| 3 | city | 1.5 | 930 | 4699 | 454 | 2616 |
| 3 | city | 2 | 930 | 4699 | 355 | 2080 |
| 3 | pool | 0.5 | 930 | 4699 | 298 | 1734 |
| 3 | pool | 1 | 930 | 4699 | 159 | 939 |
| 3 | pool | 1.5 | 930 | 4699 | 62 | 379 |
| 3 | pool | 2 | 930 | 4699 | 30 | 166 |
| 2 | city | 0.5 | 930 | 4699 | 760 | 4027 |
| 2 | city | 1 | 930 | 4699 | 593 | 3260 |
| 2 | city | 1.5 | 930 | 4699 | 454 | 2616 |
| 2 | city | 2 | 930 | 4699 | 355 | 2080 |
| 2 | pool | 0.5 | 930 | 4699 | 298 | 1734 |
| 2 | pool | 1 | 930 | 4699 | 159 | 939 |
| 2 | pool | 1.5 | 930 | 4699 | 62 | 379 |
| 2 | pool | 2 | 930 | 4699 | 30 | 166 |

### ID 44

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 1079 | 5018 | 748 | 3870 |
| 3 | city | 1 | 1079 | 5018 | 550 | 3036 |
| 3 | city | 1.5 | 1079 | 5018 | 318 | 1804 |
| 3 | city | 2 | 1079 | 5018 | 155 | 948 |
| 3 | pool | 0.5 | 1079 | 5018 | 323 | 1837 |
| 3 | pool | 1 | 1079 | 5018 | 141 | 869 |
| 3 | pool | 1.5 | 1079 | 5018 | 61 | 399 |
| 3 | pool | 2 | 1079 | 5018 | 23 | 150 |
| 2 | city | 0.5 | 1079 | 5018 | 748 | 3870 |
| 2 | city | 1 | 1079 | 5018 | 550 | 3036 |
| 2 | city | 1.5 | 1079 | 5018 | 318 | 1804 |
| 2 | city | 2 | 1079 | 5018 | 155 | 948 |
| 2 | pool | 0.5 | 1079 | 5018 | 323 | 1837 |
| 2 | pool | 1 | 1079 | 5018 | 141 | 869 |
| 2 | pool | 1.5 | 1079 | 5018 | 61 | 399 |
| 2 | pool | 2 | 1079 | 5018 | 23 | 150 |

### ID 82

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 112 | 765 | 94 | 653 |
| 3 | city | 1 | 112 | 765 | 70 | 493 |
| 3 | city | 1.5 | 112 | 765 | 53 | 385 |
| 3 | city | 2 | 112 | 765 | 17 | 125 |
| 3 | pool | 0.5 | 112 | 765 | 48 | 347 |
| 3 | pool | 1 | 112 | 765 | 14 | 102 |
| 3 | pool | 1.5 | 112 | 765 | 6 | 34 |
| 3 | pool | 2 | 112 | 765 | 2 | 17 |
| 2 | city | 0.5 | 112 | 765 | 94 | 653 |
| 2 | city | 1 | 112 | 765 | 70 | 493 |
| 2 | city | 1.5 | 112 | 765 | 53 | 385 |
| 2 | city | 2 | 112 | 765 | 17 | 125 |
| 2 | pool | 0.5 | 112 | 765 | 48 | 347 |
| 2 | pool | 1 | 112 | 765 | 14 | 102 |
| 2 | pool | 1.5 | 112 | 765 | 6 | 34 |
| 2 | pool | 2 | 112 | 765 | 2 | 17 |

### ID 98

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 4714 | 9037 | 1525 | 6310 |
| 3 | city | 1 | 4714 | 9037 | 875 | 4446 |
| 3 | city | 1.5 | 4714 | 9037 | 440 | 2545 |
| 3 | city | 2 | 4714 | 9037 | 157 | 1043 |
| 3 | pool | 0.5 | 4714 | 9037 | 1467 | 6175 |
| 3 | pool | 1 | 4714 | 9037 | 751 | 3964 |
| 3 | pool | 1.5 | 4714 | 9037 | 312 | 1941 |
| 3 | pool | 2 | 4714 | 9037 | 86 | 569 |
| 2 | city | 0.5 | 2193 | 6938 | 649 | 3226 |
| 2 | city | 1 | 2193 | 6938 | 395 | 2110 |
| 2 | city | 1.5 | 2193 | 6938 | 199 | 1126 |
| 2 | city | 2 | 2193 | 6938 | 74 | 484 |
| 2 | pool | 0.5 | 2193 | 6938 | 670 | 3298 |
| 2 | pool | 1 | 2193 | 6938 | 360 | 1936 |
| 2 | pool | 1.5 | 2193 | 6938 | 144 | 859 |
| 2 | pool | 2 | 2193 | 6938 | 35 | 220 |

### ID 97

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 6518 | 9150 | 2538 | 7856 |
| 3 | city | 1 | 6518 | 9150 | 1527 | 6328 |
| 3 | city | 1.5 | 6518 | 9150 | 764 | 3900 |
| 3 | city | 2 | 6518 | 9150 | 352 | 2165 |
| 3 | pool | 0.5 | 6518 | 9150 | 1865 | 6917 |
| 3 | pool | 1 | 6518 | 9150 | 1021 | 4912 |
| 3 | pool | 1.5 | 6518 | 9150 | 485 | 2801 |
| 3 | pool | 2 | 6518 | 9150 | 213 | 1333 |
| 2 | city | 0.5 | 6518 | 9150 | 2538 | 7856 |
| 2 | city | 1 | 6518 | 9150 | 1527 | 6328 |
| 2 | city | 1.5 | 6518 | 9150 | 764 | 3900 |
| 2 | city | 2 | 6518 | 9150 | 352 | 2165 |
| 2 | pool | 0.5 | 6518 | 9150 | 1865 | 6917 |
| 2 | pool | 1 | 6518 | 9150 | 1021 | 4912 |
| 2 | pool | 1.5 | 6518 | 9150 | 485 | 2801 |
| 2 | pool | 2 | 6518 | 9150 | 213 | 1333 |

### ID 90

| σ multiple | Reference | z₀ | A thresh | A all | B thresh | B all |
|:---|---:|---:|---:|---:|---:|---:|
| 3 | city | 0.5 | 2244 | 7580 | 2244 | 7580 |
| 3 | city | 1 | 1192 | 5506 | 1192 | 5506 |
| 3 | city | 1.5 | 494 | 2863 | 494 | 2863 |
| 3 | city | 2 | 149 | 940 | 149 | 940 |
| 3 | pool | 0.5 | 2244 | 7580 | 2244 | 7580 |
| 3 | pool | 1 | 1192 | 5506 | 1192 | 5506 |
| 3 | pool | 1.5 | 494 | 2863 | 494 | 2863 |
| 3 | pool | 2 | 149 | 940 | 149 | 940 |
| 2 | city | 0.5 | 2244 | 7580 | 2244 | 7580 |
| 2 | city | 1 | 1192 | 5506 | 1192 | 5506 |
| 2 | city | 1.5 | 494 | 2863 | 494 | 2863 |
| 2 | city | 2 | 149 | 940 | 149 | 940 |
| 2 | pool | 0.5 | 2244 | 7580 | 2244 | 7580 |
| 2 | pool | 1 | 1192 | 5506 | 1192 | 5506 |
| 2 | pool | 1.5 | 494 | 2863 | 494 | 2863 |
| 2 | pool | 2 | 149 | 940 | 149 | 940 |

## Reproduction notes
Frozen export d1-20261114-123138 · age date 2026-11-14 · engine and pilot bundles 2b863dbeb80133574004ee73749a20c60ea764fd. All 9,150 gemini-embedding-001 profile vectors have 768 dimensions. All reconstructed text SHA-256 hashes matched. No new embeddings or API calls.
M0 uses the original engine. M1–M4_v03 use the corrected predicates, excluding child, toddler and unemployed placeholder jobs from employment and normalizing -in-low to -in-law. M2 and historical M4 add the tie increment to recipient direct relevance subject to the supplier ceiling. Sequential X uses only min(supplier score, wX × tie) on each outgoing edge, without stacking. X all includes zero-weight eligible links, deduplicates recipients and never recurses.
Neutral D for 21 and 90 renormalizes G, S and X proportionally. ID 90 bypasses spatial exclusion and retains the original weighted G in scoring. S_cal = clip((z − z₀)/(3.5 − z₀), 0, 1), using population SD. SEQ-A thresholds weighted D + G + S at 0.15. SEQ-B also requires positive S_cal when S is weighted. No z equals a tested cutoff exactly.
From the repository root with dependencies available, run `node scripts/seq_audit.cjs` followed by `node scripts/seq_report.cjs`. The pinned commit must be present locally.
