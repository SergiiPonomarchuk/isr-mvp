# Offline local effect IDs and digital privacy revision

PR135 merged at `154b33cf2227512f278107f4012238e854e1726f`. This offline revision addresses the three identifier rejections and the festival ballot disclosure error in the [question-contract pilot](Contribution-pilot-question-contract-results.md). The two earlier request manifests and first-response sets stay reproducible. No new execution is authorized.

## Effect IDs belong to the local worksheet

The Gemini schema no longer includes the effect id field in either candidate branch. The prompt says to omit it. After verifying the exact new request binding and the effect fields and citations, the local worksheet assigns `effect-1`, `effect-2` and later IDs in response order. These IDs are scoped to that worksheet revision. They do not substitute for taxonomy IDs, evidence references or the action identity. The returned worksheet records the ordered IDs alongside the untouched candidate response.

This keeps the existing question-key allowlist, actor binding, reference checks and required inline clarification for two candidates. A duplicate effect still stays pending even though it has a different local ID. A response that supplies its own id or uses an old binding is rejected. The new prompt and schema have new request bindings and exact body hashes. The live dispatcher still selects the prior question-contract manifest. This revision is not wired to a provider path.

## Apply the digital privacy distinction

For P05, identifiable details reserved for staff were released on the public ballot page. The archive and publishing record independently establish a digital confidentiality breach. Use **10.1.1.a** for the negative effect.

- **10.1.1.b** needs evidence about ownership, control or extraction of personal data. An unauthorized publication alone does not establish that separate mechanism.
- **10.1.1.c** needs evidence of surveillance or monitoring, such as recording or tracking behavior. Public exposure alone supplies no such evidence.
- The same page separately supplied comparable costs and hours before voting. That supports **1.1.2.a** for informed choice. Keep both effects because the office could redact the private note while leaving the useful comparison intact.

The provider instruction encodes the general distinction for any case rather than including P05's expected answer. Local schema validation cannot determine whether a canonical item is semantically supported. That remains a human review check.

## Six-case offline results

| Case | Mock result | Local assignment and effect |
|---|---|---|
| P01, general safety | Draft | effect-1, positive 3.1.1.a |
| P02, child safety | Draft | effect-1, positive 7.1.1.a |
| P03, receipt | Needs evidence | No effect ID. Missing active time and cited non-engagement remain visible. |
| P04, ambiguous arrival | Needs evidence | effect-1, negative effect with 1.4.2.a and 1.4.2.b pending clarification |
| P05, ballot sheet | Draft | effect-1, positive 1.1.2.a. effect-2, negative 10.1.1.a. |
| P06, assisted transfer | Draft | effect-1, positive 1.4.2.a. The volunteer board's disclosure remains outside the worksheet. |

All six mocked results passed local checks and independent JSON Schema validation. Five injected model IDs were rejected. The negative controls also reject an old binding, a missing clarification and a third-party citation. A duplicate with two locally assigned IDs stays pending.

A separate offline counterfactual removed the IDs from copies of the six archived replies and bound those copies to the preview solely to isolate the ID error. All three prior identifier failures cleared the structural gate. P02 and P06 became drafts, and P05 stayed pending with its actual, unsupported 10.1.1.b and 10.1.1.c alternatives. The copied content was otherwise unchanged. This distinction preserves the original failures and shows that assigning IDs locally cannot correct a model's privacy interpretation.

## Reproduce

Run `python -B scripts/prepare_contribution_question_contract.py` for the current preview or pass `--body P05` for the exact local JSON. Use `--previous` to inspect the preserved prior manifest. The [new manifest](Contribution-assisted-free-pilot/local-effect-ids-manifest.json) and [offline results](Contribution-assisted-free-pilot/local-effect-ids-offline.json) are separately pinned.

## Status

- 2026-12-13. Prepared and verified six revised preview bodies. Zero provider requests, zero tokens and $0. No worksheet was approved or scored. Live response quality remains untested.
