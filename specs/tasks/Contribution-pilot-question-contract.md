# Offline question and attribution contract for the Contribution pilot

PR133 merged at `85ae913860d449a0a1e5be4f7b2bafa0dca46552`. The [corrected-schema run](Contribution-assisted-free-pilot-corrected-results.md) eliminated repeated binding hashes but failed the worksheet checks in five cases. This revision prepares a separately pinned contract for the same six synthetic cases. It preserves the recorded first responses from both completed runs.

## Contract changes

| Finding | Prompt and provider schema | Local enforcement |
|---|---|---|
| The model invented question keys. | The top-level question key is an enum of time_hours, experience_normal, experience_person, experience_min, result, and scope. Item clarifications belong on the relevant effect. The prompt tells the model to leave the top-level list empty when no unresolved input or scope needs a question. | Reject unknown keys, including generated effect IDs. Keep required operands and readiness under deterministic local control. |
| Two candidates were returned without a question. | The effect schema has two alternatives. One candidate permits a null or string question. Exactly two candidates require a nonempty string. The prompt requests evidence that would distinguish the items and asks for one best-supported item when the evidence resolves the choice. | Reject missing, null, empty or whitespace-only two-candidate clarifications. A valid two-candidate effect remains pending for human review. |
| A different actor's effect entered the response. | Remove third-party evidence from the provider-visible case. The response omits the actor field and cites only observation IDs attributable to the assessed actor. The prompt limits effects to that actor. | Reject a supplied actor field and any noneligible citation, even when a mixed citation list also contains a valid one. Attach the actor from the sealed local source before handing the worksheet to the existing validation gate. A reviewer still checks whether the cited observations support the claim. |
| Request binding must stay exact. | The provider hash field stays a plain string. It binds the new prompt and schema and the full local source digest. | Reject prior-revision hashes and keep original response bytes outside the internal worksheet conversion. Third-party evidence remains in the local source and its digest, so a source change invalidates the binding. |

The provider JSON Schema uses a type union through anyOf and list cardinality constraints. The local parser still enforces nonblank text because provider-side length constraints may be ignored. Standard JSON Schema check results do not establish acceptance by Gemini's constrained decoder. [Schema features and limits](https://aistudio.google.com/docs/structured-output#json-schema-support) and [Gemini API schema reference](https://aistudio.google.com/api-reference/generate-content#Resource:Schema).

## Offline results on the six cases

| Case | Local mocked outcome | Check exercised |
|---|---|---|
| P01, market safety | Draft | One general bodily-harm item, with no invented question keys. |
| P02, child safety | Draft | One child-safety item linked to both the governing decision and its verified implementation. |
| P03, receipt with missing time | Needs evidence | time_hours is an allowed question; non-engagement and the deterministic missing-time flag are retained. |
| P04, ambiguous arrival arrangement | Needs evidence | Both access items retained with an inline question asking whether the arrangement was a standard route or an individual accommodation. |
| P05, ballot sheet | Draft | Distinct information and privacy effects remain separate, with one supported item each. |
| P06, transfer assistance | Draft | The individual accommodation is retained; the volunteer board's observation is absent from the request and its citation is invalid in the response. |

All six mock responses passed both an independent JSON Schema check and the local worksheet gate. None obtained approval. The local tests rejected **36/36** unsupported question-key attempts across the six cases; **4/4** missing or insufficient two-item clarifications; **5/5** foreign attribution, mixed or non-observation citation attempts; and **6/6** old bindings. The independent schema check also rejected five malformed examples covering an unknown key, a null or empty two-item clarification, a generated actor, and a third-party citation. These are scripted tests of contract behavior. They cannot establish live model compliance, question usefulness, or whether a genuine first response will pick the right item.

The [offline report](Contribution-assisted-free-pilot/question-contract-offline.json) and [revised manifest](Contribution-assisted-free-pilot/question-contract-manifest.json) preserve the results and exact request hashes. Run `python -B scripts/prepare_contribution_question_contract.py` to verify the six request bodies, or add `--body P06` to inspect the actor-scoped body. The preparer contains no provider transport. The existing dispatcher is tied to the prior schema revision and does not authorize this manifest.

## Status

- 2026-12-13. Prepared and tested the revised contract offline on all six cases. Provider requests, provider tokens and spend were zero. No response was approved or scored.
