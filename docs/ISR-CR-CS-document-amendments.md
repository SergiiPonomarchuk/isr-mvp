> **Resolution, 2026-11-30:** Author approved the offline mapping/overlap/history recommendations, then explicitly replaced max(current,historical) CS: use current-issue CS and current CR once per public; historical CR only per action. [Current contract](../specs/05-contribution.md). The supplied proposal is preserved below as source history, not an instruction to apply stale line-number edits or restore fixed-five retrieval.

# ISR Values–Action subsystem: CR/CS amendment proposal

All line numbers refer to the **original uploaded documents**, not to the documents after editing. Each numbered record follows the requested format. `add after` means insert after the specified original line; `remove` deletes the entire indicated range. Apply edits within each document from bottom to top to keep the original line numbers valid. The supplied originals are unchanged.

## Decisions and implementation notes

- Agreed: current and historical CR are independent; historical CR is the original public's preference, not an AI inference of the action's outcome. Both correct the temporary current VoV. Clip after each CR stage to [-100,100]. Do not assess agency. Preserve Action scores, Force, Marks, cosine and existing ISR aggregation.
- Proposed implementation details requiring review: arithmetic mean of already activation-adjusted coefficients within each source; CS first, current CR second, historical CR third; CS retains the current public's shift preferences with the maximum of current and historical activation per context, and a non-negative floor to preserve the original VoV semantics. If only historical CS is intended, use historical activation alone instead of the maximum. This CS combination was not explicitly agreed.
- Proposed mapping: a versioned ordered table for domain-level CR. Several pairs have no defensible distinct-domain mapping in the current ten-domain taxonomy; retain all 36 in the data but leave these unmapped pairs computationally inactive until the mapping is approved or item-level alignment is designed. The proposed mapped pairs are provisional, not validated.
- Proposed history convention: immutable snapshots effective when the action occurred (task completion for multi-stage tasks; initial issue snapshot for the first action). No retroactive reconstruction from today's values. gISR is context-free on the present side.
- The 100 existing examples do not contain CR/CS activation values; a compatibility note avoids claiming uncalibrated numbers are validated. Legacy `CR=50` entries may mean missing evidence: re-vectorize from the original narratives or preserve explicitly verified 50 values; mark unverifiable ones null. Legacy Action CR scores have a different meaning and must not be reused as historical public preferences. Historical activation may only be recovered from preserved issue context with provenance; do not infer a public's past preference from an action. Missing historical context is skipped and logged.
- No live code/database audit was performed. This is a documentation amendment, not a deployed or empirically validated algorithm. In particular, a one-dimensional cosine cannot express increased magnitude, and sentiment may alter final Contribution. The examples use mixed signed effects to demonstrate the CR mechanism.

## Exact amendments

### 1. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 21–23, replace

| **Conflict Resolution Weights (CR)** | Declared preferences for resolving each of the 36 value conflicts (0–100 or null) | Historical CR: the original ad-hoc public's declared CR preferences, with issue-specific activation strengths [0–1], preserved in a historical context snapshot. Not a second evaluation of the action's impact. |
| **Contextual Shifts (CS)** | Assessment correction map: how domains become more/less important in pure work/family/private/crisis contexts | Historical context activation strengths [0–1], inherited from the issue context snapshot. |
| **Calculation time** | The public's VoV is aggregated when formed and updated as its composition or declared values change. CR and CS activation are derived by the Issue Analyzer at issue initialization and re-analysis. | Historical context is recorded when the action occurs. The action's domains, items and Force are calculated after issue closure. Result and marks may subsequently change under the existing correction rules. |

### 2. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 31–109, replace

### 1.2 Conflict Resolution and Contextual Shifts

CR and CS contextualize the evaluation criteria, not the observed effects of an action. ISR assesses actions, not persons, motives or agency. The stored Action Vector remains unchanged when read by another public.

#### 1.2.1 Present and historical Conflict Resolution

Two independent CR sources may modify the current ad-hoc public's Vector of Values (VoV):

- **Present CR**: the current public's declared CR preferences, activated by the current issue context.
- **Historical Action CR**: the original public's declared CR preferences, activated by the issue context in which the action occurred, stored in or referenced by the action's historical context snapshot.

Historical CR is not inferred from the action's positive or negative domain scores. It describes which priorities applied in the original public and issue. The direction of the action's effects is independently recorded in its signed domain and item scores.

The Issue Analyzer assigns each conflict an activation strength `s` in [0,1], independently of any public's declared preference `p` in [0,100]. A conflict's activation describes the extent of actual tension in the issue context; it does not select a preferred side. `s=0` means no identified active conflict; `s=null` means insufficient information to assess activation. `p=null` means no grounded preference; `p=50` means a grounded balanced preference. Null and inactive pairs do not produce a correction.

For each active conflict j with an approved ordered mapping to two distinct domains (Taxonomy, Section IV), calculate:

$$k_{j,L}=1+s_j\frac{50-p_j}{50},\qquad k_{j,R}=1+s_j\frac{p_j-50}{50}.$$

Here L is the value at the CR=0 end of the pair, R the value at the CR=100 end. At full activation the coefficients are `(100-p)/50` and `p/50`; at zero activation both equal 1. Coefficients always belong to [0,2].

**Overlapping conflicts.** For each source (present or historical) separately, collect the coefficients of every eligible active conflict affecting domain i. A conflict is eligible if its preference and activation are known, activation is positive, both mapped domain scores in the current base VoV are non-null, and the taxonomy defines an approved distinct-domain mapping. Compute the arithmetic mean of the coefficients for each domain and apply it only once. If no eligible coefficient exists, use 1. Activation is already included in each coefficient. Do not multiply coefficients of overlapping conflicts within the same source; do not introduce coefficients for unrelated pairs. An explicit balanced preference contributes a coefficient of 1. A null preference is excluded from the mean.

$$K_i^{(source)}=\begin{cases}\frac{1}{|J_i|}\sum_{j\in J_i}k_{ji},&|J_i|>0\\1,&|J_i|=0.\end{cases}$$

Define `clip(x)=min(100,max(-100,x))`. On a temporary copy of the current public's VoV, first apply CS as in 1.2.2, then present CR and then historical CR, clipping after each stage:

$$v_i^{P}=\operatorname{clip}(v_i^{CS}K_i^{P}),\qquad v_i^{*}=\operatorname{clip}(v_i^{P}K_i^{H}).$$

All original VoV domain scores are non-negative; the CS floor in 1.2.2 and non-negative CR coefficients preserve that property even though the CR clipping interval is [-100,100]. Null domains remain null. These are temporary evaluation scores, not changes to the stored VoV. Present and historical CR are independently activated, can refer to the same or different conflict pairs, and neither requires the other to be present. The order of the stages is fixed because clipping is not commutative.

**Example** (two-domain illustration, no CS): current VoV = [65,75]; Action = [-10,25]. CR.1 orders Freedom first and Collective Harmony second.

| Active correction | Temporary VoV | Cosine alignment |
|---|---|---:|
| None | [65,75] | 0.4584 |
| Present CR=80, s=1 | [26,100] | 0.8051 |
| Historical CR=85, s=1 only | [19.5,100] | 0.8402 |
| Present CR=80 and historical CR=85, both s=1 | [7.8,100] | 0.8968 |
| Historical CR=15, s=1 only | [100,22.5] | -0.1585 |
| Present CR=80 and historical CR=15, both s=1 | [44.2,30] | 0.2141 |

The same action restricting Freedom and advancing Harmony is assessed more negatively, all else equal in this example, when the historical public prioritized Freedom. The historical context does not rewrite the action, nor does it excuse harm automatically. The original public's marks remain a separate direct expression of its assessment of the action (Section 1.5).

#### 1.2.2 Contextual Shifts

The public's CS values are signed additive adjustments (-50 to +50) for the four contexts: work, family, private and crisis. The Issue Analyzer derives their activation strengths `t` in [0,1] or null. Historical context activation is preserved in the action's historical context snapshot. No separate per-action CS inference is required.

Use the current public's CS map. For each context c, use the maximum of its current and historical activation strengths, treating null as unavailable and zero as inactive. This applies a context at most once while allowing either issue to activate it. If both are unavailable, its computational effect is zero. Distinct contexts may contribute simultaneously; the activations need not sum to 1.

$$v_i^{CS}=\min(100,\max(0,v_i+\sum_c\max(t_c^P,t_c^H)CS_{c,i})).$$

Skip null domain scores and unavailable shifts. The floor of 0 preserves the non-negative interpretation of VoV scores. Example: a work shift of +10 with activation 0.3 adds 3 to the domain. Apply CS before the two CR stages. No Action Vector component is changed by CS or CR.

For context-free gISR, there is no current issue activation: present CR and CS activation strengths are zero. Historical context is still applied to each historical action using the general VoV as the current normative reference.

### 3. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 131, add after

- A null CR preference or activation is not an explicit neutral preference or an inactive conflict. Skip it without substituting 50. A null VoV domain remains null throughout all correction stages. A numerical zero is not treated as null; CR multiplication alone cannot turn zero into a nonzero value. CR corrections use the base VoV for pair eligibility; the final mutual non-null mask is determined from the unchanged Action Vector and the base VoV.

### 4. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 293–308, replace

  "action_context": {
    "historical_context_snapshot_id": "snapshot-uuid-string or null"
  },

  "confidence_metadata": {
    "domains_confidence": [c_1, ..., c_10],
    "domains_grounding": [g_1, ..., g_10],
    "domains_reasoning": [r_1, ..., r_10]
  },

### 5. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 319–375, replace

### 3.1 Overview

Vectorization follows four stages:

1. **Historical context retrieval** — load the original issue's CR preferences and CR/CS activations from the context snapshot linked to the action.
2. **Domain evaluation** — identify engaged value domains and assess observed action effects.
3. **Item evaluation (conditional)** — evaluate grounded item-level detail as required.
4. **Magnitude & Sentiment** — compute Force and marks under the existing rules.

### 3.2 Step 0 – Historical context retrieval

Load the immutable `historical_context_snapshot_id` recorded for the action (Section 5.1). The snapshot contains original public CR preferences and issue CR/CS activation strengths. This context may assist the interpretation of the action text but must not be used to pre-weight its signed domain or item impacts: weighting is performed only at Contribution calculation time. Do not independently infer new directional CR weights from the action or copy the current public's preferences into the historical snapshot.

### 3.3 Step 1 – Domain evaluation

Inputs: action text, relevant issue context, and the ISR Values Taxonomy domain definitions.

For each of 10 domains:

- Null: not addressed or insufficient grounded signal.
- Non-null: assign a score in [-100,100] reflecting observed effects on that value (negative = anti-value).
- Assign `domains_confidence` [0,100], `domains_grounding` [0,40] and a reasoning snippet.

Outputs: `action_content.domains` and the associated confidence, grounding and reasoning. Historical CR/CS are attached by deterministic lookup, not generated by this prompt.

### 6. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 405–412, replace

To compare a historical action with a current ad-hoc public's Vector of Values:

1. Start from the unchanged `action_content.domains` and a temporary copy of the current public's base `VoV.core_values.domains`.
2. Retrieve current issue CR/CS activations and the action's historical context snapshot.
3. Apply CS, present CR and historical CR to the temporary VoV in the exact order and with the clipping and overlap rules of Section 1.2.
4. Restrict both vectors to dimensions where the original action and base VoV are non-null. Normalize and compute cosine similarity. If either masked vector has zero norm or no shared dimensions exist, alignment is 0.

$$A=\cos(\vec{Action},\vec{VoV}^{*})\in[-1,1].$$

### 7. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 442–443, replace

- Stored and temporary Vectors of Values remain non-negative. The observed signed Action Vector is never changed by a reading. The temporary VoV may differ because of both present and historical issue context (Section 1.2).
- Alignment is negative when the weighted negative impacts outweigh the weighted positive impacts in the dot product with the temporary VoV. Different readings may change the sign of mixed-impact actions. Contextual corrections cannot reverse the signs of observed impacts. A zero weight or a zero vector can make an impact unrepresented in alignment; the original action and marks remain visible.

### 8. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 461, replace

   - **User part** stores the vectorized representation of the action for the actor: domains, items, a reference to its immutable historical context snapshot, Force, marks scalar and derived metrics used for Contribution computations.

### 9. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 467, add after

5. **Historical context snapshots.** Store the issue's original public CR preferences, CR/CS activation strengths and versions in `issues/{issueId}/value_context_snapshots/{snapshotId}`. Each immutable snapshot contains `snapshot_id`, `issue_id`, `parameters_version`, `public_vov_version`, `taxonomy_version`, `effective_from`, `conflict_resolution` (36 values, [0,100] or null), `cr_activation` (36 values, [0,1] or null), and `cs_activation` (work/family/private/crisis, each [0,1] or null). Reuse a snapshot for all actions recorded under the same issue parameters and public VoV version. Create a new snapshot when either changes. A message or other point action references the snapshot effective when it occurred; a task references the snapshot effective at its completion (provisional convention for tasks spanning context changes). The first action starting an issue is linked to its initial snapshot once the public is formed. Never reconstruct an earlier snapshot from the public's values at closure. If an authentic historical snapshot is unavailable for a legacy action, record null and skip historical corrections; never fabricate historical preferences. Corrections to the action's vector or Result must not silently replace its historical context reference.

### 10. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 482, add after

  "historical_context_snapshot_id": null, // linked snapshot; populated when available

### 11. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 521–527, replace

  "historical_context_snapshot_id": "snapshot-uuid-string or null",

### 12. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 594–596, replace

1. **Context Synthesis** – build a shared `IssueContext` summary and retrieve the action-linked immutable historical context snapshots.
2. **Scope & Batch Strategy Analysis** – choose vectorization strategy based on action volume and type.
3. **Batch Vectorization** – evaluate action domains, items and magnitude; attach historical context references deterministically.

### 13. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 600–607, replace

**Goal**: Create an internal `IssueContext` summary so that observed domain scores and Result are evaluated coherently. Historical CR/CS are retrieved from the immutable snapshots, not reconstructed by the summarizer.

**Input data** (from DB and services):

- Issue metadata, key events, available outcome records and representative actions.
- Original context and parameter versions, and historical context snapshot references for the actions. Where a batch spans versions, use the context applicable to each action.

### 14. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 617–619, replace

  "main_value_domains": [2, 3, 7],      // indices of most engaged domains
  "historical_context_snapshot_ids": ["snapshot-uuid-string"], // attached by system, not inferred

### 15. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 630–635, replace

You are an expert sociological analyst working for the ISR (Index of Social Responsibility) system.
Summarize the issue, its main value domains, relevant events and resolution. Do not infer or revise historical CR preferences or CR/CS activation strengths; the system retrieves them from versioned issue records. Follow the JSON schema strictly; snapshot references are attached by the system.

### 16. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 670–678, replace

- If total actions ≤ 200: full pipeline (domains, items, magnitude) for all actions.
- If 200 < total ≤ 1000: full pipeline for tasks and vote messages; domains and magnitude for task messages; lightweight domains-only assessment for chat messages except high-reaction or long messages.
- If total > 1000: same strategy, with the existing relevance or length threshold for chat messages.
- Historical context snapshot retrieval is mandatory for every vectorized action regardless of batch size or item-evaluation strategy. A missing historical snapshot is explicitly marked null.

### 17. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 691–701, replace

You are given:
- IssueContext: overall problem, relevant events, main value domains and resolution; action-specific historical context when available.
- ISR Values Taxonomy: 10 value domains and 145 items, with definitions.

For each ACTION, you must:
1. Identify engaged value domains and score observed effects in [-100,100], independently of normative CR/CS corrections.
2. Optionally score item-level effects when required by the batch strategy.
3. Estimate Time, Complexity, Result, and compute Force = Type × Time × Complexity × Result.
Do not assign CR preferences or CS activation strengths. The system retrieves the historical context snapshot and applies CR/CS only during Contribution calculation.

### 18. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 743, remove

(Delete the indicated lines.)

### 19. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 752–758, remove

(Delete the indicated lines.)

### 20. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 762, remove

(Delete the indicated lines.)

### 21. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 787, replace

2. Attach the action's historical context snapshot reference from the raw action record. Validate it against the issue and applicable version. Do not allow re-vectorization to overwrite it.
3. Write the validated rows to `user_action_vectors` under the existing overwrite rules; preserve the historical context reference.

### 22. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 796, replace

  - `domains` should normally be **all null**. Historical context is still linked if available; it does not make an ungrounded domain non-null.

### 23. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 860, add after

   - Current issue `cr_activation` and `cs_activation` from the current Analyzer parameter version, and the public VoV version used for this computation.

### 24. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 875–894, replace

1. From `user_action_vectors`, retrieve `domains[a]`, `historical_context_snapshot_id`, `force[a]` and `sentiment_scalar[a]`. Load original CR preferences and historical CR/CS activations from the linked snapshot; if missing, skip historical corrections and log the missing context.
2. Construct the temporary VoV for this action as specified in Section 1.2, applying CS, present CR and historical CR in that order. Use the current issue activation and the current public's base VoV; do not require the historical and present conflict pairs to coincide. Do not modify the Action Vector.
3. Compute cosine alignment using the mutual non-null mask and the zero-norm rule in Section 4.1:

   $$A_a=\cos(\vec{Action}_a,\vec{VoV}^{*}_{new,a})\in[-1,1].$$

### 25. ISR-Values-Taxonomy-v1.md, lines 74, replace

  "conflict_resolution": [CR_01, ... CR_36], // 36 Int8 (0–100) or null

### 26. ISR-Values-Taxonomy-v1.md, lines 574, replace

Measures declared community priority when two values genuinely conflict. CR=0 favors the first named value, CR=100 favors the second, and CR=50 denotes a grounded balanced preference. Null denotes insufficient evidence of a preference and is not equivalent to 50. CR preferences are separate from issue-specific activation strengths [0,1], derived by the Issue Analyzer. The same taxonomy is used for present and historical CR; see the Action Vectorization & Contribution Calculation Protocol, Section 1.2.

### 27. ISR-Values-Taxonomy-v1.md, lines 754, add after

### IV.A Ordered domain mappings for CR computation (proposed initial mapping)

For domain-level alignment, CR needs an ordered pair of distinct domain indices: first side (CR=0), second side (CR=100). The following initial mappings use the existing domain participation list as a guide. They are domain-level proxies, not new definitions of the conflicts. Where either side has no sufficiently distinct domain representation, retain the CR preference and activation for description and deliberation but do not apply a numeric correction until a suitable item-level or revised domain mapping is approved. The mapping is fixed and versioned at protocol level, never invented by the Analyzer for an individual issue.

| CR | First domain | Second domain | Status |
|---|---:|---:|---|
| 1 | 1 | 8 | Mapped |
| 2 | 6 | 2 | Mapped |
| 3 | 4 | 5 | Mapped |
| 4 | — | — | Unmapped: both distribution principles are in D4 |
| 5 | — | — | Unmapped: both forms of care are in D2 |
| 6 | — | — | Unmapped: both stability and adaptation are in D3 |
| 7 | — | — | Unmapped: innovation has no distinct matching domain |
| 8 | 1 | 8 | Mapped |
| 9 | — | — | Unmapped: systemic causation is not a distinct value domain |
| 10 | — | — | Unmapped: sacrifice/preservation do not map cleanly |
| 11 | — | — | Unmapped: competition has no distinct matching domain |
| 12 | 2 | 4 | Mapped |
| 13 | 1 | 3 | Mapped |
| 14 | 3 | 1 | Mapped (certainty/autonomy proxy) |
| 15 | — | — | Unmapped: pragmatism has no distinct matching domain |
| 16 | — | — | Unmapped: present/future security overlaps D3 and D7 |
| 17 | — | — | Unmapped: cultural relativism is not equivalent to spirituality |
| 18 | 1 | 8 | Mapped |
| 19 | — | — | Unmapped: efficiency has no general domain |
| 20 | 1 | 3 | Mapped |
| 21 | 6 | 2 | Mapped |
| 22 | — | — | Unmapped: economic prosperity has no distinct domain |
| 23 | — | — | Unmapped: modernization has no distinct general domain |
| 24 | 7 | 1 | Mapped |
| 25 | 4 | 2 | Mapped |
| 26 | — | — | Unmapped: emotional self-protection is not equivalent to D3 |
| 27 | — | — | Unmapped: convenience has no distinct general domain |
| 28 | — | — | Unmapped: both human labor and automation are addressed within D10 |
| 29 | — | — | Unmapped: both innovation and tech governance are addressed within D10 |
| 30 | 10 | 3 | Mapped |
| 31 | 10 | 7 | Mapped |
| 32 | 9 | 8 | Mapped |
| 33 | 10 | 2 | Mapped |
| 34 | — | — | Unmapped: both forms of experience are addressed within D10 |
| 35 | 10 | 8 | Mapped |
| 36 | 4 | 8 | Mapped (distribution proxy) |

All 36 CR preferences remain in the taxonomy and values vectorization. The numeric domain correction applies only to mapped pairs. Evaluate and version this mapping before production deployment.

### 28. ISR-Values-Taxonomy-v1.md, lines 768, add after

The shifts are declared preferences, not activation strengths. The Issue Analyzer independently estimates each context's activation in [0,1] or null; the contribution protocol defines how those strengths apply to the current VoV. The four context activations are independent and do not sum to one.

### 29. ISR_Values_Vectorization_Protocol_v1.md, lines 61–69, replace

For each of the 36 conflicts:

1. Find explicit or sufficiently grounded evidence of how the person prefers to resolve the conflict.
2. Assign a preference in [0,100] or null, with the first side corresponding to 0 and the second to 100, as defined by the taxonomy. Use 50 only for a grounded balanced preference. Intermediate values express degrees of preference.
3. If evidence is absent or insufficient, or if the narrative leaves a relevant side of the conflict ungrounded, assign null. Do not assign 50 as a default. The mapping status in Taxonomy Section IV.A does not determine whether a preference can be extracted from the narrative; retain grounded preferences even for unmapped conflicts.

When aggregating members' CR preferences into a public VoV, use the same member weights as the existing VoV aggregation (equal weights for the general VoV), excluding null entries from the numerator and denominator for each conflict separately. If no positively weighted grounded preference exists, the aggregate is null. Store the contributing weight/coverage alongside the aggregate for audit. CR activation is a separate issue parameter derived by the Issue Analyzer; do not infer it from individual values narratives.

### 30. ISR_Values_Vectorization_Protocol_v1.md, lines 238, replace

- All 36 conflicts present (0–100 or null; 50 only for a grounded balanced preference)

### 31. ISR_Values_Vectorization_Protocol_v1.md, lines 276–289, replace

CONFLICTS: Evaluate all 36 conflict preferences using ISR-Values-Taxonomy-v1.md, Section IV. Assign a grounded preference (0–100) or null. The first named side is 0, the second is 100. Use 50 only for explicitly or sufficiently grounded balanced priorities; never use it as a missing-data default. If evidence for a preference or one relevant side of the conflict is insufficient, assign null. Retain grounded preferences even for pairs that do not yet have an approved numeric domain mapping. Do not estimate issue-specific activation strengths. Cite the evidence in the reasoning record.

### 32. ISR_Values_Vectorization_Protocol_v1.md, lines 338, replace

- [ ] All 36 CR preferences present as grounded values (0–100) or null; no default 50

### 33. ISR_Values_Vectorization_Protocol_v1.md, lines 354, replace

- **Null handling**: Grounding <25 → null domain and items; CR preferences without sufficient evidence for both sides are null; contextual shifts of null domains remain 0 as specified above.

### 34. ISR-Issue-Analyzer-Protocol-v1.md, lines 3–9, replace

This protocol specifies how the AI **Issue Analyzer** processes a newly submitted ISR issue and outputs all starting parameters needed for Relevance, Expertise, ISR-score aggregation and issue-specific activation of Conflict Resolution (CR) and Contextual Shifts (CS).

Companion documents:

- **`ISR-Issue-Analyzer-100-Examples.md`** — calibrated anchor examples for issue type, Relevance, Expertise and aggregation parameters.
- **`ISR-Values-Taxonomy-v1.md`** — normative definitions of all 36 CR pairs and four CS contexts; the Analyzer uses these definitions only to identify issue-specific activation, not to choose preferences.
- **`ISR-Action-Vectorization-Contribution-Calculation-protocol.md`** — governing use of CR/CS activations during Contribution calculation and historical context snapshots.

### 35. ISR-Issue-Analyzer-Protocol-v1.md, lines 58, replace

7. **Values-context activation** — `value_context_activation` (36 CR activation strengths and four CS activation strengths, each [0,1] or null) and grounded explanations.

Relevance and ISR aggregation weight groups must each sum to 1.0. CR/CS activation strengths are independent and do not sum to 1.0; they are not public preferences or vote weights.

### 36. ISR-Issue-Analyzer-Protocol-v1.md, lines 639, add after

## 4C. Values-context activation (executed within Steps 4A and 4B)

Derive activation from the issue title, description, options and clarified context. Use the final proposed issue type and context after the scope and competence check. Do not use the members' values, action history, preferences or voting weights as inputs. The issue can activate conflicting values regardless of which side the public prefers.

For each of the 36 conflict pairs in ISR-Values-Taxonomy-v1.md, determine whether the issue entails a genuine tension between the two value principles. Do not activate a pair merely because both value-related terms appear or because the issue belongs to a particular category. Evaluate the four CS contexts (work, family, private, crisis) independently.

Use the following proposed calibration anchors for both CR and CS: 0 = not active; 0.25 = peripheral; 0.50 = materially present; 0.75 = central; 1.0 = defining or dominant. Intermediate values are allowed. Null = insufficient information to evaluate activation. Give a short explanation for each positive or null activation. An absent tension is not automatically a neutral public preference. Multiple strengths can be positive; their sum is unconstrained.

The `value_context_activation` object uses a fixed 36-entry CR array in taxonomy order and a four-key CS object. Record reasoning as maps keyed by CR ID or CS name. This step is grounded in taxonomy definitions and the issue context; legacy typical-issue examples do not yet contain calibrated activation ranges. Do not treat missing anchor values as zeros or force these new parameters into the old weight ranges. Once activation anchors have been reviewed and added to the example library, use them as calibration priors for this step.

After the public forms, the system (not the Analyzer) combines the public's declared CR preferences with the activation parameters as described in the Action protocol. When parameters or public VoV versions change, preserve the earlier historical snapshots.

### 37. ISR-Issue-Analyzer-Protocol-v1.md, lines 549–551, replace

**Typical range.** For existing table-calibrated parameters the typical range is taken from the k nearest examples of the chosen type (Section 7; start with k = 5). Derived values stay inside that range. The k and library version are published and versioned; k is a placeholder to be calibrated. CR/CS activation is derived under Step 4C; it is not subject to a nonexistent range in legacy examples.

### 38. ISR-Issue-Analyzer-Protocol-v1.md, lines 574–575, replace

7. Derive `value_context_activation` for the final issue type and context (Step 4C). Result: `pass` (publish with the type, derived parameters and notes), `needs_clarification`, or `not_consistent` (no consistent type was found; reformulate the issue).

### 39. ISR-Issue-Analyzer-Protocol-v1.md, lines 577–579, replace

**Limits on the assistant.** It must not set a table-calibrated number outside the table, must not judge the merits of the issue, decide membership or choose the public's value preferences. CR/CS activation is derived within the bounds and rules of Step 4C. It may propose, ask, caution or refuse a type or context that is not consistent with the rules, citing the rule or example. Every run is logged.

### 40. ISR-Issue-Analyzer-Protocol-v1.md, lines 633–636, replace

1. Derive the type and parameters again for the adopted context (Steps 1 to 4A, including Step 4C).
2. Attach change notes: what changed, who proposed it, and the vote.
3. Validate aggregation and relevance weight groups as before; validate all CR/CS activation strengths independently in [0,1] or null, with the required array length and keys.
4. Recompute relevance and update public membership. Rebuild the current VoV and recompute Contribution with the new current activation as needed; preserve previous context snapshots and vote snapshots (`ISR-Relevance-Implementation.md`, Part 10).

### 41. ISR-Issue-Analyzer-Protocol-v1.md, lines 645, replace

The Issue Analyzer produces a single JSON object. All fields must be present; `value_context_activation` follows Step 4C:

### 42. ISR-Issue-Analyzer-Protocol-v1.md, lines 707, add after

  "value_context_activation": {
    "cr_activation": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    "cs_activation": {"work": 0, "family": 0, "private": 0, "crisis": 0},
    "cr_reasoning": {},
    "cs_reasoning": {}
  },

### 43. ISR-Issue-Analyzer-Protocol-v1.md, lines 746, add after

The zero activation values shown in Section 5 illustrate the serialization for an issue with no identified conflict or CS context. They are not defaults for all building-lock issues. An issue with a proposed compulsory work rota could activate CR.1, for example. The actual strengths must follow Step 4C.

### 44. ISR-Issue-Analyzer-Protocol-v1.md, lines 760, add after

- `issues/{issueId}/value_context_snapshots/{snapshotId}`: immutable historical context snapshots defined in the Action protocol, Section 5.1. The system creates these after public VoV aggregation and whenever the effective context or public VoV version changes. The Analyzer provides activation, not the public's preferences.

### 45. ISR-Issue-Analyzer-Protocol-v1.md, lines 794, replace

2. Use nearest examples as priors for existing calibrated numeric parameters; use Step 4C for CR/CS activation until reviewed activation anchors are available.

### 46. ISR-Issue-Analyzer-Protocol-v1.md, lines 802–806, replace

4. The nearest examples define the type and typical range of the existing table-calibrated parameters used by Step 4A. The library version is recorded in every run. CR/CS activation follows Step 4C.

The 100-examples file and ISR Values Taxonomy are required companions; the Action protocol defines the downstream use of CR/CS.

### 47. ISR-Issue-Analyzer-Protocol-v1.md, lines 823, add after

11. Derive independent CR and CS activation strengths from the issue context (Step 4C), at initialization and re-analysis. Never infer the public's CR preferences.

### 48. ISR-Relevance-Implementation.md, lines 231, add after

5. **Values-context activation**: Derives CR and CS activation strengths as specified in the Issue Analyzer Protocol, Step 4C. These are not Relevance factors and do not change membership directly.

### 49. ISR-Relevance-Implementation.md, lines 611, add after

  "value_context_activation": {"cr_activation": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], "cs_activation": {"work": 0, "family": 0, "private": 0, "crisis": 0}, "cr_reasoning": {}, "cs_reasoning": {}},
  "current_value_context_snapshot_id": null,

### 50. ISR-Relevance-Implementation.md, lines 796, add after

  - Derives independent CR/CS activation strengths from the final issue context (Analyzer Step 4C)

### 51. ISR-Relevance-Implementation.md, lines 817, add after

    ↓
Aggregate the public VoV; persist its version and initial historical context snapshot.
Calculate members' Contribution using current issue activation and their historical action snapshots.

### 52. ISR-Relevance-Implementation.md, lines 881, add after

After the adopted change, aggregate the current public VoV using the updated members and relevance, create a new immutable value-context snapshot, and recompute current Contribution from historical action vectors using the new current issue activation. Maintain the historical snapshots of earlier actions. The same update applies when membership or declared values change; do not overwrite previously frozen vote weights.

### 53. ISR-Relevance-Implementation.md, lines 885, add after

Each vote snapshot records the current VoV version and issue activation parameter version used in Contribution calculations, in addition to the existing member weights. Changes of public VoV or context affect future computations, not the weights of an open or completed vote. Historical action context references are recorded at the time specified by the Action protocol, Section 5.1, independently of vote snapshots.

### 54. ISR-AI-Weight-Evaluation-Instructions.md, lines 14, add after

3. **Values-context activation** — independent CR and CS activation strengths under Issue Analyzer Protocol Step 4C. They describe the current issue context, not public preferences, and do not enter the Relevance or aggregation weight groups.

### 55. ISR-AI-Weight-Evaluation-Instructions.md, lines 289, replace

When analyzing one issue, output both weight sets and `value_context_activation` as specified in the governing Issue Analyzer Protocol, Sections 4C and 5. The following excerpt illustrates the two weight sets only:

### 56. ISR-AI-Weight-Evaluation-Instructions.md, lines 312–315, replace

The complete output must contain the two weight groups and their reasoning, plus the 36 CR activation strengths and four CS activation strengths and required reasoning. The activations do not sum to one. Do not apply the typical weight range of an unrelated parameter to CR/CS activation.

### 57. ISR-Issue-Analyzer-100-Examples.md, lines 5, add after

**Schema compatibility note:** These examples predate issue-specific CR/CS activation. Their JSON blocks remain calibrated anchors for the original parameters, not for activation strengths. Missing `value_context_activation` does not mean zero activation. Derive activation from the actual issue context according to the Analyzer protocol, Step 4C. Add reviewed CR/CS activation anchors in a later library version; do not silently manufacture 100 calibrated examples.

### 58. User_Guide_Values_Description_v1.md, lines 275, replace

   - “⚠ This issue involves a tension between values A and B. Your public's declared CR preference and the issue's activation strength determine how these values are emphasized. When a historical action is assessed, its original issue context can also affect the temporary evaluation criteria.”

### 59. ISR-Issue-Analyzer-Protocol-v1.md, lines 30, add after

- `options`: current proposed options when available (optional at submission); use them to identify value tensions without scoring the merits of any option.

### 60. ISR-Action-Vectorization-Contribution-Calculation-protocol.md, lines 426, replace

$$c = \cos(\vec{Action}, \vec{VoV}^{*}) \times Force + M \times Force.$$
