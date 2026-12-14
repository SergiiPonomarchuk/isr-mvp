# Offline evidence fields for fresh Contribution cases

Approved after the revised six-case pilot. F03 retained an incomplete period, F04 omitted the requested record, and F06 conflated visibility of a rule with changing eligibility. Preserve both first-response archives. This preview uses the same sources and taxonomy with a new response shape and binding.

The model names a cited observation as its scope anchor. The local adapter uses its exact period, retaining the existing check that the effect's group agrees with the anchor. For an ambiguous item the model supplies the distinguishing question and the specific kind of record in separate fields. Eligibility removal guidance distinguishes a changed access condition from visibility of an existing condition. The validator still requires evidence review of the selected observation, the usefulness of the requested record and the taxonomy judgment.

## Status

- 2026-12-14. Approved for offline preparation and six-case replay. No provider execution approved for this preview.

## Verification

The [offline manifest](Contribution-fresh-case-fixtures/evidence-fields-manifest.json) pins six bodies. Run `python -B scripts/prepare_contribution_fresh_scope.py --mock` to inspect the two drafts and four pending worksheets. Zero requests, zero tokens and $0.

- **F02 and F06.** The revised guidance contrasts posting an existing rule with changing who qualifies. Corrected mocks retain one knowable-rule item for F02 and separate opportunity and participation effects for F06. A model can still select the wrong taxonomy item or duplicate the effect. The local adapter leaves those judgments for source review.
- **F03.** Anchoring the previous statement to its cited observation preserves the full 3 and 8 December comparison period. In the offline reconstruction the scope flag clears and the local duration conflict stays pending. A supplied free-text period is rejected.
- **F04.** A two-item effect without separate evidence request text is rejected. The corrected mock names the layout or individual accommodation record. Source review still decides whether the requested record would resolve the ambiguity.
- **F05.** No effect fields are needed for documented non-engagement. The local minimum practice question remains.

Reconstructed copies of the latest first replies were used only to check the new shape. F04 and F06 lacked the new mapping evidence field and were refused when it was empty. The original signed direction, candidate items, and archived replies were preserved as records. The first replies remain evidence of model behavior before this revision.

## Verification status

- 2026-12-14. Nine fresh-case tests passed, including the scope, evidence request and historical bindings checks. This preview cannot establish live improvement and has no provider execution approval.
