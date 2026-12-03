"""Cross-check data.json against a snapshot of the MTA Subway Stations dataset.

Checks, for every station: the daytime routes (the "Who stops here?" answers) and the
borough (used by "Which way is uptown?"). Usage: python3 tools/audit_stations.py [data.json]
Prints each difference and exits 1 if there are any.
"""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
data = json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', 'data.json')))
rows = [l for l in open(os.path.join(here, 'mta_stations_snapshot.txt')) if l.strip() and not l.startswith('#')][0].strip().split(';')
mta = {}
for r in rows:
    sid, boro, routes = r.split(',')
    mta[sid] = (boro, {'SIR'} if routes == 'SIR' else set(routes))
lab = {'GS': 'S', 'FS': 'S', 'H': 'S', 'SI': 'SIR'}
bad = []
for i, s in enumerate(data['st']):
    sid = s[4]
    if sid not in mta:
        bad.append(f'{sid} {s[0]}: not in the MTA dataset'); continue
    ours = {lab.get(r, r) for r in data['sv'].get(str(i), [])}
    boro, routes = mta[sid]
    if ours != routes:
        bad.append(f'{sid} {s[0]}: daytime routes MTA {"".join(sorted(routes))}, ours {"".join(sorted(ours))}')
    if len(s) > 5 and s[5] != boro:
        bad.append(f'{sid} {s[0]}: borough MTA {boro}, ours {s[5]}')
for sid in set(mta) - {s[4] for s in data['st']}:
    bad.append(f'{sid}: in the MTA dataset but not in data.json')
print('\n'.join(bad) if bad else f'All {len(data["st"])} stations match the MTA dataset (daytime routes and borough).')
sys.exit(1 if bad else 0)
