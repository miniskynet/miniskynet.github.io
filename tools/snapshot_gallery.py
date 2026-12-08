"""Refresh the saved backup copies of the selected photos (photography/fallback/).

The photo page normally loads photos live from Instagram. If that fails, it uses
these saved copies instead. Run this after changing SELECTED / SELECTED_MOBILE in
photography/index.html, so the backup matches the selection.

Usage (from the repository folder, needs Python 3, no extra packages):
    python tools/snapshot_gallery.py
Then commit the changed files in photography/fallback/.
"""
import json, os, re, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "photography", "fallback")
API = "https://desira-instagram-gallery.desirasenal.workers.dev/api/gallery"

html = open(os.path.join(ROOT, "photography", "index.html"), encoding="utf-8").read()

def ids(name):
    block = re.search(r"const %s = \[(.*?)\];" % name, html, re.S).group(1)
    return re.findall(r'"(\d+)"', block)

wanted = ids("SELECTED") + ids("SELECTED_MOBILE")
request = urllib.request.Request(API, headers={"User-Agent": "Mozilla/5.0",
                                               "Origin": "https://miniskynet.github.io"})
feed = json.load(urllib.request.urlopen(request, timeout=60))
by_id = {str(item["id"]): item for item in feed["items"]}

os.makedirs(OUT, exist_ok=True)
items = []
for media_id in wanted:
    item = by_id.get(media_id)
    if not item:
        print("Not in the Instagram feed any more, skipped:", media_id)
        continue
    source = item["mediaUrl"].replace("&amp;", "&")
    url = "https://wsrv.nl/?url=%s&w=1080&output=webp&q=80" % urllib.parse.quote(source, safe="")
    data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}),
                                  timeout=90).read()
    with open(os.path.join(OUT, media_id + ".webp"), "wb") as f:
        f.write(data)
    items.append({"id": media_id, "mediaType": "IMAGE", "mediaUrl": "fallback/%s.webp" % media_id,
                  "timestamp": item.get("timestamp"), "permalink": item.get("permalink")})

# Remove saved copies that are no longer selected.
keep = {i["id"] + ".webp" for i in items}
for name in os.listdir(OUT):
    if name.endswith(".webp") and name not in keep:
        os.remove(os.path.join(OUT, name))

with open(os.path.join(OUT, "gallery.json"), "w", encoding="utf-8", newline="\n") as f:
    json.dump({"note": "Saved copies of the selected photos. Used only if the Instagram feed can't be loaded.",
               "items": items}, f, indent=1)
print("Saved", len(items), "photos to", OUT)
