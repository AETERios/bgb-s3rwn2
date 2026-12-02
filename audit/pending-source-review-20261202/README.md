# Pending judgment source review — r52, 2026-12-02

The reported question U-W-J0145 retained an obsolete pending explanation even though the rule document used in r50 supplies its correction. Article 12(6) of the 2017 Railway Locomotive Dispatch Rules says 救援列车 in both places; the false stem says 救援机车 in both. The raw question and given false answer remain unchanged.

The old pending labels were static audit output. Adding evidence for other questions did not re-review every pending entry. This review searches all 13,391 original bank questions, their options, answer texts and original corrections (27,057 searchable texts), then retrieves from six authored rule documents obtained from public mirrors. Similarity is a retrieval aid, never proof or an automatic status upgrade.

- Baseline: 980b2aadb44f7520b01c0964bcef4d0b0c4fc320 (r51).
- Inventory: all 385 unresolved false judgments: 346 pending, 39 conflicts.
- Individually resolved against rule text: 54 (52 pending, 2 conflicts).
- Remaining: 331 (294 pending, 37 conflicts). These are unfinished corrections, not a claim that their answers do not exist. A complete source/version review of these entries is still outstanding.
- Corrections include the reported rescue-train terminology; 100–150 locomotives per dispatch desk; an unspecified reserve ratio instead of a fixed 10%; dormitory wake-up responsibility; transferring-depot responsibility; four-hour waiting rest; necessary-only cab accompaniment; ten-minute failure rescue request; switching rules and signal colors/gestures.

`reviewed.py` records the 54 reviewed decisions. `reviewed-overlay.json` contains exact original stems, corrected statements, differences, source quotes, document versions, URLs and PDF locators. Two bank conflicts (j1-0552 and j2-0066) are resolved for the explanation against the authored rule text; the conflicting original bank answers are preserved.

Sources are authored rule documents hosted on a public mirror, not quiz-site answers or snippets. Their dates do not establish current 2026 applicability or the designated examination version. The 普速技规 mirror has a July 2014 cover but does not identify all subsequent amendments; the overlay discloses this. No local bureau rule is inferred from a national rule. U-W-J0082 and U-W-J0011 remain unresolved. Downloaded PDFs and retrieval intermediates stay local; `source-manifest.json` records URLs, page counts and SHA-256 hashes for reproducibility.

Only `judgment-explanation-data`, `correction-data`, and application/service-worker version strings change. All eight other embedded datasets and all application, scheduling, custom-cloze, storage and sync code are byte-identical to r51 after version normalization. No progress migration or localStorage access occurs in the patch.

Validation: `verify.py` passes 121 integrity/source-overlay checks. `verify-browser.cjs` passes 216 combinations of 54 questions × light/dark themes × submitted/history views, checking hidden-before-submit answers, highlighted corrections, source links with page anchors, absence of stale pending notices, and no browser runtime errors. Tests use isolated browser storage.

`scan.py` and `source_scan.py` are read-only retrieval tools. `apply.py` is a one-time patch for the r51 baseline and deliberately rejects already resolved input. Do not re-run it against r52. Source page renderings were inspected for the reported rule and signal gestures/colors.
