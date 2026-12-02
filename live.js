/* Train Control: small GTFS-realtime reader for the MTA subway feeds.
   Decodes the protobuf wire format directly (no library), including the MTA's
   NYCT extensions (train id, assigned flag, track) and Mercury alert type. */
(function (g) {
  function msg(b, s, e) {
    const f = {};
    let p = s;
    while (p < e) {
      let k = 0, m = 1, x;
      do { x = b[p++]; k += (x & 127) * m; m *= 128 } while (x & 128);
      const n = Math.floor(k / 8), w = k % 8;
      if (w === 0) {
        let v = 0; m = 1;
        do { x = b[p++]; v += (x & 127) * m; m *= 128 } while (x & 128);
        (f[n] || (f[n] = [])).push(v);
      } else if (w === 2) {
        let l = 0; m = 1;
        do { x = b[p++]; l += (x & 127) * m; m *= 128 } while (x & 128);
        (f[n] || (f[n] = [])).push([p, p + l]);
        p += l;
      } else if (w === 1) p += 8;
      else if (w === 5) p += 4;
      else break;
    }
    return f;
  }
  function parseFeed(buf) {
    const b = new Uint8Array(buf), td = new TextDecoder();
    const S = r => (r ? td.decode(b.subarray(r[0], r[1])) : '');
    const M = r => (r ? msg(b, r[0], r[1]) : {});
    const one = (f, n) => (f[n] ? f[n][0] : undefined);
    const top = msg(b, 0, b.length), hdr = M(one(top, 1));
    const out = { ts: one(hdr, 3) || 0, trips: [], veh: new Map(), alerts: [] };
    for (const er of top[2] || []) {
      const e = M(er), tu = one(e, 3), vp = one(e, 4), al = one(e, 5);
      if (tu) {
        const u = M(tu), t = M(one(u, 1)), x = M(one(t, 1001));
        out.trips.push({
          id: S(one(t, 1)), r: S(one(t, 5)), train: S(one(x, 1)), asg: !!one(x, 2), dir: one(x, 3) || 0,
          stu: (u[2] || []).map(r => {
            const s = M(r), a = M(one(s, 2)), d = M(one(s, 3)), y = M(one(s, 1001));
            return { s: S(one(s, 4)), a: one(a, 2) || 0, d: one(d, 2) || 0, tk: S(one(y, 2)) || S(one(y, 1)) };
          })
        });
      }
      if (vp) {
        const v = M(vp), t = M(one(v, 1)), st = one(v, 4);
        out.veh.set(S(one(t, 1)), { st: st === undefined ? 2 : st, stop: S(one(v, 7)), ts: one(v, 5) || 0 });
      }
      if (al) {
        const a = M(al);
        const txt = r => {
          const ts = (M(r)[1] || []).map(x => { const q = M(x); return [S(one(q, 1)), S(one(q, 2))] });
          const en = ts.find(x => x[1] === 'en') || ts.find(x => !x[1]) || ts[0];
          return en ? en[0] : '';
        };
        const per = (a[1] || []).map(r => { const q = M(r); return [one(q, 1) || 0, one(q, 2) || 0] });
        const rs = [...new Set((a[5] || []).map(r => S(one(M(r), 2))).filter(Boolean))];
        const ty = S(one(M(one(a, 1001)), 3));
        out.alerts.push({ id: S(one(e, 1)), per, rs, head: txt(one(a, 10)), desc: txt(one(a, 11)), type: /^[A-Za-z ,&-]{2,40}$/.test(ty) ? ty : '' });
      }
    }
    return out;
  }
  g.GTFSRT = { parseFeed, msg };
})(typeof window !== 'undefined' ? window : globalThis);
