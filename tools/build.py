# -*- coding: utf-8 -*-
"""data.js를 만들고 index.html의 주제별 후보 목록을 갱신한다.

    python3 tools/build.py
"""
import html
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

import content  # noqa: E402


def check(theme):
    items = theme["items"]
    if len(items) < 4:
        raise SystemExit("%s 주제의 후보가 4개 미만입니다." % theme["id"])
    titles = [i["t"] for i in items]
    if len(titles) != len(set(titles)):
        dup = set(t for t in titles if titles.count(t) > 1)
        raise SystemExit("%s 주제에 중복 후보: %s" % (theme["id"], ", ".join(sorted(dup))))
    for i in items:
        if not i.get("t") or len(i["t"]) > 30:
            raise SystemExit("%s 주제의 후보 제목이 비었거나 30자를 넘습니다: %r" % (theme["id"], i.get("t")))
        if not i.get("d"):
            raise SystemExit("%s 주제의 '%s' 설명이 없습니다." % (theme["id"], i["t"]))


def build():
    themes = []
    for th in content.THEMES:
        check(th)
        themes.append({
            "id": th["id"],
            "label": th["label"],
            "short": th["short"],
            "emoji": th["emoji"],
            "accent": th["accent"],
            "accentSoft": th["accent_soft"],
            "desc": th["desc"],
            "items": [{"t": i["t"], "d": i["d"]} for i in th["items"]],
        })

    data = {
        "key": content.SITE_KEY,
        "storageKey": content.STORAGE_KEY,
        "site": content.SITE_NAME,
        "base": content.BASE_URL,
        "themes": themes,
    }
    (ROOT / "data.js").write_text(
        "window.WC=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )

    blocks = []
    for th in content.THEMES:
        rows = "\n".join(
            '        <li><b>%s</b> — %s</li>' % (html.escape(i["t"]), html.escape(i["d"]))
            for i in th["items"]
        )
        blocks.append(
            '      <section class="cand-group" id="cand-%s">\n'
            '        <h3>%s %s <span>%d강 후보</span></h3>\n'
            '        <ul class="cand-list">\n%s\n        </ul>\n'
            '      </section>'
            % (th["id"], th["emoji"], html.escape(th["label"]), len(th["items"]), rows)
        )
    block = "\n".join(blocks)

    for name in ("index.html", "privacy/index.html", "terms/index.html"):
        path = ROOT / name
        if not path.exists():
            continue
        doc = path.read_text(encoding="utf-8")
        start, end = "<!--THEMES_START-->", "<!--THEMES_END-->"
        if start in doc and end in doc:
            head, rest = doc.split(start, 1)
            _, tail = rest.split(end, 1)
            doc = head + start + "\n" + block + "\n" + end + tail
        total = sum(len(t["items"]) for t in content.THEMES)
        doc = doc.replace("{{TOTAL_CANDIDATES}}", str(total))
        doc = doc.replace("{{THEME_COUNT}}", str(len(content.THEMES)))
        path.write_text(doc, encoding="utf-8")

    print("themes:", ", ".join("%s=%d" % (t["id"], len(t["items"])) for t in content.THEMES))
    print("total candidates:", sum(len(t["items"]) for t in content.THEMES))
    print("wrote data.js, index.html")


if __name__ == "__main__":
    build()
