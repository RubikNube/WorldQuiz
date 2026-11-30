"""Generate water profiles and map layers from committed Natural Earth snapshots."""
import html
import json
import math


def polygons(geometry):
    return geometry['coordinates'] if geometry['type'] == 'MultiPolygon' else [geometry['coordinates']]


def interior_anchor(polys):
    """Pick a midpoint of a wide interior scanline, respecting islands/holes."""
    best = None
    for poly in polys:
        ys = [p[1] for p in poly[0]]
        for fraction in (.5, .4, .6, .3, .7):
            y = min(ys) + (max(ys) - min(ys)) * fraction
            intersections = []
            for ring in poly:
                for a, b in zip(ring, ring[1:] + ring[:1]):
                    if (a[1] > y) != (b[1] > y):
                        intersections.append(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]))
            intersections.sort()
            for left, right in zip(intersections[::2], intersections[1::2]):
                if best is None or right - left > best[0]:
                    best = (right - left, [(left + right) / 2, y])
    assert best is not None, 'No interior water anchor'
    return best[1]


def geographic_area(polys):
    """Spherical area in square radians, used only for stable overlay ordering."""
    def ring_area(ring):
        return abs(sum(math.radians(b[0] - a[0]) *
                       (math.sin(math.radians(a[1])) + math.sin(math.radians(b[1])))
                       for a, b in zip(ring, ring[1:] + ring[:1]))) / 2
    return sum(ring_area(poly[0]) - sum(ring_area(r) for r in poly[1:]) for poly in polys)


def project_ring(ring, project):
    result = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        # Only a polar cap may legitimately span both map edges in one ring.
        assert abs(b[0] - a[0]) < 180 or abs(a[1]) == abs(b[1]) == 90, 'Unsplit antimeridian'
        steps = max(1, math.ceil(abs(b[0] - a[0]) / 10))
        for i in range(steps):
            t = i / steps
            result.append(project(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
    return result


def water_layer(data, project, topic):
    catalog = json.loads((data / f'{topic}-catalog.json').read_text())
    snapshot = json.loads((data / f'{topic}-source.geojson').read_text())
    features = {}
    for feature in snapshot['features']:
        # A source region can have multiple features with the same ne_id.
        features.setdefault(feature['properties']['ne_id'], []).append(feature)
    profiles, groups = [], []
    for item in catalog:
        primary = [poly for identifier in item['sourceFeatureIds']
                   for feature in features[identifier] for poly in polygons(feature['geometry'])]
        coverage = [[poly for feature in features[identifier] for poly in polygons(feature['geometry'])]
                    for identifier in item.get('coverageFeatureIds', [])]
        geographic = primary + [poly for region in coverage for poly in region]
        projected = [[project_ring(ring, project) for ring in poly] for poly in geographic]
        points = [p for poly in projected for ring in poly for p in ring]
        left, top = [min(p[k] for p in points) for k in (0, 1)]
        right, bottom = [max(p[k] for p in points) for k in (0, 1)]
        coordinates = item.get('coordinates') or interior_anchor(geographic)
        anchor = project(*coordinates)
        profile = {**item, 'coordinates': coordinates, 'anchor': anchor,
                   'bounds': {'x': left, 'y': top, 'width': right-left, 'height': bottom-top}}
        profiles.append(profile)
        def area_path(polys):
            path = ''.join('M' + 'L'.join(f'{x},{y}' for x, y in ring) + 'Z'
                           for poly in polys for ring in poly)
            return f'<path class="water-area" fill-rule="evenodd" d="{path}"/>'

        # Draw supplemental regions independently: overlapping regions belong to
        # the same answer and must form a union, rather than cancel with evenodd.
        paths = area_path(projected[:len(primary)])
        offset = len(primary)
        for region in coverage:
            paths += area_path(projected[offset:offset + len(region)])
            offset += len(region)
        name = html.escape(item['name'], quote=True)
        marker = (f'<circle class="lake-hit" cx="{anchor[0]}" cy="{anchor[1]}" r="12"/>'
                  f'<circle class="lake-dot" cx="{anchor[0]}" cy="{anchor[1]}" r="3.5"/>') if topic == 'lake' else ''
        group = (f'<g class="water {topic}" data-{topic}="{item["code"]}" role="button" tabindex="-1" '
                 f'aria-label="{name}" data-anchor-x="{anchor[0]}" data-anchor-y="{anchor[1]}">'
                 f'{paths}{marker}</g>')
        # Oceans first; smaller seas above larger ones; code breaks area ties.
        groups.append((0 if item['kind'] == 'ocean' else 1, -geographic_area(geographic), item['code'], group))
    (data / f'{topic}.json').write_text(json.dumps(profiles, ensure_ascii=False, indent=2) + '\n')
    return f'<g id="{topic}Layer" hidden="hidden">\n' + '\n'.join(g[3] for g in sorted(groups)) + '\n</g>'
