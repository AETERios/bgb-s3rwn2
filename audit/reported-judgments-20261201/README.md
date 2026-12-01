# Reported judgment explanations, r50

Reviewed on 2026-12-01 against r49 (`6bfd073`). Only explanation overlays and application/service-worker version strings change.

## Completed

- U-W-J0231: classify delays attributable to locomotive-department responsibility as locomotive-department dwell time. Bank fill originals U-X-F0377 and U-X-F0378 supply both complementary definitions.
- U-W-J0055: maintenance plan is 机调2, not 机调3.
- U-W-J0241: operational/maintenance status is 机调3; rescue-train status is 机调4. The question reverses both.
- U-W-J0318: locomotive forwarding status is 机调5, not 机调3.

The three form-number corrections come directly from Article 12, paragraphs (4), (5), (7), of the 2017 Railway Locomotive Dispatch Rules, 铁总机辆〔2017〕323号, PDF page 7. The overlay records the public mirror URL, exact locator, quoted clause and version scope. The source is the authored rule document, not a quiz site's answer.

## Unresolved, retained as pending

- U-W-J0082 cites a local 机运细 Article 34. The 2015 national 机运规 Article 49 confirms 最低一级修程; it does not establish the local three-/ten-day limits or the whole false statement's correction. Do not guess 最低→最高. U-W-J0070 and U-X-J0069 already contain corrections; they were not counted as newly fixed.
- U-W-J0011 cites 行规 Article 35. No same-bureau, same-version source establishing the number of stations/attachments was located. Do not guess a different number.

Searches included normalized bank stems, options, competition fill/choice/judgment originals, the source Word question paragraphs, available local safety-rule Word documents, exact/variant web phrases, and the authored 2015/2017 rule PDFs. Unverified local clauses were not replaced with another bureau's rules. U-N-S0710 has a conflicting given answer and was excluded from the dwell-time proof; original bank data remains unchanged.

## Verification

`verify.py` checks all eight unaffected embedded datasets byte-for-byte; question stems, answer/options data and question count; entries outside the six reviewed IDs; and all application code apart from version strings. It compares against r49, normalizing checkout line endings.

`verify-browser.cjs` checks six cases across light/dark themes and current/history views (24 cases), no premature answer display, highlighted resolved differences, linked/identified evidence, pending cases without invented corrections, and no browser runtime errors. Tests use isolated browser storage.

`reviewed-overlay.json` is the reproducible review result. `apply.py` applies it to both explanation datasets; it does not access localStorage. `check-live.py` verifies the deployed files against the published Git commit.
