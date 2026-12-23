#!/usr/bin/env python3
"""Build the MyWay print pack from one content spec (JSON).

Usage:  python build_worksheets.py spec.json --out <folder>

Writes, into <folder>:
  worksheet-<symbol>.html  x3   student handouts, same layout, differ only in content + corner symbol
  exit-tickets.html             one page per symbol, slip A (before) and slip B (after)
  teacher-key.html              symbol-to-tier mapping, answers, tally sheet, audio scripts
  audio-walkthrough.txt         plain text for any text-to-speech engine
  audio-explore.txt

Standard library only. Every HTML file is self-contained (no network needed).
"""
import argparse
import html
import json
import re
import sys
from pathlib import Path

TIERS = ("curiosity", "scaffolded", "accessible")
# Pathway names, shown only in the teacher key. They name support options, never children.
TIER_NAMES = {
    "curiosity": "Curiosity Booster",
    "scaffolded": "Scaffolded Learning",
    "accessible": "Accessible Learning",
}
SLOTS = ("big_idea", "words", "example", "picture", "try_it", "think")

LABELS = {
    "en": {"big_idea": "Big idea", "words": "Key words", "example": "Let's see how",
           "picture": "Look", "try_it": "Your turn", "think": "Think about it",
           "grade": "Class", "feel": "How did this feel?"},
    "ta": {"big_idea": "முக்கியக் கருத்து", "words": "முக்கியச் சொற்கள்",
           "example": "எப்படி என்று பார்ப்போம்", "picture": "பார்",
           "try_it": "இப்போது நீ செய்", "think": "யோசித்துப் பார்",
           "grade": "வகுப்பு", "feel": "இது எப்படி இருந்தது?"},
    "hi": {"big_idea": "मुख्य बात", "words": "ज़रूरी शब्द", "example": "आइए देखें",
           "picture": "देखो", "try_it": "अब तुम्हारी बारी", "think": "सोचो ज़रा",
           "grade": "कक्षा", "feel": "यह कैसा लगा?"},
}

SHAPES = {
    "circle": '<circle cx="8" cy="8" r="5"/>',
    "triangle": '<path d="M8 2.5 13.5 12.5H2.5Z"/>',
    "square": '<rect x="3" y="3" width="10" height="10"/>',
    "diamond": '<path d="M8 2 14 8 8 14 2 8Z"/>',
    "plus": '<path d="M8 2.5V13.5M2.5 8H13.5"/>',
}

# Words that would give the tier away if they appeared on a child's handout.
LEAK = re.compile(
    r"slow[\s-]?learner|dyslexi|remedial|gifted|advanced|booster|scaffold|\btier\b|\blevel\s*\d",
    re.I,
)

CSS = """
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html { background: #fff; }
body { margin: 0; color: #111; font-size: 13.5pt; line-height: 1.6;
  font-family: Lexend, "Atkinson Hyperlegible", "Noto Sans", "Noto Sans Tamil",
    "Noto Sans Devanagari", "Nirmala UI", Latha, Mangal, Verdana, Arial, sans-serif; }
body.latin { letter-spacing: .03em; word-spacing: .12em; }
body.indic { line-height: 1.85; }
.page { width: 210mm; min-height: 296mm; padding: 15mm 17mm 11mm; margin: 0 auto;
  display: flex; flex-direction: column; page-break-after: always; }
.page:last-child { page-break-after: auto; }
h1 { font-size: 19pt; line-height: 1.3; margin: 0; }
.sub { font-size: 11pt; margin: 1mm 0 3mm; padding-bottom: 2mm; border-bottom: 1.5pt solid #111; }
h2 { font-size: 13.5pt; margin: 4mm 0 1mm; }
p { margin: 0 0 2mm; max-width: 62ch; }
ol, ul { margin: 0 0 1mm; padding-left: 7mm; }
li { margin-bottom: 1.5mm; max-width: 60ch; }
.words { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 2mm 3mm; }
.words li { border: 1pt solid #111; border-radius: 2mm; padding: 1mm 3mm; margin: 0; }
.words b { margin-right: 2mm; }
.pic { text-align: center; }
.pic svg { max-width: 100%; max-height: 48mm; }
.pic figcaption, .cap { font-size: 11pt; }
figure { margin: 1mm 0; }
.line { border-bottom: 1pt solid #111; height: 9mm; }
.foot { margin-top: auto; display: flex; justify-content: flex-end; padding-top: 3mm; }
.mark { width: 3.6mm; height: 3.6mm; fill: none; stroke: #111; stroke-width: 1.3; }
.slip { border: 1.5pt solid #111; border-radius: 3mm; padding: 5mm 6mm; position: relative; }
.slip .tag { position: absolute; top: 3mm; right: 5mm; font-weight: 700; }
.cut { border-top: 1.5pt dashed #111; margin: 8mm 0; }
.opts { list-style: none; padding-left: 2mm; }
.opts li::before { content: ""; display: inline-block; width: 4mm; height: 4mm;
  border: 1.2pt solid #111; border-radius: 50%; margin-right: 3mm; vertical-align: -0.6mm; }
.faces { display: flex; align-items: center; gap: 6mm; margin-top: 2mm; }
.faces svg { width: 11mm; height: 11mm; fill: none; stroke: #111; stroke-width: 1.2; }
.slip .foot { padding-top: 0; }
table { border-collapse: collapse; width: 100%; margin: 2mm 0 4mm; font-size: 11pt; }
th, td { border: 1pt solid #111; padding: 1.5mm 2mm; text-align: left; vertical-align: top; }
.key { font-size: 11.5pt; line-height: 1.5; letter-spacing: 0; word-spacing: 0; }
.key .page { min-height: 0; page-break-after: auto; }
.key td svg { vertical-align: -0.6mm; }
pre { white-space: pre-wrap; font: inherit; border-left: 2pt solid #111; padding-left: 4mm; margin: 0 0 4mm; }
@media screen { html { background: #ddd; } .page { background: #fff; margin: 6mm auto; } }
"""

FACES = "".join(
    f'<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.5"/>'
    f'<circle cx="7" cy="8" r=".6"/><circle cx="13" cy="8" r=".6"/><path d="{d}"/></svg>'
    for d in ("M6 12Q10 16 14 12", "M6 13H14", "M6 14.5Q10 10.5 14 14.5")
)


def e(text):
    return html.escape(str(text), quote=False)


def mark(shape):
    return f'<svg class="mark" viewBox="0 0 16 16" aria-hidden="true">{SHAPES[shape]}</svg>'


def doc(title, lang, body, extra_class=""):
    script = "latin" if lang == "en" else "indic"
    return (
        f'<!DOCTYPE html>\n<html lang="{lang}"><head><meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width, initial-scale=1">'
        f"<title>{e(title)}</title><style>{CSS}</style></head>"
        f'<body class="{script} {extra_class}">{body}</body></html>\n'
    )


def as_item(item):
    """A question may be a plain string or {"q", "answer", "lines", "options"}."""
    return {"q": item} if isinstance(item, str) else item


def strings(node):
    """Every piece of student-facing text in a tier, for length and leak checks."""
    if isinstance(node, str):
        yield node
    elif isinstance(node, list):
        for x in node:
            yield from strings(x)
    elif isinstance(node, dict):
        for k, v in node.items():
            if k not in ("svg", "answer", "lines"):
                yield from strings(v)


def validate(spec):
    errors, warnings = [], []
    lang = spec.get("meta", {}).get("language", "en")
    if lang not in LABELS:
        errors.append(f'meta.language must be one of {sorted(LABELS)}, got "{lang}"')
    for field in ("title", "slug"):
        if not spec.get("meta", {}).get(field):
            errors.append(f"meta.{field} is missing")

    symbols = spec.get("symbols", {})
    for t in TIERS:
        if symbols.get(t) not in SHAPES:
            errors.append(f"symbols.{t} must be one of {sorted(SHAPES)}")
    if len({symbols.get(t) for t in TIERS}) < 3:
        errors.append("each tier needs a different symbol")

    tiers = spec.get("tiers", {})
    missing = [t for t in TIERS if t not in tiers]
    if missing:
        errors.append(f"tiers missing: {missing}")
        return errors, warnings

    used = {t: tuple(s for s in SLOTS if tiers[t].get(s)) for t in TIERS}
    if len(set(used.values())) > 1:
        errors.append(
            "tiers use different sections, so the handouts would not look alike: "
            + "; ".join(f"{t}={list(used[t])}" for t in TIERS)
        )
    for t in TIERS:
        unknown = set(tiers[t]) - set(SLOTS)
        if unknown:
            errors.append(f"tiers.{t} has unknown sections {sorted(unknown)}")

    sizes = {t: sum(len(s) for s in strings(tiers[t])) for t in TIERS}
    if min(sizes.values()) and max(sizes.values()) / min(sizes.values()) > 1.4:
        warnings.append(
            f"text amounts differ a lot between tiers {sizes}; a visibly fuller or emptier "
            "page gives the tier away. Even them out."
        )
    counts = {t: len(tiers[t].get("try_it") or []) for t in TIERS}
    if len(set(counts.values())) > 1:
        warnings.append(f"different number of 'try_it' questions per tier {counts}; keep them equal.")

    for t in TIERS:
        for s in strings(tiers[t]):
            hit = LEAK.search(s)
            if hit:
                warnings.append(f'tiers.{t}: "{hit.group(0)}" in student text could reveal the tier: "{s[:60]}"')

    ticket = spec.get("exit_ticket", {})
    for slip in ("a", "b"):
        if len(ticket.get(slip) or []) != 2:
            errors.append(f"exit_ticket.{slip} needs exactly 2 questions")
    for name in ("walkthrough", "explore"):
        if not spec.get("audio", {}).get(name):
            warnings.append(f"audio.{name} is empty")
    return errors, warnings


def questions_html(items):
    out = ["<ol>"]
    for raw in items:
        it = as_item(raw)
        out.append(f"<li>{e(it['q'])}")
        if it.get("options"):
            out.append('<ul class="opts">' + "".join(f"<li>{e(o)}</li>" for o in it["options"]) + "</ul>")
        else:
            out.append('<div class="line"></div>' * int(it.get("lines", 1)))
        out.append("</li>")
    out.append("</ol>")
    return "".join(out)


def worksheet(spec, tier, labels):
    meta, t = spec["meta"], spec["tiers"][tier]
    sub = " · ".join(
        x for x in (meta.get("subject"), f"{labels['grade']} {meta['grade']}" if meta.get("grade") else "") if x
    )
    b = [f'<div class="page"><h1>{e(meta["title"])}</h1><div class="sub">{e(sub)}</div>']
    if t.get("big_idea"):
        paras = t["big_idea"] if isinstance(t["big_idea"], list) else [t["big_idea"]]
        b.append(f"<h2>{e(labels['big_idea'])}</h2>" + "".join(f"<p>{e(p)}</p>" for p in paras))
    if t.get("words"):
        b.append(f"<h2>{e(labels['words'])}</h2><ul class=\"words\">")
        b += [f"<li><b>{e(w['word'])}</b>{e(w.get('help', ''))}</li>" for w in t["words"]]
        b.append("</ul>")
    if t.get("picture"):
        pic = t["picture"]
        cap = f"<figcaption>{e(pic['caption'])}</figcaption>" if pic.get("caption") else ""
        b.append(f'<figure class="pic">{pic.get("svg", "")}{cap}</figure>')
    if t.get("example"):
        ex = t["example"]
        b.append(f"<h2>{e(ex.get('title') or labels['example'])}</h2><ol>")
        b += [f"<li>{e(s)}</li>" for s in ex.get("steps", [])]
        b.append("</ol>")
    if t.get("try_it"):
        b.append(f"<h2>{e(labels['try_it'])}</h2>" + questions_html(t["try_it"]))
    if t.get("think"):
        b.append(f"<h2>{e(labels['think'])}</h2><p>{e(t['think'])}</p>")
    b.append(f'<div class="foot">{mark(spec["symbols"][tier])}</div></div>')
    return doc(meta["title"], meta["language"], "".join(b))


def exit_tickets(spec, labels):
    meta, ticket = spec["meta"], spec["exit_ticket"]
    pages = []
    for tier in TIERS:
        slips = []
        for slip in ("a", "b"):
            slips.append(
                f'<div class="slip"><span class="tag">{slip.upper()}</span>'
                f"<h2>{e(meta['title'])}</h2>{questions_html(ticket[slip])}"
                f'<div class="faces"><span>{e(labels["feel"])}</span>{FACES}</div>'
                f'<div class="foot">{mark(spec["symbols"][tier])}</div></div>'
            )
        pages.append('<div class="page">' + '<div class="cut"></div>'.join(slips) + "</div>")
    return doc(meta["title"] + " - exit tickets", meta["language"], "".join(pages))


def teacher_key(spec):
    meta, sym, teacher = spec["meta"], spec["symbols"], spec.get("teacher", {})
    b = ['<div class="page">', f"<h1>Teacher key: {e(meta['title'])}</h1>"]
    b.append(
        '<div class="sub">'
        + e(" · ".join(str(x) for x in (meta.get("board"), meta.get("subject"),
                                         f"Class {meta['grade']}" if meta.get("grade") else "") if x))
        + " · Keep this sheet with you. It is the only place the symbols are explained.</div>"
    )
    b.append("<h2>Which symbol is which handout</h2><table><tr><th>Corner symbol</th><th>Handout</th><th>File</th></tr>")
    for t in TIERS:
        b.append(f"<tr><td>{mark(sym[t])} {sym[t]}</td><td>{TIER_NAMES[t]}</td><td>worksheet-{sym[t]}.html</td></tr>")
    b.append("</table><p>Change which symbol means what from chapter to chapter, so children cannot learn the code.</p>")

    if teacher.get("source_summary"):
        b.append(f"<h2>What was read from the page</h2><p>{e(teacher['source_summary'])}</p>")
    for field, heading in (
        ("unsure", "Please check: parts of the photo that were hard to read"),
        ("enrichment", "Added beyond the textbook page (verify before use)"),
        ("notes", "Notes"),
    ):
        if teacher.get(field):
            b.append(f"<h2>{heading}</h2><ul>" + "".join(f"<li>{e(x)}</li>" for x in teacher[field]) + "</ul>")

    b.append("<h2>Answers</h2><table><tr><th>Sheet</th><th>Question</th><th>Answer</th></tr>")
    for t in TIERS:
        for i, raw in enumerate(spec["tiers"][t].get("try_it") or [], 1):
            it = as_item(raw)
            b.append(f"<tr><td>{mark(sym[t])}</td><td>{i}. {e(it['q'])}</td><td>{e(it.get('answer', ''))}</td></tr>")
    for slip in ("a", "b"):
        for i, raw in enumerate(spec["exit_ticket"][slip], 1):
            it = as_item(raw)
            b.append(f"<tr><td>Slip {slip.upper()}</td><td>{i}. {e(it['q'])}</td><td>{e(it.get('answer', ''))}</td></tr>")
    b.append("</table>")

    b.append(
        "<h2>Exit-ticket tally (counts only, no names)</h2>"
        "<p>Slip A: after reading the textbook page as usual. Slip B: after the handout. "
        "Sort slips by corner symbol and write how many children, not who.</p>"
        "<table><tr><th>Symbol</th><th>Children</th><th>A: Q1 right</th><th>A: Q2 right</th>"
        "<th>A: happy face</th><th>B: Q1 right</th><th>B: Q2 right</th><th>B: happy face</th>"
        "<th>Finished handout</th></tr>"
    )
    for t in TIERS:
        b.append(f"<tr><td>{mark(sym[t])}</td>" + "<td>&nbsp;</td>" * 8 + "</tr>")
    b.append(
        "</table><h2>Next topic: who might change handout</h2><ul>"
        "<li>Both slip-B answers right and finished early: offer the Curiosity Booster handout next topic.</li>"
        "<li>Slip B no better than slip A, or handout unfinished: offer the Scaffolded Learning handout next topic, or pair it with the walkthrough audio.</li>"
        "<li>Understands when listening but struggles to read the page: offer the Accessible Learning handout with the walkthrough audio.</li>"
        "</ul><p>These are prompts for your judgement, one topic at a time. A handout is never a label for a child.</p>"
    )
    for name, heading in (("walkthrough", "Audio track 1: walkthrough"), ("explore", "Audio track 2: Explore More")):
        if spec.get("audio", {}).get(name):
            b.append(f"<h2>{heading}</h2><pre>{e(spec['audio'][name])}</pre>")
    b.append("</div>")
    return doc("Teacher key - " + meta["title"], "en", "".join(b), "key")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("spec", type=Path)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    # Windows consoles default to a legacy code page; Tamil/Hindi in a message must not crash the build.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")

    spec = json.loads(args.spec.read_text(encoding="utf-8"))
    errors, warnings = validate(spec)
    for w in warnings:
        print(f"WARNING: {w}")
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        return 1

    labels = {**LABELS[spec["meta"]["language"]], **spec.get("labels", {})}
    args.out.mkdir(parents=True, exist_ok=True)
    files = {f"worksheet-{spec['symbols'][t]}.html": worksheet(spec, t, labels) for t in TIERS}
    files["exit-tickets.html"] = exit_tickets(spec, labels)
    files["teacher-key.html"] = teacher_key(spec)
    for name in ("walkthrough", "explore"):
        if spec.get("audio", {}).get(name):
            files[f"audio-{name}.txt"] = spec["audio"][name].strip() + "\n"
    for name, content in files.items():
        (args.out / name).write_text(content, encoding="utf-8")
        print(f"wrote {args.out / name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
