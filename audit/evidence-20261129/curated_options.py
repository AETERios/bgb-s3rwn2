"""Reviewed contextual option explanations. Keep original questions and keys intact."""
import copy


def apply_curated_options(entries, questions):
    q = questions['U-W-M0044']
    assert q['a'] == [0, 1, 2]
    assert q['o'] == ['各种机型', '45t及以上吨位的铁路救援起重机', 'C胜利130型架桥机', '标记载重 90t的货车']
    source = {
        'kind': 'bank', 'questionId': 'U-W-F0012',
        'title': '1_机调题库.docx · 填空原题12 · Word第15段 · 《行规》第44条',
        'quote': questions['U-W-F0012']['x'],
        'rule': 'manual_verified_bank',
        'version': '用户提供的Word题库，版本未注明；仅按该资料解释本题，不认定为现行规章核验',
    }
    explanations = [
        'A应选：同条填空原文明确列有“各种机型”。本题问的是原文所列范围，不是让各选项依次重复“三机”这个数量。',
        'B应选：同条填空原文明确列有“45t及以上吨位的铁路救援起重机”。',
        'C应选：同条填空原文明确列有“胜利130型架桥机”。选项开头多出的字母C在原始Word中已经存在，不属于名称；这里保留原选项并注明。',
        'D不应选：原文限定的是“标记载重90t及以上的重车”，D却写成“标记载重90t的货车”，没有保留“重车”这一条件。货车与重车不能直接替换；不能仅因都有“90t”就认定D符合原文。原文还含“及以上”，背诵时也要保留。',
    ]
    options = []
    for i, explanation in enumerate(explanations):
        option = {'index': i, 'status': 'verified_bank', 'explanation': explanation,
                  'sources': [copy.deepcopy(source)]}
        if i in (2, 3):
            option.update(comparisonText=q['o'][i], correctedText=(
                '胜利130型架桥机' if i == 2 else '标记载重90t及以上的重车'))
        options.append(option)
    entries[q['i']] = {
        'id': q['i'],
        'summary': '按原始Word题库答案选ABC。D的关键区别是“货车”与原文限定的“重车”；不是原文提到90t，D就应选。以下逐项引用同条填空原文对照。',
        'options': options,
    }
