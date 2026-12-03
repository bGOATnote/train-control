"""Build data.json for Train Control from the MTA static subway timetable.

Inputs: gtfs_json.zip from the npm package `mta-gtfs-static` (a daily JSON copy of
the MTA's static GTFS), and optionally the MTA Subway Stations dataset as JSON from
data.ny.gov (defaults to tools/mta_stations_snapshot.txt). Daytime routes and boroughs come
from that dataset. Usage: python3 build_data.py gtfs_json.zip data.json [stations.json]
"""
import json, collections, os, sys, zipfile

MIN_TRIPS = 3      # fallback only: a route stops here at midday if at least this many weekday trains do

def load_mta(p):
    # MTA Subway Stations dataset (data.ny.gov 39hk-dx4f): {gtfs stop id: (borough, [daytime routes])}.
    # Accepts the JSON from the data.ny.gov API or tools/mta_stations_snapshot.txt.
    out = {}
    if p.endswith('.json'):
        code = {'M': 'M', 'Bk': 'K', 'Q': 'Q', 'Bx': 'X', 'SI': 'S'}
        for r in json.load(open(p)):
            out[r['gtfs_stop_id']] = (code[r['borough']], (r.get('daytime_routes') or '').split())
    else:
        rows = [l for l in open(p) if l.strip() and not l.startswith('#')][0].strip().split(';')
        for r in rows:
            sid, boro, routes = r.split(',')
            out[sid] = (boro, ['SIR'] if routes == 'SIR' else list(routes))
    return out

def load_land():
    # Borough shapes (land.json, next to index.html) to tag each station with its borough.
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'land.json')
    out = []
    for name, code, polys in json.load(open(p))['b']:
        for flat in polys:
            x, y = flat[0], flat[1]; ring = [(x, y)]
            for i in range(2, len(flat), 2):
                x += flat[i]; y += flat[i + 1]; ring.append((x, y))
            out.append((code, ring))
    return out

def borough(lon, lat, land):
    best, bd = None, 1e18
    for code, ring in land:
        inside = False
        for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
            if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
                inside = not inside
            d = (x1 - lon) ** 2 + (y1 - lat) ** 2
            if d < bd: bd, best = d, code
        if inside:
            return code
    return best   # on the shoreline edge: nearest borough

def load(z, name):
    return json.loads(z.read('gtfs_json/subway/' + name))

def secs(x):
    h, m, s = map(int, x.split(':'))
    return h * 3600 + m * 60 + s

def main(src, dst, stations=None):
    here = os.path.dirname(os.path.abspath(__file__))
    mta = load_mta(stations or os.path.join(here, 'mta_stations_snapshot.txt'))
    z = zipfile.ZipFile(src)
    trips = {t['trip_id']: t for t in load(z, 'trips.json')}
    stops = {s['stop_id']: s for s in load(z, 'stops.json')}
    routes = load(z, 'routes.json')
    feed = load(z, 'feed_info.json')[0]
    cal = load(z, 'calendar_dates.json')
    tr = load(z, 'transfers.json')
    seq = collections.defaultdict(list)
    for r in load(z, 'stop_times.json'):
        seq[r['trip_id']].append((int(r['stop_sequence']), r['stop_id'], secs(r['arrival_time'])))
    pats, profs, out = {}, collections.defaultdict(set), []
    for tid, s in seq.items():
        s.sort()
        t = trips[tid]
        par = tuple(stops[x[1]]['parent_station'] or x[1] for x in s)
        st = s[0][2]
        off = tuple((x[2] - st) // 30 for x in s)
        key = (t['route_id'], t['direction_id'], par)
        pats.setdefault(key, len(pats))
        profs[key].add(off)
        out.append((tid, key, off, st))
    # transfer complexes
    par = {}
    def f(x):
        while par.get(x, x) != x:
            x = par[x]
        return x
    for t in tr:
        a, b = t['from_stop_id'], t['to_stop_id']
        if a != b:
            par[f(a)] = f(b)
    used = sorted({s for k in pats for s in k[2]})
    sidx = {s: i for i, s in enumerate(used)}
    cxid, cx = {}, []
    for s in used:
        r = f(s)
        if r not in cxid:
            cxid[r] = len(cx); cx.append(r)
    land = load_land()
    st = [[stops[s]['stop_name'], round(float(stops[s]['stop_lat']) * 1e5),
           round(float(stops[s]['stop_lon']) * 1e5), cxid[f(s)], s,
           mta[s][0] if s in mta else borough(round(float(stops[s]['stop_lon']) * 1e5), round(float(stops[s]['stop_lat']) * 1e5), land)] for s in used]
    P, pidx = [], {}
    for key, i in sorted(pats.items(), key=lambda kv: kv[1]):
        pr = sorted(profs[key], key=lambda o: (o[-1], o))
        med = pr[len(pr) // 2]
        pidx[key] = len(P)
        P.append([key[0], int(key[1]), [sidx[s] for s in key[2]], list(med)])
    T = collections.defaultdict(lambda: collections.defaultdict(list))
    mid, allw, serve = collections.Counter(), collections.Counter(), collections.defaultdict(collections.Counter)
    ever = collections.defaultdict(set)
    for tid, key, off, start in out:
        svc = trips[tid]['service_id'].split('-')[0]
        pi = pidx[key]
        T[svc][pi].append((start // 30, off[-1] - P[pi][3][-1]))
        if svc == 'Weekday':
            allw[key] += 1
            if 10 * 3600 <= start <= 15 * 3600:
                mid[key] += 1
                for s, o in zip(key[2], off):
                    if 10 * 3600 <= start + o * 30 <= 15 * 3600:
                        serve[s][key[0]] += 1
        for s in key[2]:
            ever[s].add(key[0])
    enc = {}
    for svc, d in T.items():
        rows = []
        for pi, l in sorted(d.items()):
            l.sort()
            s, prev = [], 0
            for a, _ in l:
                s.append(a - prev); prev = a
            dd = [b for _, b in l]
            rows.append([pi, s] + ([dd] if any(dd) else []))
        enc[svc] = rows
    byr = collections.defaultdict(list)
    for k, v in mid.items():
        byr[(k[0], k[1])].append((v, k))
    can = {}
    for (r, d), l in byr.items():
        tot = sum(v for v, _ in l); l.sort(reverse=True)
        keep = [pidx[k] for v, k in l if v >= 0.25 * tot and v >= 3]
        if keep:
            can.setdefault(r, {})[d] = keep
    midr = sorted(can)
    fb = collections.defaultdict(list)
    for k, v in allw.items():
        fb[(k[0], k[1])].append((v, k))
    for (r, d), l in fb.items():
        if r in can and d in can[r]:
            continue
        l.sort(reverse=True); can.setdefault(r, {})[d] = [pidx[l[0][1]]]
    alias = {'6X': '6', '7X': '7', 'FX': 'F'}
    # Daytime routes per station: the MTA's own list (MTA Subway Stations dataset) when the
    # station is in it; otherwise weekday midday trains from the timetable.
    sv = {}
    for s in used:
        if s in mta:
            rs = set()
            for lab in mta[s][1]:
                if lab == 'S':
                    rs |= {r for r in ever[s] if r in ('GS', 'FS', 'H')}
                elif lab == 'SIR':
                    rs.add('SI')
                else:
                    rs.add(lab)
        else:
            rs = {alias.get(r, r) for r, n in serve[s].items() if n >= MIN_TRIPS}
        if rs:
            sv[sidx[s]] = sorted(rs)
    R = {r['route_id']: [r['route_short_name'], r['route_color'], r['route_text_color'], r['route_long_name']] for r in routes}
    calx = {c['date']: c['service_id'] for c in cal if c['exception_type'] == '1'}
    data = {'v': feed['feed_version'], 'from': feed['feed_start_date'], 'to': feed['feed_end_date'], 'st': st, 'rt': R,
            'pat': P, 'tr': enc, 'can': can, 'mid': midr, 'sv': sv, 'cal': calx}
    open(dst, 'w').write(json.dumps(data, separators=(',', ':')))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
