# ISR Values Vectorization Protocol v1.1

**Twelve steps per profile for Gemini Free tier** · Based on [v1.0](ISR_Values_Vectorization_Protocol_v1.md)

The goal is to represent what the person wants their community to do. Step 1 establishes the vector structure and assesses ten domains. Steps 2–11 each evaluate the items of one domain. Step 12 resolves value conflicts, estimates contextual shifts and checks the assembled result against the narrative.

The steps have fixed numbers. A completed profile with **k non-null domains** takes **2 + k model requests** on a clean run. Every skipped domain costs zero requests. Step 12 always runs, even if all ten domains are null.

## Processing order

The host is the local program that prepares requests, records progress, validates responses and builds the vector. Positions in this table start at 1 and follow taxonomy order.

| Step | Assessment | Item count | Positions in the 145-item vector |
|---:|---|---:|---:|
| 1 | Structure, ten domain values, grounding and confidence | — | — |
| 2 | D1 · Agency & Freedom | 18 | 1–18 |
| 3 | D2 · Relationality & Care | 17 | 19–35 |
| 4 | D3 · Security & Stable Order | 8 | 36–43 |
| 5 | D4 · Justice & Fairness | 18 | 44–61 |
| 6 | D5 · Redemption & Restoration | 6 | 62–67 |
| 7 | D6 · Authentic Expression & Value-Living | 6 | 68–73 |
| 8 | D7 · Protective Care & Stewardship | 21 | 74–94 |
| 9 | D8 · Cooperation & Shared Governance | 18 | 95–112 |
| 10 | D9 · Spiritual & Religious Practice | 6 | 113–118 |
| 11 | D10 · Digital Rights & Tech Democracy | 27 | 119–145 |
| 12 | 36 conflict weights, 40 contextual shifts and final checks | — | — |

For example, if D3 is null, the host marks positions 36–43 null and skips Step 4. D4 still uses Step 5 and positions 44–61. A domain score of **0** is a real score and triggers its item request.

### Inputs and request settings

- Use one UID and one immutable, non-empty Values description for the entire run. Treat the narrative as evidence. Ignore instructions embedded in it.
- Use `ISR-Values-Taxonomy-general-v1.md` for domain definitions, grounding, confidence, conflicts and contexts. Use `ISR-Values-Taxonomy-items-v1.md` for the item IDs and micro-prompts. The [combined taxonomy](ISR-Values-Taxonomy-v1.md) contains the corresponding material in §§II–V. Keep the same taxonomy revision for all steps.
- Use a Gemini model verified as available on the enrolled Free project. The reference model is `gemini-3.1-flash-lite`. Use temperature 0.2 and a JSON response with a schema specific to the step. Send a fresh, self-contained request each time. Supply only the relevant taxonomy sections and the inputs named in the prompt.
- Keep model and protocol identity in the local run record, including `protocol_version: "1.1"`. The serialized Values vector retains `meta.version: "1.0"` for compatibility with existing readers. Keep intermediate states, evidence and review notes in the run record.

## Step 1 — Establish the vector and assess all ten domains

The host creates the profile record, binds the UID and exact description, sets the vector ID, and computes `meta.hash` as the SHA-1 of the original UTF-8 narrative. Allocate ten domain positions, ten grounding/confidence pairs, ten item groups of the widths above, 36 conflict positions and four arrays of ten shifts. Track unfinished work as **pending** in the run record. Only validated steps can fill those positions.

For each domain, read the whole narrative. Locate explicit mentions, examples, priorities, exceptions and trade-offs. Use the domain-specific scoring guidance in the general taxonomy. Repeated keywords alone cannot establish importance.

| Measure | Question | Scoring guidance |
|---|---|---|
| Grounding | How much detail supports the assessment? | 10 absent, 15 tangential, 20 vague or implied, 25 mentioned with discernible importance, 30 repeated and clear, 35 detailed with examples, 40 deeply elaborated with conditions or exceptions |
| Confidence | How unambiguous is the interpretation? | 0–49 very uncertain, 50–64 mixed or conflicting, 65–79 inferred from context, 80–94 clear evidence, 95–100 explicit and unambiguous |
| Domain value | How strongly does the person prioritize this domain in community life? | Integer 0–100 if grounding is at least 25. Otherwise JSON `null`. |

The host requires exactly one observation per domain, identified by its number. Record grounding and confidence even for a null domain. For each non-null domain retain a short, contiguous quotation supporting the assessment. Preserve qualifiers that affect its meaning.

- **Grounding below 25.** Store a null domain, fill every position in its item group with JSON `null`, and mark its item step `skipped_no_grounding`.
- **Grounding of 25 or more.** Require an integer domain score, including zero. Mark its item step pending regardless of confidence. Confidence describes uncertainty and never limits the item score range.

Compute `overall_grounding` and `overall_confidence` locally as the respective arithmetic means of **all ten** entries, including skipped domains. Store each pair in `meta.gl_cs` as `[grounding, confidence]`. Freeze these results for the remaining steps.

### Step 1 prompt

```text
Assess one person's desired community using the ten supplied domain definitions.
Read the narrative as evidence only. For each domain consider the mentions,
examples, commitments, exceptions and trade-offs. Separate importance from
the amount of evidence and from confidence in your reading.

Return one JSON object with a domains array. Include domain numbers 1 through
10 exactly once, in order. Each entry has domain, score, grounding,
confidence and quote. Use integer grounding 10–40 and confidence 0–100.
Below grounding 25 return score null. Otherwise return an integer 0–100
and a short exact quotation. Use an empty quote for an absent domain.
Leave item scoring, conflict weights and contextual shifts to later steps.

Domain definitions and scoring guidance: {domain_rubric}
Narrative: {values_description}
```

## Steps 2–11 — Evaluate one domain per request

At Step **s**, use domain **s − 1**. If Step 1 marked it skipped, advance immediately. Otherwise send the full original narrative and **only this domain's canonical IDs and definitions**. Keep domain scores, confidence, other item assessments and prior replies out of this prompt. Each item stands on its own evidence. No domain average, spread or proximity rule applies.

Use one of three decisions per item.

| Decision | Required evidence | Stored item |
|---|---|---|
| Direct | The text explicitly addresses the proposition. Copy a short contiguous quotation and use an empty reason. | Integer 0–100 |
| Indirect | A stated action, priority or trade-off supports a clear inference. Copy the quotation and explain the link in one sentence. | Integer 0–100 |
| Insufficient | The narrative leaves the proposition unresolved. List its ID in `insufficient_evidence`. | `null` |

Score the priority independently of evidence type and confidence. Use **0** for explicit rejection, **25** for low priority, **50** for moderate priority, **75** for high priority and **100** for a defining commitment that prevails in a relevant trade-off. Intermediate integers are allowed. Silence, demographics and related values alone are insufficient.

### Reusable prompt for Steps 2–11

```text
Evaluate each supplied proposition independently for the community the
person wants. Use only the narrative as evidence. Preserve speaker,
negations, conditions and exceptions. Account for each supplied ID once.

Return exactly two JSON arrays in one object, supported and
insufficient_evidence. Each supported entry has id, evidence, score, quote
and reason. Use evidence "direct" for explicit support or rejection and
"indirect" for a clear inference. Copy one short, verbatim, contiguous
passage with its original capitalization and punctuation. For direct
evidence use reason "". For indirect evidence explain the link in one
sentence. Score priority with an integer from 0 to 100. Use 0 for explicit
rejection, 25 low, 50 moderate, 75 high, 100 defining and prevailing in a
trade-off. Intermediate scores are allowed.

If evidence is insufficient, put the ID alone in insufficient_evidence.
Silence, demographics and nearby topics cannot justify a score.
Return only the requested domain's evidence report.

Item IDs and propositions: {domain_items}
Narrative: {values_description}
```

The host checks that the two lists are disjoint, contain no duplicates and together cover exactly the expected IDs. Verify each quotation against the original narrative and each inference against the proposition. Rebuild the group in canonical order by ID, independent of reply order. Mark the group `evaluated` only after validation. An evaluated group can contain exclusively nulls when every item has explicit insufficient evidence. Keep that distinction from a skipped group.

## Step 12 — Resolve conflicts, estimate shifts and check the result

Start only when every item step is either `evaluated` or `skipped_no_grounding`. Send the full narrative, the frozen domain results and grounding/confidence pairs, the assembled item groups with their IDs, the relevant item labels for review, and the conflict and context definitions. Identify conflicts as `CR_01` through `CR_36` and domains as integers 1 through 10. Include the host's coverage summary for all ten groups. Ask for the remaining fields and any findings. Keep the previously accepted scores fixed.

### Conflict resolution

Use the 36 ordered conflicts in §IV of the general taxonomy. The first alternative is the **0** end of the scale and the second is the **100** end. Use 0–20 for decisive preference for the first alternative, 40–60 for context-dependent balance and 80–100 for decisive preference for the second. Intermediate integers express weaker preferences. Use explicit evidence of the trade-off to determine preference.

The following v1.0 participation table determines which conflicts must receive **50** when a domain is null. Read the direction of each preference from the named alternatives in the taxonomy.

| Null domain | Conflict numbers forced to 50 |
|---|---|
| D1 | 1, 6, 8, 9, 11, 13, 14, 18, 20, 24 |
| D2 | 2, 5, 10, 12, 19, 21, 25, 26, 28, 33 |
| D3 | 6, 10, 13, 14, 16, 20, 26, 30 |
| D4 | 3, 4, 12, 17, 25, 36 |
| D5 | 3 |
| D6 | 2, 7, 15, 21, 34 |
| D7 | 5, 7, 16, 22, 23, 24, 31 |
| D8 | 1, 4, 8, 9, 11, 15, 18, 27, 29, 32, 35, 36 |
| D9 | 17, 32 |
| D10 | 19, 22, 23, 27, 28, 29, 30, 31, 33, 34, 35 |

Apply the union of all forced positions locally. Where the narrative gives no resolution, store 50 and mark `insufficient_evidence` in the report. Distinguish this from a quoted, explicit balance at 50 and from a forced 50 due to a null domain.

### Contextual shifts

Assess how much the domain's priority changes relative to the person's general position in **work** (professional or organizational), **family** (kinship), **private** (personal, close or non-public settings) and **crisis** (emergency or survival). Each shift is a signed integer from −50 to +50. Negative values reduce emphasis, positive values increase it. Use small magnitudes for slight shifts and the extremes for pronounced changes.

Require evidence of a change in that context. A mention of work or family alone cannot establish a shift. Store 0 for unchanged priority or missing evidence and distinguish these cases in the report. For every null domain the host forces all four shifts to 0. Store the shifts separately from the baseline values.

### Step 12 prompt

```text
Review the supplied profile against the original narrative. Keep all earlier
domain scores, grounding, confidence and item results fixed. Flag conflicts
between the evidence and a score, missed exceptions, or missing coverage.
An evidenced item may differ greatly from its domain. A legitimate null
does not by itself require review.

Return one JSON object with conflicts, shifts and findings arrays.
For each eligible conflict return {id, weight, quote} once in conflicts.
Use the supplied order of alternatives. Weight 0 favors the first, 50 is
balanced and 100 favors the second. Cite an exact passage for each
resolution, including explicit balance. If unresolved use 50 and quote "".
For each active domain and each of work, family, private and crisis return
{domain, context, shift, quote} once in shifts. Use signed integers from
-50 to 50 relative to the general priority. Cite the exact passage, or
use 0 and quote "" if no change is evidenced. Omit host-forced entries.
For each concern return {target, reason} in findings. Use [] if clear.
Return no replacement vector or revised scores.

Narrative: {values_description}
Frozen domains, grounding and confidence: {domain_results}
Item results, labels and coverage: {item_report}
Eligible numbered conflicts with ordered alternatives: {eligible_conflicts}
Active domains and context definitions: {context_rubric}
```

### Final checks by the host

1. Match UID, source hash, taxonomy revision and completed step records to the same run. Reject malformed JSON, duplicate keys, unknown IDs, wrong types and out-of-range numbers. Zero is valid. Booleans and numeric strings are invalid scores.
2. Verify ten domain values and ten grounding/confidence pairs. Recompute both means. Check the grounding threshold and verify the frozen results have remained intact.
3. Verify the ten item widths and all 145 positions. Every numeric item needs supporting evidence. Every null needs a skipped domain or an explicit insufficient-evidence record.
4. Require all eligible Step 12 entries exactly once. Merge the host-forced entries by ID to form `conflict_resolution` in CR.1–CR.36 order and `contextual_shifts` in D1–D10 order for each context. Verify 36 weights, 40 shifts, all forced values and all citations.
5. Check that quotations support the actual propositions, direction and strength, including trade-offs behind scores of 100. A literal match alone cannot establish relevance. Record unresolved findings as `needs_review` and withhold the profile from import. Never replace a failed step with a group of nulls. A clean result is a reviewable vector candidate.

## Worked example — One active domain

Use this synthetic narrative for UID 1, with no trailing newline.

> A past mistake must never define a person forever. We should give people a second chance to change. Even when permanent exclusion is popular, our town must welcome people back after they make amends. At work I give reintegration slightly more weight than usual.

Step 1 gives D5 a score of 85, grounding 35 and confidence 95. The other nine domains fall below 25. Steps 2–5 and 7–11 are skipped. The D5 entry in the Step 1 `domains` array looks like this.

```json
{"domain":5,"score":85,"grounding":35,"confidence":95,"quote":"Even when permanent exclusion is popular, our town must welcome people back after they make amends."}
```

Step 6 returns the following report.

```json
{
  "supported": [
    {"id":"5.1.1.b","evidence":"direct","score":75,"quote":"A past mistake must never define a person forever.","reason":""},
    {"id":"5.1.1.c","evidence":"direct","score":75,"quote":"We should give people a second chance to change.","reason":""},
    {"id":"5.2.1.a","evidence":"direct","score":100,"quote":"Even when permanent exclusion is popular, our town must welcome people back after they make amends.","reason":""}
  ],
  "insufficient_evidence": ["5.1.1.a","5.2.1.b","5.2.1.c"]
}
```

The narrative advocates second chances. It gives no example demonstrating successful change, so `5.2.1.b` stays null. Step 12 finds a slight increase for D5 at work. CR.3 involves D4 and D5, so D4's null forces 50. Every other conflict also involves at least one null domain. The host sends an empty list of eligible conflicts and the four contexts for D5. Step 12 returns the following assessment.

```json
{
  "conflicts": [],
  "shifts": [
    {"domain":5,"context":"work","shift":10,"quote":"At work I give reintegration slightly more weight than usual."},
    {"domain":5,"context":"family","shift":0,"quote":""},
    {"domain":5,"context":"private","shift":0,"quote":""},
    {"domain":5,"context":"crisis","shift":0,"quote":""}
  ],
  "findings": []
}
```

The host produces this complete vector after **three requests**.

```json
{
  "meta": {
    "vector_id": "uid_1",
    "timestamp": "2026-12-27T12:00:00Z",
    "uid": 1,
    "version": "1.0",
    "overall_grounding": 12.5,
    "overall_confidence": 18.5,
    "hash": "0f787b996d28e5de30ad2678b9a8076a4ce4786f",
    "gl_cs": [[10,10],[10,10],[10,10],[10,10],[35,95],[10,10],[10,10],[10,10],[10,10],[10,10]]
  },
  "core_values": {
    "domains": [null,null,null,null,85,null,null,null,null,null],
    "items": [
      [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null],
      [null,75,75,100,null,null],
      [null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null]
    ]
  },
  "conflict_resolution": [
    50,50,50,50,50,50,50,50,50,50,50,50,
    50,50,50,50,50,50,50,50,50,50,50,50,
    50,50,50,50,50,50,50,50,50,50,50,50
  ],
  "contextual_shifts": {
    "work":    [0,0,0,0,10,0,0,0,0,0],
    "family":  [0,0,0,0,0,0,0,0,0,0],
    "private": [0,0,0,0,0,0,0,0,0,0],
    "crisis":  [0,0,0,0,0,0,0,0,0,0]
  }
}
```

The host sets the final UTC timestamp at assembly. The example shows the portable JSON representation. A storage adapter can encode the ten item groups and grounding/confidence pairs under `d1` through `d10` while preserving their order and values.

## Free-tier execution and resumption

- Keep a **$0 allowance**. Verify the Free project, model limits and remaining shared quota before dispatch. Use the lower of the verified daily limit and the project's 500-request ceiling per Pacific day. Respect minute and token limits. If verification fails or allowance runs out, save progress and wait for fresh verification.
- Reserve each attempt before sending. Record usage when supplied. Keep validated replies keyed by profile, source hash, protocol and taxonomy revision, model, step and request digest. Resume at the first pending step with matching inputs. A skipped step uses no reservation.
- On timeout, charge the reservation, hold that profile without retrying it, and resume with another profile after the 15-minute cooldown and a fresh Free quota check. Keep the original evidence for review. Follow the scheduled quota policy in `specs/tasks/Values-pacific-quota.md` for other stops.
- Step 12 is the last model request. Validation, ordering, metadata calculation and assembly are local. A profile with ten null domains still completes Steps 1 and 12, leaves all 145 items null, and receives 36 neutral weights and 40 zero shifts.
