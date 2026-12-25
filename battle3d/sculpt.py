"""Sculpts the Class battle gunslinger and writes public/battle3d/man.bin. Run: python battle3d/sculpt.py (needs numpy).
The head and the hands are a real person's, from human.npz (human.py)."""
import gzip, json, os, sys
import numpy as np

A = np.array
R3 = lambda *v: np.array(v, float)
length = lambda v: np.sqrt((v * v).sum(-1))


def cone(p, a, b, r1, r2):
    a, b = A(a, float), A(b, float)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return length(p - a - t[:, None] * ab) - (r1 + (r2 - r1) * t)


def ell(p, c, r):
    q, r = p - A(c, float), A(r, float)
    k0, k1 = length(q / r), length(q / (r * r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def box(p, c, h, r=0.004):
    q = np.abs(p - A(c, float)) - (A(h, float) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def sm(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---- skeleton: name, parent, rest position. The figure faces +z, its left side is +x.
D = R3(np.sin(np.radians(38)), -np.cos(np.radians(38)), 0)
SH, EL = R3(0.185, 1.435, -0.005), None
EL = SH + D * 0.285
WR = EL + D * 0.255
N = R3(-D[1] * -1, D[0] * -1, 0)
N = R3(-np.cos(np.radians(38)), -np.sin(np.radians(38)), 0)  # palm side, towards the body
Z = R3(0, 0, 1)
hp = lambda along, across, out=0.0: WR + D * along + Z * across + N * out
BONES = [["hips", -1, R3(0, 0.98, 0)], ["spine", 0, R3(0, 1.10, 0)], ["chest", 1, R3(0, 1.27, 0)], ["head", 2, R3(0, 1.54, 0)]]
mir = lambda v: v * R3(-1, 1, 1)
for s, m in (("L", lambda v: v), ("R", mir)):
    n = len(BONES)
    BONES += [["ua" + s, 2, m(SH)], ["fa" + s, n, m(EL)], ["hand" + s, n + 1, m(WR)], ["f1" + s, n + 2, m(hp(0.086, 0, 0.004))], ["f2" + s, n + 3, m(hp(0.122, 0, 0.008))], ["th" + s, n + 2, m(hp(0.022, 0.03, 0.006))]]
for s, m in (("L", lambda v: v), ("R", mir)):
    n = len(BONES)
    BONES += [["thigh" + s, 0, m(R3(0.095, 0.945, 0))], ["shin" + s, n, m(R3(0.105, 0.515, 0.012))], ["foot" + s, n + 1, m(R3(0.11, 0.09, -0.012))]]
CHAINS = [("cBL", 0.13, -0.15), ("cBR", -0.13, -0.15), ("cFL", 0.2, 0.09), ("cFR", -0.2, 0.09)]
for n, x, z in CHAINS:
    i = len(BONES)
    BONES += [[n + "1", 0, R3(x, 0.98, z)], [n + "2", i, R3(x * 1.35, 0.66, z * 1.35)], ]
B = {b[0]: i for i, b in enumerate(BONES)}


def flip(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return q


def side(name, p):
    return np.where(p[:, 0] >= 0, B[name + "L"], B[name + "R"])


def weights(p, parts, k):
    """parts: (distance, bone index or array). Nearby parts share a vertex."""
    W = np.zeros((len(p), len(BONES)))
    d = np.stack([x[0] for x in parts])
    w = np.exp(-(d - d.min(0)) / k)
    for i, x in enumerate(parts):
        W[np.arange(len(p)), x[1]] += w[i]
    return W


# ---- parts
def legs(p):
    q = flip(p)
    th = cone(q, (0.095, 0.93, 0.0), (0.105, 0.515, 0.012), 0.092, 0.062)
    sh = cone(q, (0.105, 0.515, 0.012), (0.11, 0.2, -0.012), 0.062, 0.055)
    hip = ell(p, (0, 0.98, -0.005), (0.168, 0.13, 0.12))
    return q, th, sh, hip


def f_legs(p):
    q, th, sh, hip = legs(p)
    d = smin(smin(th, sh, 0.03), hip, 0.07)
    knee = np.exp(-((q[:, 1] - 0.53) / 0.1) ** 2)
    return d + (0.0045 * knee + 0.002) * np.sin(q[:, 1] * 88 + q[:, 0] * 25 + 9 * q[:, 2])


def w_legs(p):
    q, th, sh, hip = legs(p)
    return weights(p, [(th, side("thigh", p)), (sh, side("shin", p)), (hip, np.full(len(p), B["hips"]))], 0.022)


def boots(p):
    q = flip(p)
    shaft = cone(q, (0.107, 0.39, 0.004), (0.11, 0.11, -0.012), 0.073, 0.056)
    shaft = smax(shaft, q[:, 1] - 0.385 - 0.35 * np.abs(q[:, 2]) + 0.04, 0.01)
    foot = smin(cone(q, (0.11, 0.075, -0.03), (0.118, 0.062, 0.06), 0.052, 0.045), cone(q, (0.118, 0.058, 0.06), (0.127, 0.034, 0.185), 0.045, 0.02), 0.03)
    foot = smax(foot, 0.022 - q[:, 1], 0.006)
    sole = smin(box(q, (0.119, 0.02, 0.09), (0.04, 0.006, 0.09), 0.006), box(q, (0.11, 0.016, -0.045), (0.034, 0.016, 0.03), 0.006), 0.01)
    spur = np.abs(length(np.stack([q[:, 0] - 0.11, (q[:, 2] + 0.03)], -1)) - 0.058)
    spur = np.maximum(np.hypot(spur, q[:, 1] - 0.075) - 0.005, q[:, 2] + 0.02)
    rowel = np.maximum(np.abs(q[:, 0] - 0.11) - 0.003, np.hypot(q[:, 1] - 0.072, q[:, 2] + 0.118) - 0.021 - 0.005 * np.cos(8 * np.arctan2(q[:, 1] - 0.072, q[:, 2] + 0.118)))
    return q, shaft, foot, sole, np.minimum(np.minimum(spur, rowel), cone(q, (0.11, 0.075, -0.085), (0.11, 0.073, -0.118), 0.005, 0.004))


def f_boots(p):
    q, a, b, c, d = boots(p)
    return np.minimum(np.minimum(smin(a, b, 0.04) + 0.0025 * np.exp(-((q[:, 1] - 0.13) / 0.04) ** 2) * np.sin(q[:, 1] * 230), c), d)


def w_boots(p):
    q, a, b, c, d = boots(p)
    return weights(p, [(a, side("shin", p)), (np.minimum(np.minimum(b, c), d), side("foot", p))], 0.014)


def torso(p):
    return ell(p, (0, 1.31, 0.0), (0.172, 0.2, 0.118)), ell(p, (0, 1.10, 0.004), (0.152, 0.16, 0.112)), cone(p, (0, 1.42, -0.012), (0, 1.56, 0.0), 0.062, 0.054)


def f_torso(p):
    a, b, c = torso(p)
    button = np.minimum.reduce([length(p - A((0.0, y, 0.0)) - np.stack([0 * p[:, 0], 0 * p[:, 0], 0 * p[:, 0] + z], -1)) - 0.008 for y, z in ((1.36, 0.117), (1.28, 0.119), (1.2, 0.117), (1.12, 0.115))])
    return np.minimum(smin(smin(a, b, 0.09), c, 0.05), button)


def w_torso(p):
    y = p[:, 1]
    W = np.zeros((len(p), len(BONES)))
    c, h, l = sm(y, 1.13, 1.3), sm(y, 1.5, 1.56), 1 - sm(y, 0.98, 1.12)
    W[:, B["head"]] = h
    W[:, B["chest"]] = (1 - h) * c
    W[:, B["hips"]] = (1 - c) * l
    W[:, B["spine"]] = (1 - c) * (1 - l)
    return W


def f_belt(p):
    y = p[:, 1] - 0.975 + 0.16 * p[:, 0]
    ring = np.abs((np.hypot(p[:, 0] / 0.19, p[:, 2] / 0.142) - 1) * 0.155) - 0.006
    d = smax(ring, np.abs(y) - 0.027, 0.004)
    th = np.arctan2(p[:, 0], p[:, 2])
    k = np.round(th / 0.135) * 0.135
    c = np.stack([0.197 * np.sin(k), 0 * k, 0.149 * np.cos(k)], -1)
    shell = np.hypot(p[:, 0] - c[:, 0], p[:, 2] - c[:, 2]) - 0.0062
    shell = np.maximum(shell, np.abs(y) - 0.024)
    shell = np.where(np.abs(th) > 0.6, shell, 1.0)
    buckle = box(p, (0, 0.975, 0.148), (0.032, 0.026, 0.007), 0.006)
    r = p * R3(-1, 1, 1)
    r[:, 0] = -np.abs(p[:, 0])
    hol = box(r @ rot_x(0.16).T + 0, A((-0.205, 0.845, 0.0)) @ rot_x(0.16).T, (0.022, 0.125, 0.045), 0.018)
    hol = smin(hol, cone(r, (-0.198, 0.98, 0.0), (-0.203, 0.9, 0.0), 0.016, 0.02), 0.03)
    tie = np.abs(cone(r, (-0.098, 0.75, 0.0), (-0.099, 0.76, 0.0), 0.099, 0.099)) - 0.005
    tie = np.maximum(tie, np.abs(p[:, 1] - 0.76) - 0.008)
    return np.minimum(np.minimum(np.minimum(d, shell), buckle), np.minimum(hol, tie))


def rot_x(a):
    c, s = np.cos(a), np.sin(a)
    return A([[1, 0, 0], [0, c, -s], [0, s, c]])


def w_belt(p):
    W = np.zeros((len(p), len(BONES)))
    t = (1 - sm(p[:, 1], 0.78, 0.94)) * 0.75
    W[np.arange(len(p)), side("thigh", p)] = t
    W[:, B["hips"]] = 1 - t
    return W


Y = A([0.30, 0.52, 0.78, 0.98, 1.10, 1.28, 1.41, 1.455, 1.50])
RX = A([0.315, 0.280, 0.232, 0.196, 0.184, 0.210, 0.196, 0.140, 0.080])
RZ = A([0.290, 0.250, 0.200, 0.160, 0.146, 0.152, 0.128, 0.104, 0.080])
GR = np.linspace(0.2, 1.6, 561)
SMX = np.convolve(np.pad(np.interp(GR, Y, RX), 20, mode="edge"), np.hanning(43)[1:-1] / np.hanning(43).sum(), "valid")
SMZ = np.convolve(np.pad(np.interp(GR, Y, RZ), 20, mode="edge"), np.hanning(43)[1:-1] / np.hanning(43).sum(), "valid")


def shell(p, grow=0.0):
    x, y, z = p.T
    rx, rz = np.interp(y, GR, SMX) + grow, np.interp(y, GR, SMZ) + grow
    return (np.hypot(x / rx, z / rz) - 1) * np.minimum(rx, rz)


def sleeve(p):
    q = flip(p)
    up = cone(q, SH + D * -0.02 + R3(-0.012, -0.012, 0), EL, 0.069, 0.06)
    lo = cone(q, EL, WR - D * 0.0, 0.063, 0.058)
    cuff = cone(q, WR - D * 0.062, WR - D * 0.004, 0.06, 0.066)
    al = (q - SH) @ D
    cr = 0.0035 * np.exp(-((al - 0.285) / 0.075) ** 2) * np.sin(al * 120 + 14 * q[:, 2]) + 0.0025 * np.sin(al * 62 + 20 * q[:, 2] + 3 * q[:, 0])
    end = al - (0.285 + 0.255 + 0.0)
    return q, up + cr, smax(np.minimum(smin(lo + cr, 9, 0.01), cuff), end, 0.006), al


def f_coat(p):
    x, y, z = p.T
    th = np.arctan2(x, z)
    low = sm(-y, -0.98, -0.34)
    fold = low * (0.017 * np.sin(9 * th + 1.2 * np.sin(2 * th)) + 0.008 * np.sin(17 * th + 0.7) + 0.008 * np.sin(y * 9 + 3 * th))
    wr = 0.003 * np.sin(y * 46 + 5 * np.abs(x) * 10) * sm(y, 1.0, 1.1) * (1 - sm(y, 1.25, 1.36))
    d = np.abs(shell(p) - fold - wr) - 0.0118
    d = smax(d, 0.32 + 0.012 * np.sin(9 * th) - y, 0.008)
    d = smax(d, y - 1.472, 0.012)
    gap = np.interp(y, [0.3, 0.7, 0.98, 1.15, 1.38], [0.2, 0.15, 0.1, 0.075, 0.055])
    d = np.where(z > -0.02, smax(d, gap - np.abs(x), 0.012), d)
    back = -0.035 + 1.6 * np.maximum(y - 0.99, 0) + 0.10 * np.maximum(0.9 - y, 0)
    d = np.where(y < 1.12, smax(d, z - back, 0.012), d)
    d = np.where(z < 0, smax(d, 0.011 * sm(-y, -0.86, -0.7) - np.abs(x), 0.008), d)
    seam = np.exp(-((y - 1.0) / 0.012) ** 2) * (z < 0.02) * 0.006
    q, up, lo, al = sleeve(p)
    hem = np.exp(-((al - 0.478) / 0.006) ** 2) * 0.004
    d = smin(d - seam, smin(up, lo + hem, 0.018), 0.045)
    lap = np.abs(shell(p, 0.012)) - 0.006
    lap = smax(smax(lap, np.abs(np.abs(x) - gap - 0.028) - 0.03 * sm(y, 1.05, 1.4), 0.006), np.maximum(1.12 - y, y - 1.45), 0.008)
    return np.where(z > 0, np.minimum(d, lap), d)


def f_cape(p):
    x, y, z = p.T
    th = np.arctan2(x, z)
    t = np.clip((1.49 - y) / 0.31, 0, 1.2)
    rx, rz = 0.085 + 0.352 * t ** 0.78, 0.082 + 0.118 * t ** 0.6
    fold = t * (0.009 * np.sin(11 * th + 0.5) + 0.006 * np.sin(5 * th))
    d = np.abs((np.hypot(x / rx, z / rz) - 1) * np.minimum(rx, rz) * 1.1 - fold) - 0.0105
    d = smax(d, 1.205 + 0.03 * np.cos(2 * th) + 0.006 * np.sin(11 * th) - y, 0.008)
    d = smax(d, y - 1.485, 0.006)
    d = np.where(z > 0, smax(d, 0.055 + 0.2 * t - np.abs(x), 0.01), d)
    col = np.clip((y - 1.45) / 0.11, 0, 1)
    c = np.abs(np.hypot(x, (z + 0.008) * 1.02) - (0.088 + 0.026 * col)) - 0.0075
    c = smax(c, np.abs(y - 1.508) - 0.048 - 0.012 * np.cos(th), 0.006)
    c = np.where(z > 0, smax(c, 0.035 + 0.02 * col - np.abs(x), 0.008), c)
    return smin(d, c, 0.02)


def w_coat(p):
    x, y, z = p.T
    q, up, lo, al = sleeve(p)
    body = np.abs(shell(p)) - 0.012
    W = np.zeros((len(p), len(BONES)))
    arm = np.exp(-np.maximum(np.minimum(up, lo), 0) / 0.02)
    a = arm * sm(q[:, 0], 0.14, 0.235) * sm(y, 0.9, 0.96)
    onarm = np.where(al > 0.2, 1.0, 0.0) * (np.minimum(up, lo) < body) * (y > 0.9)
    a = np.maximum(a, onarm)
    fore = sm(al, 0.245, 0.325)
    r = np.arange(len(p))
    W[r, side("ua", p)] += a * (1 - fore)
    W[r, side("fa", p)] += a * fore
    b = 1 - a
    c, l = sm(y, 1.13, 1.3), 1 - sm(y, 0.98, 1.12)
    skirt = 1 - sm(y, 0.78, 1.0)
    W[:, B["chest"]] += b * c
    W[:, B["spine"]] += b * (1 - c) * (1 - l)
    W[:, B["hips"]] += b * (1 - c) * l * (1 - skirt)
    dirs = [np.exp(-(((x / 0.26 - cx / 0.22) ** 2 + (z / 0.24 - cz / 0.2) ** 2)) / 0.42) for n, cx, cz in CHAINS]
    tot = sum(dirs) + 1e-9
    seg = 1 - sm(y, 0.56, 0.76)
    for (n, _, _), d in zip(CHAINS, dirs):
        W[:, B[n + "1"]] += b * (1 - c) * l * skirt * d / tot * (1 - seg)
        W[:, B[n + "2"]] += b * (1 - c) * l * skirt * d / tot * seg
    return W


def w_cape(p):
    x, y, z = p.T
    W = np.zeros((len(p), len(BONES)))
    a = sm(np.abs(x), 0.13, 0.3) * 0.82
    W[np.arange(len(p)), side("ua", p)] = a
    W[:, B["chest"]] = 1 - a
    return W


def only(bone):
    def w(p):
        W = np.zeros((len(p), len(BONES)))
        W[:, B[bone]] = 1
        return W
    return w


def face(p):
    q = flip(p)
    skull = ell(p, (0, 1.672, -0.012), (0.076, 0.098, 0.094))
    jaw = ell(p, (0, 1.612, 0.022), (0.056, 0.062, 0.062))
    d = smin(skull, jaw, 0.045)
    d = smin(d, ell(p, (0, 1.566, 0.062), (0.026, 0.02, 0.022)), 0.035)
    d = smin(d, cone(q, (0.05, 1.59, -0.005), (0.022, 1.566, 0.055), 0.016, 0.014), 0.03)
    d = smin(d, ell(q, (0.047, 1.642, 0.05), (0.022, 0.015, 0.022)), 0.03)
    d = smin(d, cone(q, (0.012, 1.690, 0.079), (0.052, 1.688, 0.056), 0.0115, 0.009), 0.018)
    d = smax(d, -ell(q, (0.031, 1.669, 0.092), (0.018, 0.0125, 0.02)), 0.016)
    d = smin(d, smin(ell(q, (0.031, 1.6785, 0.0775), (0.0175, 0.0058, 0.0125)), ell(q, (0.031, 1.6575, 0.0765), (0.0165, 0.0052, 0.0115)), 0.002), 0.005)
    d = smin(d, cone(p, (0, 1.682, 0.078), (0, 1.637, 0.105), 0.009, 0.0125), 0.014)
    d = smin(d, ell(q, (0.0125, 1.634, 0.094), (0.009, 0.008, 0.011)), 0.009)
    d = smin(d, ell(p, (0, 1.602, 0.082), (0.024, 0.0075, 0.012)), 0.01)
    d = smax(d, -cone(q, (0, 1.6085, 0.097), (0.024, 1.606, 0.082), 0.002, 0.0015), 0.005)
    d = smin(d, smax(ell(q, (0.081, 1.65, -0.008), (0.011, 0.031, 0.02)), -ell(q, (0.092, 1.652, -0.002), (0.006, 0.02, 0.011)), 0.006), 0.008)
    return smin(d, cone(p, (0, 1.5, -0.012), (0, 1.58, -0.006), 0.054, 0.052), 0.03)


f_eyes = lambda p: length(flip(p) - R3(0.0305, 1.6685, 0.0695)) - 0.0118


def f_hair(p):
    q = flip(p)
    x, y, z = p.T
    st = 0.0022 * np.sin(np.arctan2(x, z - 0.02) * 46 + y * 30)
    d = ell(p, (0, 1.672, -0.016), (0.0845, 0.109, 0.1035)) + st
    d = smax(d, z - 0.012 - 0.55 * np.maximum(y - 1.67, 0) * 1.0, 0.012)
    d = smax(d, 1.575 - y, 0.014)
    burn = smax(ell(q, (0.071, 1.645, 0.022), (0.008, 0.045, 0.014)), 1.61 - y, 0.004)
    m = cone(q, (0.003, 1.609, 0.099), (0.027, 1.602, 0.087), 0.0078, 0.0078)
    m = smin(m, cone(q, (0.027, 1.602, 0.087), (0.044, 1.577, 0.069), 0.0078, 0.0032), 0.008) + 0.001 * np.sin(q[:, 0] * 900)
    brow = cone(q, (0.013, 1.692, 0.0885), (0.05, 1.695, 0.0685), 0.0052, 0.003)
    return np.minimum(np.minimum(np.minimum(d, burn), m), brow)


def f_hat(p):
    x, y, z = p.T
    y0 = 1.722 + 1.55 * np.maximum(np.abs(x) - 0.06, 0) ** 2 * (1 - 0.6 * z * z / 0.04) - 0.85 * np.maximum(np.abs(z) - 0.09, 0) ** 2 * 1.4
    e = (np.hypot(x / 0.172, z / 0.212) - 1) * 0.172
    brim = smax((np.abs(y - y0) - 0.0042) * 0.85, e, 0.006)
    rim = np.hypot(e + 0.003, y - y0) - 0.0062
    t = np.clip((y - 1.715) / 0.128, 0, 1.3)
    rx, rz = 0.0895 - 0.017 * t, 0.108 - 0.014 * t
    side_ = (np.hypot(x / rx, z / rz) - 1) * np.minimum(rx, rz)
    top = 1.846 - 0.034 * np.exp(-(x / 0.024) ** 2) * sm(z, -0.1, 0.02) - 0.35 * np.maximum(-z - 0.0, 0) ** 1.4 - 0.1 * np.maximum(z, 0)
    crown = smax(side_, y - top, 0.026)
    q = flip(p)
    crown = smax(crown, -(length(q - R3(0.082, 1.812, 0.07)) - 0.034), 0.03)
    crown = smax(crown, 1.716 - y, 0.004)
    crown = smax(crown, -smax(side_ + 0.007, y - top + 0.007, 0.02) if False else crown - 1, 0.001)
    return smin(np.minimum(brim, rim), crown, 0.012)


def f_band(p):
    x, y, z = p.T
    t = np.clip((y - 1.715) / 0.128, 0, 1.3)
    d = np.abs((np.hypot(x / (0.0925 - 0.017 * t), z / (0.111 - 0.014 * t)) - 1) * 0.095) - 0.0042
    return smax(d, np.abs(y - 1.741) - 0.0125, 0.003)


def f_scarf(p):
    x, y, z = p.T
    th = np.arctan2(x, z)
    c = 1.497 - 0.02 * np.cos(th)
    r = 0.074 + 0.004 * np.sin(7 * th)
    ring = np.hypot(np.hypot(x, z + 0.006) - r, (y - c) * 0.72) - 0.021 - 0.0035 * np.sin(13 * th + y * 130)
    w = np.clip((y - 1.36) / 0.13, 0, 1)
    tri = smax(np.abs(z - 0.112 - 0.012 * np.sin(x * 60 + y * 30) + 0.1 * np.maximum(y - 1.44, 0)) - 0.009, np.abs(x) - 0.088 * w, 0.012)
    tri = smax(tri, np.maximum(1.365 - y, y - 1.5), 0.01)
    kn = length((p - R3(0, 1.505, -0.092)) * R3(1, 1, 1)) - 0.02
    tails = np.minimum(cone(p, (0.0, 1.5, -0.1), (0.035, 1.41, -0.152), 0.01, 0.02), cone(p, (0.0, 1.5, -0.1), (-0.028, 1.4, -0.156), 0.01, 0.018))
    tails = smax(tails, np.abs(z + 0.1 + (1.5 - y) * 0.52) - 0.0065, 0.006)
    return smin(smin(ring, tri, 0.02), smin(kn, tails, 0.012), 0.012)


def hand(p):
    q = flip(p) - WR
    u = np.stack([q @ D, q @ Z, q @ N], -1)
    palm = box(u, (0.05, 0.0, 0.002), (0.046, 0.041, 0.0155), 0.0145)
    palm = smin(palm, cone(u, (-0.03, 0, 0), (0.02, 0, 0.001), 0.027, 0.026), 0.03)
    f1 = f2 = None
    for a, l, r in ((0.0285, 0.076, 0.0098), (0.0095, 0.085, 0.0102), (-0.0095, 0.079, 0.0098), (-0.0275, 0.062, 0.0086)):
        m = (0.086 + l * 0.48, a * 1.06, 0.007)
        x = cone(u, (0.08, a, 0.002), m, r * 1.05, r)
        y = cone(u, m, (0.086 + l, a * 1.08, 0.017), r, r * 0.82)
        f1 = x if f1 is None else np.minimum(f1, x)
        f2 = y if f2 is None else np.minimum(f2, y)
    th = smin(cone(u, (0.012, 0.024, 0.006), (0.05, 0.053, 0.014), 0.0165, 0.0125), cone(u, (0.05, 0.053, 0.014), (0.085, 0.06, 0.02), 0.0125, 0.0095), 0.008)
    return palm, f1, f2, th


def f_hand(p):
    a, b, c, d = hand(p)
    return smin(smin(smin(a, b, 0.01), c, 0.004), d, 0.014)


def w_hand(p):
    a, b, c, d = hand(p)
    return weights(p, [(a, side("hand", p)), (b, side("f1", p)), (c, side("f2", p)), (d, side("th", p))], 0.004)


# the revolver: held at the origin, barrel along +z, top +y
def gun(p):
    x, y, z = p.T
    q = flip(p)
    rod = lambda cy, z0, z1, r: np.maximum(np.hypot(x, y - cy) - r, np.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2)
    barrel = smax(rod(0.052, 0.045, 0.235, 0.0088), -rod(0.052, 0.2, 0.25, 0.0048), 0.001)
    barrel = np.minimum(barrel, rod(0.0355, 0.05, 0.19, 0.0052))
    a = np.arctan2(y - 0.043, x)
    drum = smax(rod(0.043, 0.0, 0.044, 0.0205 - 0.0035 * np.maximum(np.cos(6 * a), 0) ** 3), -rod(0.043, 0.0, 0.0, 0.0), 0.003)
    frame = smin(box(p, (0, 0.066, 0.022), (0.0075, 0.0045, 0.034), 0.003), box(p, (0, 0.045, -0.012), (0.0095, 0.024, 0.0115), 0.004), 0.008)
    frame = smin(frame, box(p, (0, 0.018, 0.022), (0.0085, 0.0055, 0.035), 0.003), 0.008)
    frame = smin(frame, box(p, (0, 0.043, 0.05), (0.009, 0.024, 0.0055), 0.003), 0.006)
    guard = np.hypot(np.hypot((y - 0.005) * 1.1, z - 0.018) - 0.0185, x * 0.7) - 0.0026
    trig = cone(p, (0, 0.016, 0.02), (0, -0.004, 0.0145), 0.0028, 0.002)
    ham = smin(cone(p, (0, 0.058, -0.018), (0, 0.079, -0.029), 0.0045, 0.004), cone(p, (0, 0.079, -0.029), (0, 0.082, -0.04), 0.004, 0.0032), 0.004)
    sight = box(p, (0, 0.063, 0.228), (0.0016, 0.0055, 0.006), 0.001)
    metal = np.minimum.reduce([barrel, drum, frame, guard, trig, ham, sight])
    grip = smin(cone(p, (0, 0.036, -0.022), (0, -0.004, -0.032), 0.0135, 0.0135), cone(p, (0, -0.004, -0.032), (0, -0.052, -0.056), 0.0135, 0.0175), 0.014)
    grip = smax(grip, np.abs(x) - 0.0135, 0.006)
    return metal, grip


f_gun = lambda p: np.minimum(*gun(p))


# ---- meshing: naive surface nets
def nets(f, lo, hi, h):
    lo, hi = A(lo, float), A(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    V = np.empty(n)
    for i in range(0, n[0], 8):
        g = np.stack(np.meshgrid(ax[0][i:i + 8], ax[1], ax[2], indexing="ij"), -1)
        V[i:i + 8] = f(g.reshape(-1, 3)).reshape(g.shape[:3])
    S = V < 0
    c = [S[(slice(a, n[0] - 1 + a), slice(b, n[1] - 1 + b), slice(d, n[2] - 1 + d))] for a in (0, 1) for b in (0, 1) for d in (0, 1)]
    k = sum(x.astype(np.int8) for x in c)
    cells = np.argwhere((k > 0) & (k < 8))
    idx = -np.ones(n - 1, int)
    idx[tuple(cells.T)] = np.arange(len(cells))
    P, cnt = np.zeros((len(cells), 3)), np.zeros(len(cells))
    for a in range(3):
        for o in range(4):
            off = np.zeros(3, int)
            off[(a + 1) % 3], off[(a + 2) % 3] = o & 1, o >> 1
            e = off.copy()
            e[a] = 1
            u, v = V[tuple((cells + off).T)], V[tuple((cells + e).T)]
            m = (u < 0) != (v < 0)
            t = u[m] / (u[m] - v[m])
            q = (cells[m] + off).astype(float)
            q[:, a] += t
            P[m] += q
            cnt[m] += 1
    P = lo + h * P / cnt[:, None]
    F = []
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3
        s0 = [slice(None)] * 3
        s1 = [slice(None)] * 3
        s0[a], s1[a] = slice(0, -1), slice(1, None)
        E = S[tuple(s0)] != S[tuple(s1)]
        g = np.argwhere(E)
        g = g[(g[:, b] > 0) & (g[:, d] > 0) & (g[:, b] < n[b] - 1) & (g[:, d] < n[d] - 1)]
        eb, ed = np.eye(3, dtype=int)[b], np.eye(3, dtype=int)[d]
        q = [idx[tuple((g - x).T)] for x in (0 * eb, eb, eb + ed, ed)]
        inside = S[tuple(g.T)]
        q = np.stack(q, -1)
        q = np.where(inside[:, None], q, q[:, ::-1])
        F.append(np.stack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]], 1).reshape(-1, 3))
    return P, np.concatenate(F)


def grad(f, p, e=0.0012):
    g = np.stack([f(p + e * np.eye(3)[i]) - f(p - e * np.eye(3)[i]) for i in range(3)], -1)
    return g / np.maximum(length(g), 1e-9)[:, None]


BODY = [f_legs, f_boots, f_torso, f_belt, f_coat, f_cape, face, f_hat, f_scarf, f_hand]
every = lambda p: np.minimum.reduce([f(p) for f in BODY])
SPEC = [
    ("legs", f_legs, w_legs, (-0.22, 0.17, -0.16), (0.22, 1.13, 0.16), 0.015, 0.002),
    ("boots", f_boots, w_boots, (-0.2, -0.01, -0.16), (0.2, 0.42, 0.22), 0.0085, 0.001),
    ("torso", f_torso, w_torso, (-0.2, 0.92, -0.15), (0.2, 1.6, 0.15), 0.014, 0.002),
    ("belt", f_belt, w_belt, (-0.26, 0.68, -0.18), (0.26, 1.04, 0.18), 0.0062, 0.001),
    ("coat", f_coat, w_coat, (-0.62, 0.28, -0.36), (0.62, 1.52, 0.36), 0.0118, 0.0025),
    ("cape", f_cape, w_cape, (-0.52, 1.12, -0.26), (0.52, 1.6, 0.26), 0.0102, 0.002),
    ("head", face, only("head"), (-0.11, 1.47, -0.13), (0.11, 1.79, 0.14), 0.0062, 0.001),
    ("eyes", f_eyes, only("head"), (-0.06, 1.64, 0.04), (0.06, 1.7, 0.1), 0.004, 0.001),
    ("hair", f_hair, only("head"), (-0.11, 1.55, -0.14), (0.11, 1.8, 0.13), 0.0052, 0.001),
    ("hat", f_hat, None, (-0.2, 1.68, -0.24), (0.2, 1.87, 0.24), 0.0068, 0.001),
    ("band", f_band, None, (-0.11, 1.72, -0.13), (0.11, 1.765, 0.13), 0.0036, 0.0007),
    ("scarf", f_scarf, w_torso, (-0.13, 1.34, -0.2), (0.13, 1.56, 0.16), 0.0066, 0.001),
    ("hands", f_hand, w_hand, (-0.66, 0.78, -0.08), (0.66, 1.08, 0.1), 0.0046, 0.0008),
    ("gun", f_gun, None, (-0.03, -0.08, -0.08), (0.03, 0.1, 0.245), 0.0026, 0.0005),
]


def human(name):
    """points, faces, normals, contact shade, tint and weights of the head or of both hands, on this skeleton"""
    Z_ = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "human.npz"))
    if name == "head":
        v, F, ao = Z_["head"].astype(float), Z_["head_f"], Z_["head_ao"]
        P = np.stack([(v[:, 0] - 1.786) * 0.953, 1.6685 + (v[:, 2] - 0.766) * 0.953, 0.0695 + (-0.125 - v[:, 1]) * 0.953], -1)
        ok = P[:, 1] > 1.475
        W = only("head")(P)
        q = flip(P)
        beard = sm(-P[:, 1], -1.632, -1.6) * sm(P[:, 2], -0.005, 0.03) * sm(P[:, 1], 1.525, 1.55)
        lips = np.exp(-(((P[:, 1] - 1.5935) / 0.0075) ** 2) - (q[:, 0] / 0.021) ** 4) * (P[:, 2] > 0.08)
        tint = np.clip(0.5 * beard * (1 - lips) + 0.62 * lips, 0, 1)
    else:
        v, F, ao = Z_["hand"].astype(float), Z_["hand_f"], Z_["hand_ao"]
        al, ac, pn = 0.171 - (v[:, 2] - 0.149) * 0.87, (v[:, 0] - 1.405) * 0.87, (v[:, 1] - 0.012) * 0.87 + 0.002
        L = WR + D * al[:, None] + Z * ac[:, None] + N * pn[:, None]
        ok = np.tile(al > -0.045, 2)
        th = sm(ac - 0.15 * np.maximum(al - 0.05, 0), 0.03, 0.05) * (1 - sm(al, 0.1, 0.112)) * sm(al, 0.005, 0.035)
        f1, f2 = sm(al, 0.076, 0.094) * (1 - th), sm(al, 0.114, 0.13) * (1 - th)
        P = np.concatenate([L, L * R3(-1, 1, 1)])
        W = np.zeros((len(P), len(BONES)))
        for k, s in enumerate("LR"):
            r = slice(k * len(L), (k + 1) * len(L))
            W[r, B["th" + s]], W[r, B["f2" + s]], W[r, B["f1" + s]], W[r, B["hand" + s]] = th, f2, f1 - f2, 1 - th - f1
        F, ao, tint = np.concatenate([F, F[:, ::-1] + len(L)]), np.tile(ao, 2), np.zeros(len(P))
    F = F[ok[F].all(1)]
    keep = np.unique(F)
    F = np.searchsorted(keep, F)
    P, W, ao, tint = P[keep], W[keep], ao[keep], tint[keep]
    a = P[F]
    mid = P.mean(0) if name == "head" else np.abs(P).mean(0) * np.sign(a.mean(1) * R3(1, 0, 0) + R3(0, 1, 1))
    if np.einsum("ij,ij->", np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), a.mean(1) - mid) < 0:
        F = F[:, ::-1]
    a = P[F]
    f = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    n = np.zeros_like(P)
    for i in range(3):
        np.add.at(n, F[:, i], f)
    return P, F, n / np.maximum(length(n), 1e-12)[:, None], ao, tint, W


def main(out):
    head, blob = {"bones": [[n, p, [round(float(x), 5) for x in v]] for n, p, v in BONES], "meshes": []}, b""
    for name, f, w, lo, hi, h, e in SPEC:
        real = name in ("head", "hands")
        if real:
            P, F, n, own, skin, weight = human(name)
            w = lambda p: weight
        else:
            P, F = nets(f, lo, hi, h)
            for _ in range(3):
                P = P - grad(f, P, e) * np.clip(f(P), -h, h)[:, None] * 0.8
            n = grad(f, P, e)
        if name in ("coat", "cape", "hat", "band", "scarf"):
            E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
            for _ in range(2):
                a, m, c = np.zeros_like(P), np.zeros_like(P), np.bincount(E[:, 0], minlength=len(P))[:, None] + 1e-9
                np.add.at(a, E[:, 0], P[E[:, 1]])
                np.add.at(m, E[:, 0], n[E[:, 1]])
                P = P * 0.55 + a / c * 0.45
                n = n * 0.5 + m / c * 0.5
                n /= np.maximum(length(n), 1e-6)[:, None]
        others = [g for g in BODY if g is not f]
        fa = f if name == "gun" else (lambda p: np.minimum.reduce([g(p) for g in others])) if real else every
        ao = np.ones(len(P))
        for s, k in ((0.012, 0.3), (0.035, 0.35), (0.08, 0.35)):
            ao -= k * np.clip(1 - np.maximum(fa(P + n * s), 0) / s, 0, 1)
        if real:
            ao = ao * own
        if name in ("head", "eyes", "hair"):
            ao *= 0.55 + 0.45 * (1 - sm(P[:, 1], 1.655, 1.72))
        tint = skin if real else np.zeros(len(P))
        if name == "gun":
            m, g = gun(P)
            tint = (g < m).astype(float)
        if name == "belt":
            yy = P[:, 1] - 0.975 + 0.16 * P[:, 0]
            r = np.hypot(P[:, 0] / 0.19, P[:, 2] / 0.142)
            tint = ((r > 1.045) & (np.abs(yy) < 0.0245) & (np.abs(P[:, 0]) < 0.17)).astype(float)
        if name == "boots":
            q, a, b, c, d = boots(P)
            tint = (d < np.minimum(np.minimum(a, b), c)).astype(float)
        if name == "torso":
            tint = sm(P[:, 1], 1.455, 1.475)
        if name == "eyes":
            tint = 1 - sm(np.hypot(np.abs(P[:, 0]) - 0.0305, P[:, 1] - 1.6685), 0.0052, 0.0064)
        lo_, hi_ = P.min(0), P.max(0)
        q = np.round((P - lo_) / (hi_ - lo_) * 65535).astype(np.int64)
        planes = lambda a: np.stack([a & 255, a >> 8], 0).astype("u1").reshape(-1)
        step = lambda a: np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), a.dtype))
        extra = np.stack([np.clip(ao, 0.12, 1) * 255, tint * 255], -1).astype(np.int64)
        parts = [("pos", planes((step(q) & 65535).T)), ("nor", (step(np.round(n * 127).astype(np.int64)) & 255).T.astype("u1")), ("ext", (step(extra) & 255).T.astype("u1"))]
        if w:
            W = w(P)
            i4 = np.argsort(-W, 1)[:, :4]
            w4 = np.take_along_axis(W, i4, 1)
            w4 = np.round(w4 / w4.sum(1, keepdims=True) * 255).astype(int)
            w4[:, 0] += 255 - w4.sum(1)
            i4[w4 == 0] = 0
            parts += [("si", i4.T.astype("u1")), ("sw", w4.T.astype("u1"))]
        # each triangle is stored against the previous one: small numbers squeeze well
        Q = F
        z = lambda a: np.where(a < 0, -2 * a - 1, 2 * a)
        d = np.concatenate([np.diff(Q[:, :1], axis=0, prepend=0), Q[:, 1:] - Q[:, :1]], 1)
        e = z(d).T.reshape(-1)
        parts.append(("idx", np.stack([e & 255, (e >> 8) & 255, e >> 16], 0).astype("u1")))
        m = {"name": name, "n": len(P), "f": len(F), "lo": lo_.round(5).tolist(), "hi": hi_.round(5).tolist()}
        for k, a in parts:
            b = a.tobytes()
            m[k] = len(blob)
            blob += b
        head["meshes"].append(m)
        print(f"{name:6} {len(P):6} points {len(F):6} faces")
    blob = gzip.compress(blob, 9, mtime=0)
    j = json.dumps(head, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "wb") as o:
        o.write(np.uint32(len(j)).tobytes() + j + blob)
    print(os.path.getsize(out) // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "battle3d", "man.bin"))
