"""Recognize an extra final factor only with agreeing original fill/choice evidence.

No fuzzy matches, generated questions, denominator substitutions or operator folding.
"""
import re
import unicodedata


def norm(text):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', text)).rstrip('。.')


def original(q):
    return not any(q.get(key) for key in ('auto', 'd', 'sourceOnly'))


def apply_formula_crossrefs(entries, questions):
    formulas = {}
    for q in questions.values():
        if not original(q) or q['k'] != 'f':
            continue
        text = norm(q.get('x', ''))
        match = re.fullmatch(r'([\u3400-\u9fff]+)=([^=：:；;\n]+)', text)
        if match:
            lhs, rhs = match.groups()
            formulas.setdefault(lhs, {}).setdefault(rhs, []).append(q)
    changed = []
    version = '用户所附题库口径；未认定为现行规章或考试指定版本'
    for lhs, variants in formulas.items():
        if len(variants) != 1:
            continue  # Conflicting formulas are not resolved automatically.
        rhs, fills = next(iter(variants.items()))
        choices = [q for q in questions.values() if original(q) and q['k'] == 'c'
                   and re.fullmatch(re.escape(lhs) + r'计算方法正确的是:?\(\)', norm(q['q']))
                   and isinstance(q.get('a'), int) and 0 <= q['a'] < len(q.get('o', []))]
        if not choices or any(norm(q['o'][q['a']]) != rhs for q in choices):
            continue
        for q in questions.values():
            e = entries.get(q['i'])
            if not original(q) or q['k'] != 'j' or q['a'] != 0 or not e or e['status'] != 'pending':
                continue
            text = re.sub(r'^\(?《[^》]+》第[\d一二三四五六七八九十百零]+条\)?', '', norm(q['q']))
            match = re.fullmatch(r'(?:' + re.escape(lhs) + r'的计算方法:)?' + re.escape(lhs) + '=' + re.escape(rhs) + r'([×÷])([2-9]\d*)', text)
            if not match:
                continue
            suffix = ''.join(match.groups())
            corrected = re.sub(r'\s*' + re.escape(match[1]) + r'\s*' + re.escape(match[2]) + r'\s*([。.]?)\s*$', r'\1', q['q'])
            fill, choice = fills[0], choices[0]
            sources = [{
                'kind': 'bank', 'questionId': fill['i'], 'title': fill['t'],
                'quote': fill['x'], 'version': version, 'rule': 'single_blank_answer',
            }, {
                'kind': 'bank_option', 'questionId': choice['i'], 'title': choice['t'],
                'quote': lhs + '＝' + choice['o'][choice['a']] + '。',
                'version': version, 'rule': 'positive_statement_answer',
                'questionStem': choice['q'], 'optionIndex': choice['a'],
                'optionLabel': chr(65 + choice['a']), 'optionText': choice['o'][choice['a']],
                'answerIndices': [choice['a']], 'answerLabel': chr(65 + choice['a']),
                'statementTruth': True,
            }]
            e.clear()
            e.update({
                'id': q['i'], 'status': 'bank_option_contrast',
                'explanation': '错在公式末尾多了“' + suffix + '”。正确公式是：' + lhs + '＝' + rhs + '。填空原文和单选题的正确选项一致，均没有末尾这一步运算。',
                'correctedText': corrected, 'sources': sources,
                'note': '按题库中两道原题及给定答案交叉核对；仅删除多余的末尾运算。原判断题、原答案和学习记录保持不变。',
            })
            changed.append(q['i'])
    return changed
