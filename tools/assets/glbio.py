# Minimal GLB lesen/schreiben + Quaternion-Helfer (für die Asset-Aufbereitung, keine Abhängigkeiten ausser numpy)
import json, struct, numpy as np
def read(path):
    b = open(path, 'rb').read(); l = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + l]); off = 20 + l
    bin_ = b''
    if off < len(b): bl = struct.unpack('<I', b[off:off + 4])[0]; bin_ = b[off + 8:off + 8 + bl]
    return j, bytearray(bin_)
def write(path, j, bin_):
    j['buffers'] = [{'byteLength': len(bin_)}]
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    bin_ = bytes(bin_) + b'\0' * ((4 - len(bin_) % 4) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bin_
    open(path, 'wb').write(out); return len(out)
def add_view(j, bin_, data, target=None):
    while len(bin_) % 4: bin_.append(0)
    o = len(bin_); bin_ += data; v = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
    if target: v['target'] = target
    j.setdefault('bufferViews', []).append(v); return len(j['bufferViews']) - 1
def add_acc(j, bin_, arr, typ, mm=False):
    arr = np.ascontiguousarray(arr, dtype=np.float32); bv = add_view(j, bin_, arr.tobytes())
    a = {'bufferView': bv, 'componentType': 5126, 'count': int(arr.shape[0]), 'type': typ}
    if mm: a['min'] = [float(x) for x in np.atleast_2d(arr).min(0)]; a['max'] = [float(x) for x in np.atleast_2d(arr).max(0)]
    j.setdefault('accessors', []).append(a); return len(j['accessors']) - 1
def acc_data(j, bin_, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8, 5122: np.int16}[a['componentType']]
    st = v.get('byteStride'); o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    if st and st != n * np.dtype(dt).itemsize:
        rows = [np.frombuffer(bin_, dt, n, o + k * st) for k in range(a['count'])]; return np.array(rows)
    return np.frombuffer(bytes(bin_), dt, a['count'] * n, o).reshape(a['count'], n)
# Quaternionen [x,y,z,w]
def qmul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw*bx + ax*bw + ay*bz - az*by, aw*by - ax*bz + ay*bw + az*bx, aw*bz + ax*by - ay*bx + az*bw, aw*bw - ax*bx - ay*by - az*bz])
def qinv(q): return np.array([-q[0], -q[1], -q[2], q[3]]) / np.dot(q, q)
def qaxis(ax, ang): ax = np.array(ax, float); ax /= np.linalg.norm(ax); s = np.sin(ang / 2); return np.array([ax[0]*s, ax[1]*s, ax[2]*s, np.cos(ang / 2)])
def qrot(q, v): p = np.array([v[0], v[1], v[2], 0.]); return qmul(qmul(q, p), qinv(q))[:3]
def qnorm(q): return q / np.linalg.norm(q)
