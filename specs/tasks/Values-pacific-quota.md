# Pacific quota day for scheduled Values regeneration

Approved to prepare alongside the Contribution follow-up. Google resets the request-per-day limit at midnight in America/Los_Angeles. The Values schedule should check shortly after that reset and continue to check during the day. The rolling mode remains available to the older manual commands and their callers.

Read current Free billing status, the active model limits and Gemini project-wide request usage before each scheduled invocation. Subtract the reported project usage from the verified daily cap. Charge all local same-day reservations against the residual, including archived attempts and service retries. Reported project usage may include some of those same reservations. Counting both conservatively protects the remaining allowance when telemetry is delayed or model attribution is unavailable. Fail closed on missing verification, recent competing traffic or incomplete telemetry. Use the existing reservation transaction and pacing. Stop at the next Pacific reset until a new run checks quota. Keep earlier quota stops, uncertain reservations and candidate data in the ledger.

Use synthetic ledger fixtures and mock Cloud responses for verification. The same Free credential, project, model, domain plan and Windows lock apply. Activate only after the scheduled runner can use the current installed Cloud tools and its offline preflight succeeds. The schedule may start requesting automatically when activated as part of the existing approved Values regeneration. No production Firebase operation.

## Status

- 2026-12-14. Preparing and testing the Pacific-day path offline.

## Verification and scheduling

The frozen plan still covers the same 2,522 profiles and 23,907 domains, with maximum request size 14,045 bytes. At most 14 starts fit into a minute at 4.5-second pacing. The scheduler checks that the active Free minute and token limits cover this bound. The existing rolling count remains available for older callers. The Pacific-day path retains the provider's daily response handling and resumes a quota-stopped domain only after a new verified day begins.

The target hourly task offset is minute 05. The runner derives the actual reset independently from the Pacific timezone and keeps the first five minutes clear for quota reconciliation. An unavailable quota query or current competing traffic makes the task skip that slot. An existing window can reserve until its verified end, where the reservation transaction stops further sends.

Unit tests cover winter, summer, both Pacific daylight-saving transitions, the exact day boundary, a shared project with twelve prior requests, a stale-day run, overlapping local reservations, and refusals for billing enabled, insufficient minute quota, recent traffic and incomplete telemetry.

- 2026-12-14. The read-only full-plan and Google Cloud preflight succeeded. The project had 486 requests remaining before conservatively charging two same-day local reservations. No provider requests were made by this preparation. Installation of the local Windows task at minute 05 awaits explicit approval of persistent automatic Values dispatch under this quota policy.
