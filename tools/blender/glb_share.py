"""Diet for an exported GLB: equal animation samples are stored once.

A clip keys the position and scale of every bone, and most of those never change, so each clip brings ~100 tiny accessors that hold the same
numbers as in every other clip but for the noise in the last bit (which is why the exporter does not share them itself). The description of each
one in the JSON costs far more than the numbers. Here accessors that agree to a millionth are merged and the buffer is packed again. Only accessors that animations use are merged (nothing in the game edits clip tracks in place).
"""
import json
import struct


def share(path):
    with open(str(path), 'rb') as f:
        raw = f.read()
    n = struct.unpack('<I', raw[12:16])[0]
    doc = json.loads(raw[20:20 + n].decode('utf8'))
    data = raw[28 + n:28 + n + struct.unpack('<I', raw[20 + n:24 + n])[0]]
    acc, views = doc['accessors'], doc['bufferViews']

    def content(v):
        at = v.get('byteOffset', 0)
        return data[at:at + v['byteLength']]

    def key(a):             # the numbers without the noise in their last bit
        c = content(views[a['bufferView']])
        return tuple(round(x, 6) + 0. for x in struct.unpack('<%df' % (len(c) // 4), c)) if a['componentType'] == 5126 else c
    samplers = [s for a in doc.get('animations', []) for s in a['samplers']]
    used = set(s[k] for s in samplers for k in ('input', 'output'))
    first, same = {}, {}
    for i in sorted(used):
        a = acc[i]
        if 'sparse' in a or 'bufferView' not in a:
            continue
        rest = json.dumps(dict((k, v) for k, v in a.items() if k != 'bufferView'), sort_keys=True)
        same[i] = first.setdefault((rest, key(a)), i)
    drop = set(i for i, j in same.items() if i != j)
    keep = [i for i in range(len(acc)) if i not in drop]
    place = dict((i, k) for k, i in enumerate(keep))
    for s in samplers:
        for k in ('input', 'output'):
            s[k] = place[same.get(s[k], s[k])]
    for m in doc.get('meshes', []):
        for p in m['primitives']:
            if 'indices' in p:
                p['indices'] = place[p['indices']]
            for group in [p['attributes']] + p.get('targets', []):
                for k in group:
                    group[k] = place[group[k]]
    for s in doc.get('skins', []):
        if 'inverseBindMatrices' in s:
            s['inverseBindMatrices'] = place[s['inverseBindMatrices']]
    gone = set(acc[i]['bufferView'] for i in drop) - set(acc[i].get('bufferView') for i in keep)
    doc['accessors'] = [acc[i] for i in keep]
    out, new, moved = bytearray(), [], {}
    for i, v in enumerate(views):
        if i in gone:
            continue
        chunk = content(v)
        moved[i] = len(new)
        new.append(dict(v, byteOffset=len(out)))
        out += chunk + b'\0' * (-len(chunk) % 4)
    for o in doc['accessors'] + doc.get('images', []):
        if 'bufferView' in o:
            o['bufferView'] = moved[o['bufferView']]
    doc['bufferViews'] = new
    doc['buffers'][0]['byteLength'] = len(out)
    text = json.dumps(doc, separators=(',', ':'), sort_keys=True).encode('utf8')
    text += b' ' * (-len(text) % 4)
    with open(str(path), 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(out)))
        f.write(struct.pack('<II', len(text), 0x4E4F534A) + text)
        f.write(struct.pack('<II', len(out), 0x004E4942) + bytes(out))
    print('SHARED %d of %d samples, %d KB saved' % (len(drop), len(acc), (len(raw) - 28 - len(text) - len(out)) // 1024))
