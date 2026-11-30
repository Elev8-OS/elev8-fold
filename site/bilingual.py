#!/usr/bin/env python3
"""Elev8 Fold (instance): merge a German and an English pages file into one bilingual pages file.

Usage: python3 site/bilingual.py .work/pages.html .work/pages_en.html > .work/pages_bi.html

Both files hold the same page sections (same ids, same order). Each section of the output wraps the German
content in <div class="l-de"> and the English content in <div class="l-en">; site/issue_template.html shows
one of them via the DE/EN switch. On the back page, the line holding only <!-- REPLY --> stays outside both
blocks (the reply box exists once). In the English file, a line holding only <!--SRC--> is replaced with the
German file's <ul class="src"> list, so the sources are written once.
"""
import re
import sys

SEC = re.compile(r'(<section class="([^"]*)" id="(p\d+)">)(.*?)(</section>)', re.S)


def sections(text):
    return [(m.group(1), m.group(3), m.group(4)) for m in SEC.finditer(text)]


def main(de_path, en_path):
    de, en = open(de_path, encoding="utf-8").read(), open(en_path, encoding="utf-8").read()
    ds, es = sections(de), sections(en)
    if [s[1] for s in ds] != [s[1] for s in es]:
        sys.exit("page ids differ: %s vs %s" % ([s[1] for s in ds], [s[1] for s in es]))
    out = []
    for (open_tag, pid, dbody), (_, _, ebody) in zip(ds, es):
        if "<!--SRC-->" in ebody:
            m = re.search(r'<ul class="src">.*?</ul>', dbody, re.S)
            ebody = ebody.replace("<!--SRC-->", m.group(0) if m else "")
        if "<!-- REPLY -->" in dbody:
            da, db = dbody.split("<!-- REPLY -->", 1)
            ea, eb = ebody.split("<!-- REPLY -->", 1) if "<!-- REPLY -->" in ebody else (ebody, "")
            body = ('\n<div class="l-de">%s</div><div class="l-en">%s</div>\n<!-- REPLY -->\n'
                    '<div class="l-de">%s</div><div class="l-en">%s</div>\n' % (da, ea, db, eb))
        else:
            body = '\n<div class="l-de">%s</div><div class="l-en">%s</div>\n' % (dbody, ebody)
        out.append("  %s%s</section>\n" % (open_tag, body))
    sys.stdout.write("\n".join(out))


if __name__ == "__main__":
    main(*sys.argv[1:3])
