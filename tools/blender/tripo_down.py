"""Knockdown choreography shared by both Tripo exporters: fall, hit the deck, lie there, get up.

down_back   (40 frames)  blown backwards, lands on the back, sits up over the planted feet
down_front  (40 frames)  blown forwards, lands on the chest, pushes up over the hands
collapse    (28 frames)  K.O. while standing: the knees give, then the body tips on to its chest (ends in down_front's lying pose)

Frames of the two down clips (arena-down.js scrubs them by the simulation, so keep these marks):
0-12 in the air (12 = first contact), 12-22 impact and settling, 22 lying still, 22-40 getting up (40 = the idle stance).

A pose is written as if the fighter stood upright (hands relative to the shoulder, feet as offsets from the stance, pirate units) and then the
whole skeleton is turned about the hips by `p` degrees (negative = on to the back). Hands and feet can be planted on the deck instead (`rw`,
`fr`, ...), in which case their target is a floor position measured from the hips' ground point. The height comes from the skinned mesh itself:
where `g` is 1 the lowest body vertex rests on the deck (`h` then only matters for the frames blending in and out of it), so all six builds lie on the floor instead of in or above it.
"""
import math
from mathutils import Vector, Quaternion

CLIPS = dict(down_back=40, down_front=40, collapse=28)

PIRATE_TORSO = .25      # shoulder height over the hips on the rig the floor hand positions were written for
ZERO = dict(p=0, lean=0, roll=0, yaw=0, hy=0, hp=0, h=1, g=0, hx=0, rw=0, lw=0, fr=0, fl=0,
            RF=(0, 0, 0), LF=(0, 0, 0), RP=(-.12, .16, 0), LP=(-.12, -.16, 0), RFP=(0, 0, 0), LFP=(0, 0, 0))
FLAT = (.35, .93, .06)     # a held weapon lies along the deck

LIE_BACK = dict(p=-90, lean=2, hp=6, hy=-14, g=1, h=.32, R=(-.05, .2, -.09), L=(-.03, -.17, .13), RF=(.0, .05, .13), LF=(0, -.05, .0), axis=FLAT)
LIE_FRONT = dict(p=90, lean=0, hp=-6, hy=48, g=1, h=.32, R=(.02, .15, .15), L=(.0, -.15, -.15), RF=(-.02, .05, .02), LF=(-.02, -.05, .0), axis=FLAT)

KEYS = {
    'down_back': [
        (0, dict(p=-6, lean=-16, hp=-14, R=(.16, .10, -.06), L=(.16, -.10, -.04), RF=(.05, 0, .03), LF=(.02, 0, .05))),
        (4, dict(p=-34, lean=24, hp=14, h=.98, R=(.21, .06, .02), L=(.21, -.07, .04), RF=(.20, 0, .10), LF=(.26, 0, .16), axis=(.6, .5, .6))),
        (8, dict(p=-66, lean=12, hp=6, h=.66, g=.35, R=(.10, .17, .12), L=(.08, -.18, .14), RF=(.22, .02, .13), LF=(.28, -.02, .20), axis=(.2, .8, .6))),
        (12, dict(p=-86, lean=16, hp=22, g=1, h=.32, R=(.05, .2, .06), L=(.03, -.2, .08), RF=(.24, .03, .10), LF=(.33, -.03, .20), axis=(.2, .9, .3))),
        (15, dict(p=-90, lean=-3, hp=2, g=1, h=.32, R=(-.05, .22, .02), L=(-.05, -.22, .06), RF=(.31, .04, .18), LF=(.22, -.03, .09), axis=FLAT)),
        (18, dict(p=-90, lean=3, hp=10, hy=-6, g=1, h=.32, R=(-.05, .21, -.05), L=(-.04, -.2, .1), RF=(.12, .05, .08), LF=(.04, -.04, .0), axis=FLAT)),
        (22, LIE_BACK),
        (26, dict(p=-58, lean=30, hp=16, g=1, h=.32, hx=-.03, lw=.9, LP=(-.2, -.17, 0), R=(.15, .08, -.08), fr=.9, fl=.5, RFP=(.12, .01, 0), LFP=(.2, 0, 0), RF=(.05, .03, .12), LF=(.08, -.03, .06), axis=(.6, .6, .5))),
        (31, dict(p=-14, lean=34, hp=2, h=.46, hx=-.09, lw=.8, LP=(-.17, -.16, 0), R=(.17, .04, -.08), fr=1, fl=1, RFP=(.03, 0, 0), LFP=(.03, 0, 0), axis=(.75, .2, .6))),
        (36, dict(p=6, lean=20, hp=-6, h=.80, hx=-.02, R=(.15, .05, -.13), L=(.10, -.07, -.15), fr=1, fl=1, RFP=(.01, 0, 0), LFP=(.01, 0, 0))),
        (40, dict(fr=1, fl=1)),
    ],
    'down_front': [
        (0, dict(p=8, lean=-22, hp=-16, R=(-.06, .13, .04), L=(-.06, -.13, .06), RF=(-.04, 0, .03), LF=(.02, 0, .02))),
        (4, dict(p=36, lean=-14, hp=-12, h=.98, R=(.10, .14, .16), L=(.08, -.15, .18), RF=(-.10, 0, .08), LF=(-.16, 0, .14), axis=(.5, .5, .7))),
        (8, dict(p=66, lean=-10, hp=-20, h=.66, g=.35, R=(.15, .11, .16), L=(.14, -.11, .18), RF=(-.16, .02, .12), LF=(-.2, -.02, .2), axis=(.3, .8, .5))),
        (12, dict(p=84, lean=-12, hp=-24, g=1, h=.32, R=(.08, .13, .17), L=(.08, -.13, .18), RF=(-.22, .02, .12), LF=(-.28, -.02, .22), axis=(.3, .9, .2))),
        (15, dict(p=90, lean=-2, hp=-10, hy=26, g=1, h=.32, R=(.03, .16, .16), L=(.03, -.17, .1), RF=(-.13, .03, .05), LF=(-.24, -.03, .13), axis=FLAT)),
        (18, dict(p=90, lean=0, hp=-6, hy=44, g=1, h=.32, R=(.02, .16, .15), L=(.0, -.17, -.04), RF=(-.03, .05, .02), LF=(-.07, -.04, .02), axis=FLAT)),
        (22, LIE_FRONT),
        (26, dict(p=68, lean=-16, hp=-22, hy=8, g=1, h=.32, rw=1, lw=1, RP=(.24, .13, 0), LP=(.24, -.13, 0), RF=(-.04, .04, .03), LF=(-.01, -.04, .04), axis=(.5, .85, .1))),
        (31, dict(p=48, lean=12, hp=-20, h=.50, rw=1, lw=1, RP=(.24, .12, 0), LP=(.24, -.12, 0), fr=1, fl=1, RFP=(-.16, 0, 0), LFP=(.03, 0, 0), axis=(.6, .75, .2))),
        (36, dict(p=16, lean=22, hp=-12, h=.79, R=(.15, .05, -.13), L=(.12, -.06, -.16), fr=1, fl=1, RFP=(-.05, 0, 0), LFP=(.02, 0, 0))),
        (40, dict(fr=1, fl=1)),
    ],
    'collapse': [
        (0, dict(lean=-8, hp=-12, h=.98, fr=1, fl=1, R=(.03, .09, -.16), L=(.02, -.1, -.16))),
        (6, dict(p=2, lean=16, hp=26, h=.76, fr=1, fl=1, R=(.05, .06, -.22), L=(.05, -.06, -.22), axis=(.7, .2, -.6))),
        (11, dict(p=3, lean=14, hp=24, h=.56, hx=.05, fr=1, fl=1, RFP=(-.14, .01, 0), LFP=(-.14, -.01, 0), R=(.03, .07, -.22), L=(.03, -.07, -.22), axis=(.8, .3, -.4))),
        (15, dict(p=8, lean=20, hp=28, h=.54, hx=.06, fr=1, fl=1, RFP=(-.15, .02, 0), LFP=(-.15, -.02, 0), R=(.04, .06, -.22), L=(.04, -.06, -.22), axis=(.8, .4, -.3))),
        (20, dict(p=58, lean=4, hp=0, h=.36, g=.5, hx=.05, fr=.7, fl=.7, RFP=(-.2, .02, 0), LFP=(-.2, -.02, 0), R=(.1, .1, .06), L=(.08, -.12, -.02), axis=(.6, .8, 0))),
        (24, dict(p=90, lean=-6, hp=-12, hy=30, g=1, h=.32, R=(.04, .15, .15), L=(.03, -.16, -.06), RF=(-.12, .04, .05), LF=(-.07, -.05, .03), axis=FLAT)),
        (28, LIE_FRONT),
    ],
}


def curve(keys, t):
    """Catmull-Rom through (frame, value) keys, still at both ends and through the lying pose."""
    vals = [Vector(v) if isinstance(v, (tuple, list, Vector)) else v for _, v in keys]
    ts = [k for k, _ in keys]
    n = len(keys)
    t = min(max(t, ts[0]), ts[-1])
    i = 0
    while i < n - 2 and t > ts[i + 1]:
        i += 1
    h = ts[i + 1] - ts[i]
    u = (t - ts[i]) / h

    def tangent(j):
        if j in (0, n - 1) or ts[j] == 22:
            return vals[j] * 0
        return (vals[j + 1] - vals[j - 1]) * (1 / (ts[j + 1] - ts[j - 1]))
    u2, u3 = u * u, u * u * u
    return vals[i] * (2 * u3 - 3 * u2 + 1) + tangent(i) * h * (u3 - 2 * u2 + u) + vals[i + 1] * (3 * u2 - 2 * u3) + tangent(i + 1) * h * (u3 - u2)


def sample(name, frame, right, left, axis):
    base = dict(ZERO, R=tuple(right), L=tuple(left), axis=tuple(axis))
    keys = [(f, dict(base, **d)) for f, d in KEYS[name]]
    out = {}
    for k in base:
        v = curve([(f, d[k]) for f, d in keys], frame)
        out[k] = max(0, min(1, v)) if k in ('g', 'rw', 'lw', 'fr', 'fl') else v
    out['axis'].normalize()
    return out


class Down:
    """Turns an upright solve into a lying one. `rig`: hip (rest hip centre once standing), floor, ankle (height of the ankle over the deck),
    leg / arm scale, stance (the two standing ankle positions), palm (hand height when planted)."""

    def __init__(self, rig, s):
        self.rig, self.s = rig, s
        self.tilt = 0.0
        self.nod = 0.0             # extra head pitch (degrees) once the tilt is used up
        self.lift = [0.0, 0.0]     # extra ankle height that keeps each boot out of the deck
        self.raise_ = [0.0, 0.0]   # the same for the wrists: fingers reach lower than the wrist the solver places
        self.pivot = Vector(rig['hip'])
        stand = self.pivot.z - rig['floor']
        self.h = Vector((self.pivot.x + s['hx'] * rig['leg'], self.pivot.y, rig['floor'] + stand * s['h']))
        self.free = self.h.z       # hip height before settling: `g` blends from here to resting on the deck
        self.turn()

    def turn(self):
        self.q = Quaternion((0, 1, 0), math.radians(self.s['p'] + self.tilt))
        self.back = self.q.inverted()

    def world(self, v):
        return self.h + self.q @ (v - self.pivot)

    def body(self, v):
        return self.pivot + self.back @ (v - self.h)

    def foot(self, i, target):
        rig, s = self.rig, self.s
        w = s[('fr', 'fl')[i]]
        at = self.world(target)
        if w > 0:
            plant = rig['stance'][i] + s[('RFP', 'LFP')[i]] * rig['leg']
            at = at.lerp(plant, w)
        if s['g'] > .5 or w > 0:
            at.z = max(at.z, rig['floor'] + rig['ankle'] * (.55 + .45 * w)) + self.lift[i]
        return self.body(at)

    def hand(self, i, target, shoulder):
        rig, s = self.rig, self.s
        w = s[('rw', 'lw')[i]]
        at = self.world(target)
        if w > 0:       # swing round the shoulder: a straight line from here to the deck can pass through it and flip the arm
            plant = Vector((self.pivot.x, self.pivot.y, rig['floor'] + rig['palm'])) + s[('RP', 'LP')[i]] * rig['arm_body']
            centre = self.world(shoulder)
            a, b, out = at - centre, plant - centre, self.q @ Vector((0, 1 - 2 * i, 0))
            way = a.normalized() * (1 - w) + b.normalized() * w + out * (2.4 * w * (1 - w))
            at = centre + way.normalized() * (a.length * (1 - w) + b.length * w)
        if s['g'] > .3 or w > 0:
            at.z = max(at.z, rig['floor'] + rig['palm']) + self.raise_[i]
        # Never fold the arm shut against the shoulder (its direction would flip from frame to frame): slide the hand outwards along the deck.
        centre = self.world(shoulder)
        d = at - centre
        least = .66 * rig['arm_len'] * min(1, abs(s['p'] + self.tilt) / 25)
        if d.length < least:
            flat = Vector((d.x, d.y, 0)) + self.q @ Vector((0, 1 - 2 * i, 0)) * (least - d.length)
            flat = flat.normalized() * math.sqrt(max(0, least * least - d.z * d.z))
            at = Vector((centre.x + flat.x, centre.y + flat.y, at.z))
        return self.body(at)

    def elbow(self, i, pole, target, shoulder):
        """Bend direction of the elbow. Sideways-out loses its meaning when the arm itself points sideways, so lean it there, away from
        the deck: forwards on the back, backwards on the chest."""
        lying = max(-1, min(1, (self.s['p'] + self.tilt) / 25))
        side = (target - shoulder).normalized().dot(Vector((0, 1 - 2 * i, 0)))
        return pole + Vector((-1.6 * lying * side * side, 0, 0))

    def boot(self, i):
        """Extra turn for the foot bone: flat on the deck when planted, toes stretched out behind when lying on the chest."""
        w = self.s[('fr', 'fl')[i]]
        toes = max(0, min(1, (self.s['p'] - 30) / 50)) * (1 - w)
        return Quaternion((0, 1, 0), math.radians(62 * toes)) @ Quaternion().slerp(self.back, w)

    def sole(self, i):
        """How far a boot without its own foot bone leaves the line of the shin (0) for flat on the deck (1)."""
        return self.s[('fr', 'fl')[i]]

    def weapon(self, axis):
        k = min(1, abs(self.s['p'] + self.tilt) / 50)
        return axis.lerp(self.back @ axis, k).normalized()

    def ground(self, body_low, head_low, boots, hands, head_reach):
        """One correction step from the measured mesh. Returns True when it is good enough."""
        g = self.s['g']
        floor = self.rig['floor']
        rest = self.h.z + floor - body_low          # hip height at which the body just touches the deck
        move = (rest if rest > self.free else self.free + (rest - self.free) * g) - self.h.z
        self.h.z += move
        sink = floor - .012 - (head_low + move)
        if g > .9 and sink > .004 and abs(self.tilt) < 15:      # big hair or a cap props the shoulders up
            step = math.degrees(math.atan2(sink, max(.15, head_reach)))
            sign = 1 if self.s['p'] < 0 else -1
            self.tilt = max(-15, min(15, self.tilt + sign * step))
            self.turn()
            return False
        if g > .9 and sink > .004 and abs(self.nod) < 40:       # still too low: the neck gives the rest
            step = math.degrees(math.atan2(sink, max(.08, head_reach * .5)))
            self.nod = max(-40, min(40, self.nod + (step if self.s['p'] < 0 else -step)))
            return False
        clear = True
        if g > .5 or self.s['fr'] > 0:
            for i, low in enumerate(boots):
                sunk = floor - .006 - (low + move)
                if sunk > .004 and self.lift[i] < .14:
                    self.lift[i] = min(.14, self.lift[i] + sunk)
                    clear = False
        for i, low in enumerate(hands):
            if g > .3 or self.s[('rw', 'lw')[i]] > 0:
                sunk = floor - .006 - (low + move)
                if sunk > .004 and self.raise_[i] < .16:
                    self.raise_[i] = min(.16, self.raise_[i] + sunk)
                    clear = False
        return clear and abs(move) < .003


class Probe:
    """Lowest points of the skinned body in armature space: torso with the thighs, and the head with its hair. Arms, shins and boots do
    not count towards the body: a boot tip a hair too low must lift that foot, not push the hips up."""

    def __init__(self, bpy, arm, ob, head_bones, arm_bones, shins, hands):
        import numpy as np
        self.bpy, self.ob, self.np = bpy, ob, np
        self.to_arm = np.array(arm.matrix_world.inverted() @ ob.matrix_world)
        names = {g.index: g.name for g in ob.vertex_groups}
        limb_bones = arm_bones | shins[0] | shins[1]
        head, limb, boot, hand = [], [], ([], []), ([], [])
        for v in ob.data.vertices:
            total = sum(g.weight for g in v.groups) or 1
            head.append(sum(g.weight for g in v.groups if names[g.group] in head_bones) / total > .5)
            limb.append(sum(g.weight for g in v.groups if names[g.group] in limb_bones) / total > .5)
            for i in (0, 1):
                boot[i].append(sum(g.weight for g in v.groups if names[g.group] in shins[i]) / total > .6)
                hand[i].append(sum(g.weight for g in v.groups if names[g.group] in hands[i]) / total > .6)
        self.hand = [np.array(h) for h in hand]
        self.boot = [np.array(b) for b in boot]
        self.head = np.array(head)
        self.torso = ~self.head & ~np.array(limb)

    def heights(self):
        np = self.np
        ev = self.ob.evaluated_get(self.bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, dtype=np.float32)
        me.vertices.foreach_get('co', co)
        ev.to_mesh_clear()
        co = co.reshape(-1, 3)
        return co @ self.to_arm[2, :3] + self.to_arm[2, 3]

    def floor(self):
        return float(self.np.percentile(self.heights(), .4))

    def low(self):
        z = self.heights()
        return float(self.np.percentile(z[self.torso], .6)), float(self.np.percentile(z[self.head], 1.5)), [float(self.np.percentile(z[b], 1)) for b in self.boot], [float(self.np.percentile(z[h], 3)) for h in self.hand]


def solve(down, probe, head_reach, once):
    """Pose with `once(down)`, then settle the body on the deck."""
    for n in range(14):
        once(down)
        low = probe.low()
        if down.ground(*low, head_reach):
            return
    if down.s['g'] > .9:
        print('UNSETTLED', round(down.s['p']), round(down.tilt, 1), round(down.nod, 1), down.lift, down.raise_)


def lay(down, root, update):
    from mathutils import Matrix
    root.matrix = Matrix.Translation(down.h) @ down.q.to_matrix().to_4x4() @ Matrix.Translation(-down.pivot) @ root.matrix
    update()
