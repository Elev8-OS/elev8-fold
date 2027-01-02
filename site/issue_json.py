#!/usr/bin/env python3
"""Elev8 Fold (instance): turn a finished pages file into structured issue data for the website (web/).

Usage:
  python3 site/issue_json.py .work/pages.html --date 2026-11-30 --merge issues/2026-11-30.json
      -> rewrites issues/<date>.json: keeps number/score fields already there, adds structured
         stat {num,text}, paragraphs, markets, theses, letter and source links (web/ renders these)
  python3 site/issue_json.py .work/pages_en.html --date 2026-11-30 --lang en > issues/2026-11-30.en.json

Pages markup is the issue template's (section.page, .kicker, h2, .deck, .stat, p, p.mem, .read, ul.briefs,
ul.theses, ul.src). Story pages are all pages between the cover and the In brief page.
"""
import argparse
import html
import json
import re
import sys

SEC = re.compile(r'<section class="([^"]*)" id="(p\d+)">(.*?)</section>', re.S)
BRIEF_KICKERS = {"kurz notiert", "in brief"}
MARKET_KICKERS = {"märkte und ausblick", "markets and outlook"}
BACK_KICKERS = {"rückseite", "back page"}


def text(fragment):
    fragment = re.sub(r"<br\s*/?>", "\n", fragment or "")
    return html.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def first(pattern, body, group=1):
    m = re.search(pattern, body, re.S)
    return text(m.group(group)) if m else ""


def stat(body):
    m = re.search(r'<div class="stat"><div class="num">(.*?)</div><span>(.*?)</span></div>', body, re.S)
    return {"num": text(m.group(1)), "text": text(m.group(2))} if m else None


def paragraphs(body):
    body = re.sub(r'<div class="read">.*?</div>\s*</div>|<div class="read">.*?</p></div>', "", body, flags=re.S)
    body = re.sub(r'<ul class="briefs">.*?</ul>', "", body, flags=re.S)
    return [text(p) for p in re.findall(r"<p>(.*?)</p>", body, re.S) if text(p)]


def items(ul):
    out = []
    for li in re.findall(r"<li>(.*?)</li>", ul, re.S):
        out.append({"kicker": first(r'class="bk">(.*?)</span>', li), "headline": first(r'class="bh">(.*?)</span>', li),
                    "text": first(r"<p>(.*?)</p>", li),
                    "sources": [s.strip() for s in first(r'class="bs">(.*?)</span>', li).split(" · ") if s.strip()]})
    return out


def parse(pages):
    secs = SEC.findall(pages)
    out = {"stories": [], "in_brief": [], "markets": None, "theses": [], "letter": "", "links": []}
    for cls, pid, body in secs:
        kicker = first(r'<div class="kicker"[^>]*>(.*?)</div>', body)
        k = kicker.lower()
        if "cover" in cls:
            out["cover_date"] = first(r'<div class="dateline"><span>(.*?)</span>', body)
            continue
        if k in BRIEF_KICKERS:
            out["in_brief"] = items(first_raw(r'<ul class="briefs">(.*?)</ul>', body))
            continue
        if k in MARKET_KICKERS:
            radar_part = body.split('<ul class="briefs">', 1)
            out["markets"] = {"kicker": kicker, "headline": first(r"<h2>(.*?)</h2>", body),
                              "deck": first(r'<p class="deck">(.*?)</p>', body), "stat": stat(body),
                              "paragraphs": paragraphs(radar_part[0]),
                              "outlook": first(r'<div class="read"><b>[^<]*</b><p>(.*?)</p></div>', body),
                              "radar_title": first(r'<div class="kicker"[^>]*>([^<]*(?:Radar|radar)[^<]*)</div>', body),
                              "radar": items(first_raw(r'<ul class="briefs">(.*?)</ul>', body)),
                              "sources": [s.strip() for s in first(r'<div class="folio"><span>(.*?)</span>', body).split(" · ")]}
            continue
        if k in BACK_KICKERS:
            out["letter"] = first(r"</h2>\s*<p>(.*?)</p>", body)
            for li in re.findall(r"<li>(.*?)</li>", first_raw(r'<ul class="theses">(.*?)</ul>', body), re.S):
                p = first(r'class="tp">(.*?)</span>', li)
                m = re.match(r"(\d+)\s*%\s*(\S*)", p)
                out["theses"].append({"name": first(r'class="tn">(.*?)</span>', li),
                                      "p": int(m.group(1)) / 100 if m else None, "move": m.group(2) if m else "",
                                      "why": first(r'class="tw">(.*?)</span>', li)})
            for href, label in re.findall(r'<a href="([^"]+)"[^>]*>(.*?)</a>', first_raw(r'<ul class="src">(.*?)</ul>', body), re.S):
                out["links"].append({"url": html.unescape(href), "title": text(label)})
            continue
        out["stories"].append({
            "kicker": kicker, "headline": first(r"<h2>(.*?)</h2>", body), "deck": first(r'<p class="deck">(.*?)</p>', body),
            "stat": stat(body), "paragraphs": paragraphs(body),
            "from_memory": first(r'<p class="mem"><b>[^<]*</b>(.*?)</p>', body),
            "my_read": first(r'<div class="read"><b>[^<]*</b><p>(.*?)</p></div>', body),
            "sources": [s.strip() for s in first(r'<div class="folio"><span>(.*?)</span>', body).split(" · ") if s.strip()]})
    return out


def first_raw(pattern, body):
    m = re.search(pattern, body, re.S)
    return m.group(1) if m else ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pages")
    ap.add_argument("--date", required=True)
    ap.add_argument("--lang", default="de")
    ap.add_argument("--merge", help="existing issues/<date>.json to update in place")
    a = ap.parse_args()
    data = parse(open(a.pages, encoding="utf-8").read())
    data.update({"date": a.date, "lang": a.lang})
    if a.merge:
        old = json.load(open(a.merge, encoding="utf-8"))
        for i, s in enumerate(data["stories"]):
            if i < len(old.get("stories", [])):
                s["score"] = old["stories"][i].get("score")
                s["body"] = "\n\n".join(s["paragraphs"])
                # keep fields the pages don't carry (e.g. desk, sources list from the run)
                for k, v in old["stories"][i].items():
                    if k not in s or s[k] in (None, [], ""):
                        s[k] = v
        for s in data["stories"]:
            if isinstance(s.get("stat"), dict):
                s["stat_text"] = s["stat"]["num"] + " " + s["stat"]["text"]
        # the pages don't carry a brief's short and page (the widget needs them): keep them from the run's file
        old_briefs = {b.get("headline"): b for b in old.get("in_brief", [])}
        for b in data["in_brief"]:
            b.update({k: v for k, v in old_briefs.get(b["headline"], {}).items() if k not in b})
        old_theses = {t.get("name"): t for t in old.get("theses", [])}
        for t in data["theses"]:
            t.update({k: v for k, v in old_theses.get(t["name"], {}).items() if k not in t})
        old.update({k: v for k, v in data.items() if v not in (None, [], "")})
        json.dump(old, open(a.merge, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(a.merge)
    else:
        json.dump(data, sys.stdout, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
