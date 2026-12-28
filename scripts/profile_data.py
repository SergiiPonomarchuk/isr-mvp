"""Shared synthetic profile parsing. Preserve raw post records and unrelated labels."""
import re

NON_JOBS = frozenset(("child", "toddler", "student", "retired", "unemployed"))
KIN = re.compile(r"(mother|father|brother|sister|son|daughter)[\s_\u2010-\u2015-]*in[\s_\u2010-\u2015-]*l[ao]w", re.I)


def job_rows(post):
    if not isinstance(post, list):
        return []
    return [row for row in post if isinstance(row, dict) and isinstance(row.get("job"), str)
            and row["job"].strip() and row["job"].strip().casefold() not in NON_JOBS]


def relation_type(value):
    match = KIN.fullmatch(value.strip()) if isinstance(value, str) else None
    return match[1].lower() + "-in-law" if match else value


def relations(rows):
    return [dict(row, type=relation_type(row["type"])) if isinstance(row, dict) and "type" in row
            else row for row in rows] if isinstance(rows, list) else rows
