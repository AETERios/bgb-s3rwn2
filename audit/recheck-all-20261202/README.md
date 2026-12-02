# 全部待核解释复查（2026-12-02）

{
  "baseline": "ce78f928cc7190b6ffe2168581fe7b5ba61a6184",
  "version": "shiguang-unified-20261202-v10-r54",
  "reviewed": 490,
  "outcomes": {
    "existing_evidence_synced": 18,
    "unresolved": 345,
    "primary_source_verified": 62,
    "insufficient_wording_evidence": 2,
    "answer_conflict": 35,
    "primary_answer_conflict": 2,
    "calculation_verified": 26
  },
  "after": {
    "verified_web": 63,
    "pending": 347,
    "bank_option_contrast": 17,
    "conflict": 37,
    "verified_calculation": 26
  }
}

范围是复查前两份解释覆盖层的并集，共490个题号，不包括与错因无关的范围分类待核状态。review.json逐题记录原题、前后状态、结论、来源和适用版本。原题、选项、给定答案、题号、学习数据结构均不改。

review.py中的人工白名单才会升级为原文核实或计算核实；候选检索结果不能自动升级。相似题、单纯缺词及“客运/旅客”等称呼差异不能证明判错。原文与给定答案冲突时保留给定答案并明确显示冲突。已核实判断说明但旧订正仍待核的项目同步覆盖层，不重复声称为新查明。

六份PDF及来源哈希沿用 ../pending-source-review-20261202/source-manifest.json。accident-official.txt为国家铁路局公开的2007年铁道部令第30号正文；本轮只采用正文能直接证明的四项，不推定缺失的附件或2026考试适用性。

snapshot.json保存490题复查前的原题和说明；source-evidence.json只保留本轮使用的56个候选条文。bank-candidates.json与exact-candidates.json是检索候选，不是已经核实的答案。完整检索中间结果和下载PDF不重复提交。核验来源需使用来源清单中对应PDF及本地提取的pages.json缓存，重建方法见上一轮source_scan.py；verify.py会重新校验文件哈希、引文及页码文本。

review.py为本轮一次性写入脚本，要求HEAD仍为记录的baseline，发布后禁止重复套用。verify.py可独立对照baseline验证8个未改JSON数据集、题库、相关代码和来源。verify-browser.cjs核验浅深主题、答题后与历史回看、待核/冲突/计算/原文四种说明，以及报告搜索筛选。通过情况见verification.json与browser-verification.json。
