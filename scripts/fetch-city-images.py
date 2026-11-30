"""Fetch local, credited Wikimedia Commons city photos (network needed only here)."""

import argparse
import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "cities"
CITIES = json.loads((ROOT / "assets/data/cities-catalog.json").read_text())
# Use the source snapshot's English names to discover representative city photos.
SOURCE = json.loads((ROOT / "assets/data/cities-source.geojson").read_text())
SOURCE_NAMES = {f["properties"]["NE_ID"]: f["properties"]["NAME"] for f in SOURCE["features"]}
TITLES = {city["code"]: SOURCE_NAMES[city["sourceId"]] for city in CITIES}
TITLES["city-new-york"] = "New York City"
OVERRIDE_IMAGES = {
    "city-singapore": "Skyline of Singapore from Marina Bay Sands.jpg",
    "city-dubai": "Dubai Sklyline.jpg",
    "city-amsterdam": "Amsterdam Canal Houses (52556779860).jpg",
}
ALLOWED_LICENSES = {
    "CC BY 1.0", "CC BY 2.0", "CC BY 2.5", "CC BY 3.0", "CC BY 4.0",
    "CC BY-SA 2.0", "CC BY-SA 2.5", "CC BY-SA 3.0", "CC BY-SA 4.0",
    "CC BY-SA 2.0 de", "CC BY-SA 2.1 au", "CC BY-SA 3.0 de", "Public domain", "CC0",
}


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "WorldQuiz/1.0 (educational project; Wikimedia attribution)"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code not in (429, 503) or attempt == 4:
                raise
            delay = error.headers.get("Retry-After", "")
            time.sleep(min(60, int(delay)) if delay.isdigit() else 5 * (attempt + 1))


def query(host, **params):
    return json.loads(fetch(f"https://{host}/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "format": "json", **params,
    })))["query"]


def clean(value):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", value or "")).split())


def write_metadata(records):
    (OUT / "metadata.json").write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n")
    lines = ["# Bildnachweise: Städte", "",
             "Lokal gespeicherte Vorschaubilder aus Wikimedia Commons. Die Fotos wurden ausschließlich skaliert.", ""]
    for item in records:
        license_text = f"[{item['license']}]({item['license_url']})" if item["license_url"] else item["license"]
        lines.append(f"- **{item['name']}** — {item['artist']}; {license_text}; [Originaldatei]({item['page_url']}).")
    (OUT / "ATTRIBUTION.md").write_text("\n".join(lines) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="refresh photos and credits from Commons")
    parser.add_argument("--list-images", choices=TITLES, help="search Commons photos and credits for choosing an override")
    args = parser.parse_args()
    if args.list_images:
        pages = query("commons.wikimedia.org", generator="search", gsrsearch=TITLES[args.list_images] + " filetype:bitmap",
                      gsrnamespace=6, gsrlimit=8, prop="imageinfo", iiprop="extmetadata")["pages"]
        for page in pages.values():
            if page["title"].lower().endswith((".jpg", ".jpeg")):
                meta = page.get("imageinfo", [{}])[0].get("extmetadata", {})
                print(page["title"], {key: clean(meta.get(key, {}).get("value"))
                      for key in ("LicenseShortName", "LicenseUrl", "Artist", "ImageDescription")}, flush=True)
        return
    OUT.mkdir(parents=True, exist_ok=True)
    metadata = OUT / "metadata.json"
    existing = {r["code"]: r for r in json.loads(metadata.read_text())} if metadata.exists() else {}
    records = {code: item for code, item in existing.items() if code in TITLES}
    pending = [city for city in CITIES if args.refresh or not (
        (previous := existing.get(city["code"])) and (ROOT / previous["path"]).exists()
        and previous["file"] == OVERRIDE_IMAGES.get(city["code"], previous["file"]))]
    if not pending:
        write_metadata([records[city["code"]] for city in CITIES])
        return
    # Batch API metadata requests to avoid one request per article/file.
    discover = [TITLES[city["code"]] for city in pending if city["code"] not in OVERRIDE_IMAGES]
    result = query("en.wikipedia.org", titles="|".join(discover), prop="pageimages", piprop="name", redirects=1) if discover else {}
    aliases = {item["from"]: item["to"] for field in ("normalized", "redirects") for item in result.get(field, [])}
    def canonical(title):
        seen = set()
        while title in aliases and title not in seen:
            seen.add(title)
            title = aliases[title]
        return title
    images = {page["title"]: page.get("pageimage") for page in result.get("pages", {}).values()}
    filenames = {city["code"]: OVERRIDE_IMAGES.get(city["code"]) or images.get(canonical(TITLES[city["code"]])) for city in pending}
    info_by_title = {}
    files = list(dict.fromkeys("File:" + name for name in filenames.values() if name and name.lower().endswith((".jpg", ".jpeg"))))
    for offset in range(0, len(files), 10):
        response = query("commons.wikimedia.org", titles="|".join(files[offset:offset + 10]),
                         prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=320)
        for page in response["pages"].values():
            info_by_title[page["title"].replace("_", " ")] = page.get("imageinfo", [{}])[0]
    failures = []
    for city in pending:
        code = city["code"]
        try:
            filename = filenames[code]
            if not filename or not filename.lower().endswith((".jpg", ".jpeg")):
                raise ValueError(f"Choose a JPEG photo override: {filename}")
            info = info_by_title.get(("File:" + filename).replace("_", " "), {})
            meta = info.get("extmetadata", {})
            license_name = clean(meta.get("LicenseShortName", {}).get("value"))
            artist = clean(meta.get("Artist", {}).get("value"))
            license_url = meta.get("LicenseUrl", {}).get("value", "")
            if license_name not in ALLOWED_LICENSES or not artist or not info.get("descriptionurl"):
                raise ValueError(f"Choose a credited, reusable Commons photo: {filename} ({license_name})")
            if license_name != "Public domain" and not license_url:
                raise ValueError(f"Missing license URL: {filename}")
            data = fetch(info["thumburl"])
            if not data.startswith(b"\xff\xd8") or len(data) >= 250000:
                raise ValueError(f"Expected a small JPEG thumbnail: {filename}")
            path = f"assets/cities/{code}.jpg"
            (ROOT / path).write_bytes(data)
            records[code] = {"code": code, "name": city["name"], "file": filename,
                             "path": path, "image_url": info["thumburl"], "page_url": info["descriptionurl"],
                             "artist": artist, "license": license_name, "license_url": license_url}
            print(f"{code}: {filename} ({license_name})", flush=True)
            time.sleep(1)
        except (ValueError, KeyError, urllib.error.URLError) as error:
            failures.append(f"{code}: {error}")
            print(failures[-1], flush=True)
        write_metadata([records[city["code"]] for city in CITIES if city["code"] in records])
    if failures:
        raise SystemExit("\n".join(failures))


if __name__ == "__main__":
    main()
