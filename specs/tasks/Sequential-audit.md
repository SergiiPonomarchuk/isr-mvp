# Sequential relevance benchmark

Use the frozen d1-20261114-123138 profiles and the 2b863dbe D1 pilot bundles, offline. Verify all 9,150 t1 hashes, dimensions and the historical M0–M4 counts before sequential scoring. Preserve the v03 role and family corrections. Compare the historical gated score with pure D then G, passing neutral D for 21 and 90 and geography for 90, including in the home registry.

On survivors test weighted A and semantic-filtered B at 2σ and 3σ, z0 0.5/1/1.5/2, cap 3.5, city and survivor population moments. Use one-hop propagation alone for relatives, with capped threshold and all-edges variants. Publish aggregate funnels, leakage, disjoint registry gains, losses, computational costs and top-25 verbosity diagnostics in seq_audit_results.json and seq_audit_summary.md. No production operations.

## Status log

2026-12-29. Completed offline. Verified five historical totals and 9,150 text hashes. Two runs produced identical aggregate files. Run node scripts/seq_verify.cjs after the two generation commands in the summary. Verified 640 rows. Node passed 498 with 7 skips. Python ran 447 with 4 skips. Zero Gemini requests and zero API tokens. No database writes.
