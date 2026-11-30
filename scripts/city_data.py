"""Project the curated Natural Earth city snapshot without network access."""
import html
import json


def city_layer(data, project):
    catalog = json.loads((data / 'cities-catalog.json').read_text())
    profiles, markers = [], []
    for city in catalog:
        x, y = project(*city['coordinates'])
        profiles.append({**city, 'anchor': [x, y]})
        name = html.escape(city['name'], quote=True)
        markers.append(
            f'<g class="city" data-city="{city["code"]}" '
            f'role="button" tabindex="-1" aria-label="{name}" '
            f'data-anchor-x="{x}" data-anchor-y="{y}" transform="translate({x} {y})">'
            '<circle class="city-hit" r="12"/>'
            '<circle class="city-dot" r="4"/></g>')
    (data / 'cities.json').write_text(json.dumps(profiles, ensure_ascii=False, indent=2) + '\n')
    return '<g id="citiesLayer" hidden="hidden">\n' + '\n'.join(markers) + '\n</g>'
