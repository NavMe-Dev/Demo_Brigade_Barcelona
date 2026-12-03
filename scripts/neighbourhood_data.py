"""OpenStreetMap POI ingestion for the HMDA Plot 20 discovery map."""
import json
import math
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DIST = Path(__file__).resolve().parents[1] / 'dist'
LOCATION = json.loads((DIST / 'data/location.json').read_text())
RULES = {
    'essentials': {'amenity': 'hospital clinic pharmacy school college university kindergarten childcare'},
    'lifestyle': {'amenity': 'restaurant cafe cinema', 'shop': 'mall supermarket'},
    'recreation': {'leisure': 'park garden sports_centre fitness_centre golf_course stadium track'},
    'connectivity': {'railway': 'station halt', 'aeroway': 'aerodrome', 'highway': 'bus_stop motorway_junction'},
    'work': {'office': 'coworking company', 'landuse': 'commercial'},
    'culture': {'tourism': 'attraction museum', 'amenity': 'community_centre place_of_worship'},
}

def distance(a, b):
    lon1, lat1, lon2, lat2 = map(math.radians, [*a, *b])
    h = math.sin((lat2-lat1)/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin((lon2-lon1)/2)**2
    return 12742.0176 * math.asin(math.sqrt(min(1, h)))

def request_json(url, data=None, headers=None, timeout=18):
    request = Request(url, data=data, headers={
        'User-Agent': os.getenv('NEIGHBOURHOOD_USER_AGENT') or 'NavMe-Brigade-Barcelona/1.0',
        **(headers or {}),
    })
    with urlopen(request, timeout=timeout) as response:
        return json.loads(response.read(24_000_000))

def fetch_pois(center, radius, categories):
    lon, lat = center
    around = f'around:{int(radius * 1000)},{lat},{lon}'
    clauses = ''.join(
        f'nwr({around})["name"]["{key}"~"^({"|".join(values.split())})$"];'
        for category in categories for key, values in RULES[category].items()
    )
    query = f'[out:json][timeout:35];({clauses});out center;'
    endpoint = os.getenv('NEIGHBOURHOOD_OVERPASS_URL') or 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
    payload = request_json(endpoint + '?' + urlencode({'data': query}), timeout=45)
    if payload.get('remark'):
        raise OSError('Overpass did not return a complete response.')
    return normalize(payload, center, radius)

def normalize(payload, center, radius):
    updated = payload.get('osm3s', {}).get('timestamp_osm_base') or datetime.now(timezone.utc).isoformat()
    results = []
    ids = set()
    names = {}
    for entry in sorted(payload['elements'], key=lambda item: item['type'] == 'node'):
        tags = entry.get('tags', {})
        name = (tags.get('name:en') or tags.get('name') or '').strip()
        coords = entry.get('center', entry)
        if not name or 'lon' not in coords or 'lat' not in coords:
            continue
        point = [coords['lon'], coords['lat']]
        km = distance(center, point)
        if km > radius:
            continue
        provider_id = f"{entry['type']}/{entry['id']}"
        if provider_id in ids:
            continue
        for category, rules in RULES.items():
            kind = next((tags[key] for key, values in rules.items() if tags.get(key) in values.split()), None)
            if not kind:
                continue
            if kind == 'station' and (tags.get('station') == 'subway' or tags.get('subway') == 'yes'):
                kind = 'metro'
            name_key = (category, ''.join(c for c in name.casefold() if c.isalnum()))
            if any(distance(point, old) < 0.085 for old in names.get(name_key, [])):
                break
            names.setdefault(name_key, []).append(point)
            ids.add(provider_id)
            results.append({
                'id': f'osm:{provider_id}', 'providerId': provider_id, 'name': name, 'category': category,
                'kind': kind, 'point': point, 'source': 'OpenStreetMap', 'verifiedAt': updated,
                'status': 'Provider mapped', 'coordinateType': 'Mapped point' if entry['type'] == 'node' else 'Mapped feature centre',
                'sourceUrl': f'https://www.openstreetmap.org/{provider_id}',
                'address': ', '.join(filter(None, [tags.get('addr:housenumber'), tags.get('addr:street'),
                    tags.get('addr:suburb'), tags.get('addr:city'), tags.get('addr:postcode')])),
                'website': tags.get('contact:website') or tags.get('website'),
                'phone': tags.get('contact:phone') or tags.get('phone'),
            })
            break
    results.sort(key=lambda row: (distance(center, row['point']), row['name']))
    return {'updatedAt': updated, 'origin': center, 'radius': radius, 'places': results}

if __name__ == '__main__':
    origin = LOCATION['projectCenter']
    data = normalize(json.loads(Path(sys.argv[1]).read_text()), origin, 20) if len(sys.argv) > 1 else fetch_pois(origin, 20, RULES)
    (DIST / 'data/neighbourhood.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f"Prepared {len(data['places'])} sourced destinations.")
