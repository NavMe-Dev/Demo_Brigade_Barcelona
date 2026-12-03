"""Same-origin neighbourhood endpoints. SQLite stores curation and consented events."""
import base64
import binascii
import hashlib
import hmac
import json
import math
import os
import re
import sqlite3
import threading
import time
import uuid
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from neighbourhood_data import DIST, LOCATION, RULES, distance, fetch_pois, request_json

PARCEL = json.loads((DIST / LOCATION['boundary']).read_text())['geometry']['coordinates'][0]

PROFILES = {'Driving': 'driving-car', 'Walking': 'foot-walking', 'Cycling': 'cycling-regular'}
EVENTS = set('neighbourhood_opened neighbourhood_map_explored poi_category_selected poi_selected poi_details_viewed poi_route_previewed travel_mode_selected distance_ring_selected neighbourhood_quest_started neighbourhood_quest_completed featured_destination_viewed destination_saved destination_shared neighbourhood_enquiry_opened neighbourhood_enquiry_draft_prepared'.split())
LOCK = threading.Lock()
ROUTES = OrderedDict()
ROUTE_SLOTS = threading.BoundedSemaphore(3)
ROUTE_TIMES = {}
LAST_REFRESH = 0

def now():
    return datetime.now(timezone.utc).isoformat()

def database():
    path = Path(os.getenv('NEIGHBOURHOOD_DB') or Path(__file__).resolve().parents[1] / 'build/neighbourhood.sqlite3')
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=10)
    db.execute('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    db.execute('CREATE TABLE IF NOT EXISTS events (created TEXT, event TEXT, visitor TEXT, session TEXT, property TEXT, details TEXT)')
    db.execute('CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL)')
    return db

def load(db, key, fallback):
    row = db.execute('SELECT value FROM settings WHERE key=?', (key,)).fetchone()
    return json.loads(row[0]) if row else fallback

def save(db, key, value):
    db.execute('INSERT OR REPLACE INTO settings VALUES (?, ?)', (key, json.dumps(value)))

def seed():
    path = DIST / 'data/neighbourhood.json'
    return json.loads(path.read_text()) if path.exists() else {'places': [], 'updatedAt': None, 'origin': LOCATION['projectCenter'], 'radius': 20}

def catalog(db, admin=False):
    settings = load(db, 'config', {'origin': LOCATION['projectCenter'], 'radius': 20, 'categories': list(RULES), 'journeys': []})
    data = load(db, 'catalog', None) or seed()
    editorial = json.loads((DIST / 'data/neighbourhood-featured.json').read_text())
    overlays = load(db, 'overlays', {})
    places = {p['id']: {**p, **editorial.get(p['id'], {})} for p in data['places']}
    for key, overlay in overlays.items():
        if key in places or key.startswith('manual:'):
            places[key] = {**places.get(key, {}), **overlay}
    result = [p for p in places.values() if admin or (
        not p.get('hidden') and p['category'] in settings['categories']
        and distance(settings['origin'], p['point']) <= settings['radius'])]
    return {**settings, 'places': result, 'updatedAt': data['updatedAt'], 'coverage': data.get('coverage'), 'routeModes': list(PROFILES) if os.getenv('ORS_API_KEY') else []}

def coordinates(value):
    if not isinstance(value, list) or len(value) != 2 or not all(type(v) in (float, int) and math.isfinite(v) for v in value):
        raise ValueError('Enter valid longitude and latitude.')
    if abs(value[0]) > 180 or abs(value[1]) > 90:
        raise ValueError('Coordinates exceed geographic bounds.')
    return value

def within_parcel(point):
    x, y = point
    inside = False
    for (x1, y1), (x2, y2) in zip(PARCEL, PARCEL[1:]):
        if (y1 > y) != (y2 > y) and x < (x2-x1)*(y-y1)/(y2-y1) + x1:
            inside = not inside
    return inside

def route(data, place, mode, client):
    key = (tuple(data['origin']), tuple(place['point']), mode)
    timestamp = time.monotonic()
    bucket = int(timestamp // 60)
    with LOCK:
        if key in ROUTES and timestamp - ROUTES[key][0] < 86400:
            ROUTES.move_to_end(key)
            return ROUTES[key][1]
        for identity in list(ROUTE_TIMES):
            if ROUTE_TIMES[identity][0] != bucket:
                del ROUTE_TIMES[identity]
        for identity, limit in ((client, 12), ('global', 30)):
            if ROUTE_TIMES.get(identity, (bucket, 0))[1] >= limit:
                raise ValueError('Routing is busy. Try again in a minute.')
        for identity in (client, 'global'):
            ROUTE_TIMES[identity] = (bucket, ROUTE_TIMES.get(identity, (bucket, 0))[1] + 1)
    if not ROUTE_SLOTS.acquire(blocking=False):
        raise ValueError('Routing is busy. Try again shortly.')
    try:
        response = request_json('https://api.openrouteservice.org/v2/directions/' + PROFILES[mode] + '/geojson',
            json.dumps({'coordinates': [data['origin'], place['point']]}).encode(),
            {'Content-Type': 'application/json', 'Authorization': os.environ['ORS_API_KEY']})
        feature = response['features'][0]
        summary = feature['properties']['summary']
        geometry = feature['geometry']
        if geometry['type'] != 'LineString' or len(geometry['coordinates']) < 2 or not all(
            isinstance(summary[k], (int, float)) and math.isfinite(summary[k]) and summary[k] >= 0 for k in ('distance', 'duration')
        ):
            raise OSError('Invalid route response.')
        result = {**summary, 'geometry': geometry, 'estimatedAt': now(), 'source': 'openrouteservice'}
        with LOCK:
            ROUTES[key] = (timestamp, result)
            ROUTES.move_to_end(key)
            while len(ROUTES) > 512:
                ROUTES.popitem(last=False)
        return result
    finally:
        ROUTE_SLOTS.release()

def update(db, body):
    global LAST_REFRESH
    action = body.get('action')
    if action == 'refresh':
        data = catalog(db, True)
        with LOCK:
            if time.monotonic() - LAST_REFRESH < 120 and LAST_REFRESH:
                raise ValueError('Wait two minutes between provider refresh attempts.')
            LAST_REFRESH = time.monotonic()
        fetched = fetch_pois(data['origin'], data['radius'], data['categories'])
        if not fetched['places']:
            raise ValueError('Provider returned no named destinations. The existing catalogue has been retained.')
        save(db, 'catalog', fetched)
    elif action == 'settings':
        origin = coordinates(body['origin'])
        if not within_parcel(origin):
            raise ValueError('Use a verified point inside the published HMDA Plot 20 boundary.')
        radius = float(body['radius'])
        categories = list(dict.fromkeys(body['categories']))
        if radius not in (1, 3, 5, 10, 20) or not categories or set(categories) - RULES.keys():
            raise ValueError('Choose a supported radius and at least one category.')
        previous = load(db, 'catalog', None) or seed()
        if origin != previous['origin'] and body.get('verified') is not True:
            raise ValueError('Confirm the location against the published parcel.')
        journeys = [str(value)[:60] for value in body.get('journeys', [])[:5]]
        disabled = sorted({i for i in body.get('disabledMissions', []) if type(i) is int and 0 <= i < 5})
        save(db, 'config', {'origin': origin, 'radius': radius, 'categories': categories, 'journeys': journeys, 'disabledMissions': disabled})
    elif action == 'place':
        db.execute('BEGIN IMMEDIATE')
        places = catalog(db, True)['places']
        key = body.get('id')
        place = next((p for p in places if p['id'] == key), None)
        if key and not place:
            raise ValueError('Choose an existing destination.')
        overlays = load(db, 'overlays', {})
        key = key or 'manual:' + str(uuid.uuid4())
        row = dict(overlays.get(key, {}))
        if key.startswith('manual:'):
            if body.get('verified') is not True:
                raise ValueError('Confirm the manual destination against its source.')
            point = coordinates(body['point'])
            if distance(LOCATION['projectCenter'], point) > 20.5 or body.get('category') not in RULES:
                raise ValueError('Choose a valid category and a point within 20.5 km of Plot 20.')
            source = str(body.get('sourceUrl', ''))
            if urlsplit(source).scheme != 'https' or not urlsplit(source).hostname:
                raise ValueError('Supply an HTTPS source for the manual destination.')
            name = str(body.get('name', '')).strip()[:160]
            if not name:
                raise ValueError('Enter a destination name.')
            if any(p['id'] != key and p['name'].casefold() == name.casefold() and distance(p['point'], point) < .085 for p in places):
                raise ValueError('A nearby destination already has this name.')
            row.update(id=key, name=name, category=body['category'], kind=str(body.get('kind') or 'destination')[:50],
                point=point, source='Admin curated', sourceUrl=source, status='Admin verified', verifiedAt=now(),
                address=str(body.get('address', ''))[:260])
        for field in ('description', 'residentValue', 'label'):
            row[field] = str(body.get(field, ''))[:500]
        for field in ('hidden', 'featured', 'priority'):
            row[field] = body.get(field) is True
        image = str(body.get('image', ''))
        upload = body.get('upload')
        if upload:
            if body.get('imageApproved') is not True:
                raise ValueError('Confirm usage rights for the uploaded image.')
            header, _, encoded = upload.partition(',')
            try:
                binary = base64.b64decode(encoded, validate=True)
            except binascii.Error:
                raise ValueError('The uploaded image is invalid.')
            signatures = {
                'data:image/jpeg;base64': ('image/jpeg', binary.startswith(b'\xff\xd8\xff')),
                'data:image/png;base64': ('image/png', binary.startswith(b'\x89PNG\r\n\x1a\n')),
                'data:image/webp;base64': ('image/webp', binary.startswith(b'RIFF') and binary[8:12] == b'WEBP'),
            }
            mime, valid = signatures.get(header, ('', False))
            if not valid or len(binary) > 1_500_000:
                raise ValueError('Choose a JPEG, PNG or WebP under 1.5 MB.')
            image_id = hashlib.sha256(binary).hexdigest()
            db.execute('INSERT OR IGNORE INTO images VALUES (?,?,?)', (image_id, mime, binary))
            image = '/api/neighbourhood/image/' + image_id
        original_editorial = image and place and image == place.get('image') and image.startswith('../neighbourhood/')
        hosted = image.startswith('/api/neighbourhood/image/') and db.execute(
            'SELECT 1 FROM images WHERE id=?', (image.rsplit('/', 1)[-1],)).fetchone()
        if image and (not (hosted or original_editorial) and (urlsplit(image).scheme != 'https' or not urlsplit(image).hostname) or body.get('imageApproved') is not True):
            raise ValueError('Supply an approved HTTPS image URL and confirm its usage rights.')
        if not original_editorial:
            row['imageSource'] = ''
        row['image'] = image[:1500]
        row['imageCredit'] = str(body.get('imageCredit', ''))[:180]
        if image and not row['imageCredit'].strip():
            raise ValueError('Enter the image source or credit.')
        if body.get('verified') is True:
            row.update(verifiedAt=now(), status='Admin verified')
        overlays[key] = row
        save(db, 'overlays', overlays)
    else:
        raise ValueError('Unknown admin action.')

def respond(handler, code, data):
    payload = json.dumps(data, ensure_ascii=False).encode()
    handler.send_response(code)
    handler.send_header('Content-Type', 'application/json; charset=utf-8')
    handler.send_header('Cache-Control', 'no-store')
    handler.send_header('X-Content-Type-Options', 'nosniff')
    handler.send_header('Content-Length', str(len(payload)))
    handler.end_headers()
    handler.wfile.write(payload)

def dispatch(handler, method):
    url = urlsplit(handler.path)
    prefix = '/api/neighbourhood/'
    if not url.path.startswith(prefix):
        return False
    action = url.path[len(prefix):]
    if action == 'admin':
        secret = os.getenv('NEIGHBOURHOOD_ADMIN_TOKEN', '')
        submitted = handler.headers.get('Authorization', '').removeprefix('Bearer ')
        if not secret or not hmac.compare_digest(secret.encode(), submitted.encode()):
            respond(handler, 401, {'error': 'Admin access is unavailable or the token is incorrect.'})
            return True
    try:
        if method == 'POST':
            size = int(handler.headers.get('Content-Length', 0))
            limit = 2_050_000 if action == 'admin' else 8192
            if not 0 < size <= limit or handler.headers.get_content_type() != 'application/json':
                raise ValueError('Invalid JSON request size or content type.')
            body = json.loads(handler.rfile.read(size))
            if not isinstance(body, dict):
                raise ValueError('Expected a JSON object.')
        db = database()
        try:
            with db:
                if action.startswith('image/') and method == 'GET':
                    identity = action.removeprefix('image/')
                    image = db.execute('SELECT mime, data FROM images WHERE id=?', (identity,)).fetchone()
                    if not image or not any(p.get('image') == url.path for p in catalog(db)['places']):
                        respond(handler, 404, {'error': 'Image unavailable.'})
                        return True
                    mime, binary = image
                    handler.send_response(200)
                    handler.send_header('Content-Type', mime)
                    handler.send_header('X-Content-Type-Options', 'nosniff')
                    handler.send_header('Cache-Control', 'public, max-age=3600')
                    handler.send_header('Content-Length', str(len(binary)))
                    handler.end_headers()
                    handler.wfile.write(binary)
                    return True
                if action == 'catalog' and method == 'GET':
                    result = catalog(db)
                elif action == 'admin':
                    if method == 'POST':
                        update(db, body)
                    result = catalog(db, True)
                    result['analytics'] = db.execute("""
                        SELECT event, CASE WHEN event='poi_route_previewed' THEN
                            coalesce(json_extract(details,'$.poiId'), '') || ' · ' || coalesce(json_extract(details,'$.mode'), '')
                            ELSE coalesce(json_extract(details,'$.poiId'), json_extract(details,'$.category'),
                            json_extract(details,'$.distanceBand'), json_extract(details,'$.mode'), '') END, count(*)
                        FROM events GROUP BY 1,2 ORDER BY 3 DESC LIMIT 100
                    """).fetchall()
                    result['interests'] = db.execute("""
                        SELECT sum(json_extract(details,'$.kind') IN ('school','hospital','park')),
                            sum(json_extract(details,'$.category')='lifestyle')
                        FROM events WHERE event='poi_details_viewed'
                    """).fetchone()
                    result['regions'] = db.execute("""
                        SELECT json_extract(details,'$.localeRegion'), json_extract(details,'$.category'), count(*)
                        FROM events WHERE event='poi_details_viewed' AND json_extract(details,'$.localeRegion') IS NOT NULL
                            AND json_extract(details,'$.category') IS NOT NULL
                        GROUP BY 1,2 HAVING count(DISTINCT visitor) >= 5 ORDER BY 3 DESC LIMIT 30
                    """).fetchall()
                    result['funnel'] = db.execute("""
                        SELECT count(*), sum(opened_enquiry), sum(draft)
                        FROM (SELECT visitor, session, max(event='neighbourhood_enquiry_opened') opened_enquiry,
                            max(event='neighbourhood_enquiry_draft_prepared') draft
                            FROM events GROUP BY visitor,session HAVING max(event='neighbourhood_opened')=1)
                    """).fetchone()
                elif action == 'route' and method == 'GET':
                    query = parse_qs(url.query)
                    data = catalog(db)
                    mode = query.get('mode', [''])[0]
                    place = next((p for p in data['places'] if p['id'] == query.get('id', [''])[0]), None)
                    if not place or mode not in data['routeModes']:
                        respond(handler, 404, {'error': 'Route information is unavailable.'})
                        return True
                    result = route(data, place, mode, handler.client_address[0])
                elif action == 'event' and method == 'POST':
                    if body.get('consent') is not True or body.get('event') not in EVENTS:
                        raise ValueError('An allowed event and analytics consent are required.')
                    visitor = str(uuid.UUID(body['visitor']))
                    session = str(uuid.UUID(body['session']))
                    client = handler.client_address[0]
                    bucket = int(time.monotonic() // 60)
                    identity = 'events:' + client
                    with LOCK:
                        for item in list(ROUTE_TIMES):
                            if ROUTE_TIMES[item][0] != bucket:
                                del ROUTE_TIMES[item]
                        count = ROUTE_TIMES.get(identity, (bucket, 0))[1]
                        if count >= 180 or ROUTE_TIMES.get('events:global', (bucket, 0))[1] >= 2400:
                            respond(handler, 429, {'error': 'Event rate limit reached.'})
                            return True
                        ROUTE_TIMES[identity] = (bucket, count + 1)
                        ROUTE_TIMES['events:global'] = (bucket, ROUTE_TIMES.get('events:global', (bucket, 0))[1] + 1)
                    details = {k: str(body[k])[:100] for k in ('poiId', 'category', 'kind', 'distanceBand', 'mode', 'journey', 'durationMs') if k in body}
                    region = str(body.get('localeRegion', ''))
                    if re.fullmatch(r'[A-Z]{2}', region):
                        details['localeRegion'] = region
                    db.execute('INSERT INTO events VALUES (?,?,?,?,?,?)', (now(), body['event'], visitor, session, LOCATION['id'], json.dumps(details)))
                    result = {'saved': True}
                else:
                    respond(handler, 404, {'error': 'Unknown neighbourhood endpoint.'})
                    return True
        finally:
            db.close()
        respond(handler, 200, result)
    except (ValueError, KeyError, TypeError) as error:
        respond(handler, 400, {'error': str(error) if action == 'admin' else 'Neighbourhood data is unavailable for this request.'})
    except (OSError, sqlite3.Error, IndexError):
        respond(handler, 503, {'error': 'The neighbourhood service is temporarily unavailable.'})
    return True
