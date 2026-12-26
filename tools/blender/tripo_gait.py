"""Running for both Tripo exporters, in the pirate IK frame (X forward, Y right, Z up): run, starting, stopping, turning back.

run                 16 frames, one cycle = two steps. Foot 0 lands at t = 0, foot 1 at t = .5; between a push-off and the next landing
                    nobody touches the deck.
run_start(_b)        9 frames, ends in run's t = 0 (_b: the other leg, ends in t = .5). Frame f shows the run's own phase
                    PUSH * (f/9 - 1), so the pushing foot stands still when the game scrubs the clip by distance (arena-gait.js).
brake               14 frames: heels dug in from the first frame, held to about 6, then a step back into the ready stance.
turn_skid           12 frames: 0-3 braced against the old direction (played by time), 3-12 the push-off of run_start (by distance).

GAITS holds what the game must know: `front` and `back` are where the ball of the foot lands and leaves (from the hip), `duty` the share
of the cycle it stands. Ground covered per cycle = (front + back) / duty, mirrored in arena-tripo.js. Change one, change both.

A planted boot is settled on the skinned mesh itself (class Soles): the scans' boots differ a lot in length and two rigs have no foot bone, so
the ankle is moved until the ball of that boot stands exactly on its mark on the deck.
"""
from math import sin, cos, pi, radians
from mathutils import Matrix, Quaternion, Vector

CLIPS = dict(run_start=9, run_start_b=9, brake=14, turn_skid=12)
BAKED = {'run'} | set(CLIPS)
PUSH = .36            # share of a run cycle that run_start covers
STAND = .02
BALL, SOLE = .09, .03      # ankle to ball of the foot, forward and down; Soles measures the first on each rig

GAITS = {
    # hip: ride height at the landing, dip under load, hop between steps, kick / knee: ankle lift behind and in front, off: heel angle of the
    # push-off, lean: chest, tilt: the hips' share of it
    'sword':       dict(duty=.34, front=.11, back=.37, hip=-.012, dip=.026, hop=.03, kick=.215, knee=.15, reach=.2, off=60, lean=64, tilt=43, yaw=13, roll=3),
    'swordshield': dict(duty=.36, front=.12, back=.31, hip=-.012, dip=.024, hop=.022, kick=.19, knee=.145, reach=.2, off=56, lean=48, tilt=30, yaw=8, roll=4),
    'fist':        dict(duty=.27, front=.11, back=.31, hip=-.012, dip=.03, hop=.05, kick=.23, knee=.17, reach=.2, off=60, lean=50, tilt=30, yaw=20, roll=6),
    'gun':         dict(duty=.34, front=.12, back=.36, hip=-.012, dip=.024, hop=.034, kick=.225, knee=.17, reach=.2, off=60, lean=43, tilt=28, yaw=12, roll=3),
    'kick':        dict(duty=.32, front=.17, back=.32, hip=-.034, dip=.026, hop=.032, kick=.2, knee=.17, reach=.25, off=64, lean=34, tilt=31, yaw=7, roll=3),
    'staff':       dict(duty=.32, front=.10, back=.33, hip=-.01, dip=.02, hop=.062, kick=.24, knee=.2, reach=.17, off=62, lean=40, tilt=26, yaw=10, roll=5),
}


def stride(style):
    g = GAITS[style]
    return (g['front'] + g['back']) / g['duty']


def smooth(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


def curve(keys, t, v0=0., v1=0.):
    """Hermite through (time, value) keys, value a number or a tuple; v0 / v1 are the slopes of the first component at the ends."""
    ts = [k for k, _ in keys]
    vals = [Vector(v) if isinstance(v, tuple) else v for _, v in keys]
    n = len(keys)
    t = min(max(t, ts[0]), ts[-1])
    i = 0
    while i < n - 2 and t > ts[i + 1]:
        i += 1

    def slope(j):
        if j in (0, n - 1):
            v = v0 if j == 0 else v1
            return Vector((v,) + (0,) * (len(vals[j]) - 1)) if isinstance(vals[j], Vector) else v
        return (vals[j + 1] - vals[j - 1]) * (1 / (ts[j + 1] - ts[j - 1]))
    h = ts[i + 1] - ts[i]
    u = (t - ts[i]) / h
    u2, u3 = u * u, u * u * u
    return vals[i] * (2 * u3 - 3 * u2 + 1) + slope(i) * h * (u3 - 2 * u2 + u) + vals[i + 1] * (-2 * u3 + 3 * u2) + slope(i + 1) * h * (u3 - u2)


def planted(x, pitch):
    """Ankle offset (forward, up) with the ball of the foot on the deck at x and the heel raised by `pitch` degrees."""
    a = radians(pitch)
    if pitch < 0:          # toes up: the heel is the pivot
        return x + SOLE * sin(a), .028 * -sin(a)
    return x + BALL * (1 - cos(a)) + SOLE * sin(a), BALL * sin(a) + SOLE * (cos(a) - 1)


def run_foot(g, u):
    """One foot over a cycle from its landing: forward, up, boot pitch (toes down > 0), how far the sole ignores the line of the shin (only
    matters for a rig without a foot bone), where its ball must stand on the deck (None in the air)."""
    u %= 1
    d, F, B = g['duty'], g['front'], g['back']
    speed = -(F + B) / d
    if u <= d:
        pitch = -7 * (1 - smooth(u / d * 5)) + g['off'] * smooth((u / d - .42) / .58)
        x, z = planted(F + speed * u, pitch)
        return x, z, pitch, 1, F + speed * u
    x0, z0 = planted(-B, g['off'])
    s = (u - d) / (1 - d)
    x, z, p = curve([(0, (x0, z0, g['off'])), (.24, (-B * .98, g['kick'], 88)), (.48, (-.04, g['kick'] * .82, 46)),
                     (.72, (g['reach'], g['knee'], 4)), (.9, (F + .075, .05, -14)), (1, (F, .003, -7))], s, speed * (1 - d), speed * (1 - d))
    return x, max(z, 0), p, 1 - smooth(s * 5) + smooth((s - .78) / .2), None


def level(x, y, z, lean):
    """A hand offset given upright, in the frame of a chest that leans forward."""
    a = radians(lean)
    return Vector((x * cos(a) - z * sin(a), y, x * sin(a) + z * cos(a)))


def swing(angle, radius, y, lean):
    """A bent arm swung about the shoulder like a pendulum: degrees forward of straight down."""
    a = radians(angle)
    return level(radius * sin(a), y, -radius * cos(a), lean)


def carry(style, c, s, lean):
    """Arms and weapon over the run; c = 1 when foot 0 leads, s a quarter cycle later."""
    if style == 'sword':          # the blade trails low behind, the free arm drives
        return (level(-.13 - .02 * c, .12, -.165 + .014 * s, lean), swing(12 + 66 * c, .185, -.08, lean), Vector((-.9, .32 + .05 * c, -.06 + .08 * s)))
    if style == 'swordshield':    # shield before the chest, sword low behind
        return (level(-.115 - .02 * c, .13, -.18 + .01 * s, lean), level(.175, .03 + .02 * c, -.035 + .014 * s, lean), Vector((-.88, .4, .1 + .06 * s)))
    if style == 'fist':           # big pumping fists
        return swing(14 - 78 * c, .195, .09, lean), swing(14 + 78 * c, .195, -.09, lean), None
    if style == 'gun':            # muzzle up beside the shoulder
        return (level(.03, .155, .0 + .02 * s, lean), swing(10 + 68 * c, .18, -.08, lean), Vector((-.12 + .08 * s, .22, 1)))
    if style == 'kick':
        return Vector((.04, .08, -.23)), Vector((.04, -.08, -.23)), None
    return (level(-.10 - .015 * c, .12, -.165 + .016 * s, lean), swing(12 + 60 * c, .18, -.09, lean), Vector((-.74, .2, .6 + .06 * s)))


def run_pose(style, t, body, feet):
    g = GAITS[style]
    for i in (0, 1):
        x, z, body['boot'][i], body['sole'][i], body['ball'][i] = run_foot(g, t + i * .5)
        feet[i].x += x
        feet[i].z += z
        u = (t + i * .5) % 1
        body['swing'][i] = (u - g['duty']) / (1 - g['duty']) if u > 1e-6 else 1
    down, step = 2 * g['duty'], 2 * t % 1       # share of a step spent on the deck
    ride = -g['dip'] * sin(pi * step / down) if step < down else g['hop'] * sin(pi * (step - down) / (1 - down))
    c, s = cos(2 * pi * (t + .07)), sin(2 * pi * (t + .07))
    body.update(dz=STAND + g['hip'] + ride, dx=.02, dy=.006 * s, tilt=g['tilt'], hips=-11 * c, lean=g['lean'] + 60 * ride,
                yaw=g['yaw'] * c, roll=-g['roll'] * c)
    body['head_yaw'] = -.35 * body['yaw']
    body['head_pitch'] = -.4 * body['lean'] + (13 if style == 'fist' else 5)
    return carry(style, c, s, body['lean'])


def start_pose(style, f, side, body, feet, sweep=0.):
    """Frame f of 9 of a push-off; `side` is the leg that swings through and lands. sweep: how far behind that leg starts."""
    right, left, axis = run_pose(style, (side * .5 + PUSH * (f / 9 - 1)) % 1, body, feet)
    w = smooth(f / 4.5)
    foot = feet[side]
    stance = Vector((-.19, foot.y, -.4191))
    foot.x = stance.x - sweep * (1 - smooth(f / 3.5)) + (foot.x - stance.x) * w
    foot.z = stance.z + (foot.z - stance.z) * w
    body['boot'][side] *= w
    body['ball'][side] = None
    body['sole'][side] = max(body['sole'][side], 1 - w)
    body['loose'][side] = w
    body['lean'] += curve([(0, -9), (2, 9), (5, 13), (9, 0)], f)
    body['head_pitch'] -= .4 * curve([(0, -9), (2, 9), (5, 13), (9, 0)], f)
    body['tilt'] += curve([(0, -8), (2, 4), (5, 9), (9, 0)], f)
    body['hips'] *= w
    body['dz'] += curve([(0, -.07), (2, -.075), (5, -.006), (9, 0)], f)
    body['dx'] += curve([(0, -.02), (2, .01), (5, .05), (9, 0)], f)
    return right, left, axis


DIG = dict(sword=.24, swordshield=.24, fist=.24, gun=.24, kick=.215, staff=.24)      # how far ahead the heel digs in
BRAKE = {   # right hand, left hand, weapon in the skid
    'sword':       ((-.10, .19, -.02), (.12, -.19, .03), (-.55, .8, .25)),
    'swordshield': ((-.09, .19, -.06), (.17, -.045, .02), (-.5, .85, .1)),
    'fist':        ((.03, .21, .05), (.09, -.2, .1), None),
    'gun':         ((.05, .13, .06), (.05, -.22, .0), (.1, .3, 1)),
    'kick':        ((.04, .08, -.23), (.04, -.08, -.23), None),
    'staff':       ((.09, .17, -.01), (.03, -.21, .05), (.2, .85, .5)),
}


def animate(name, t, style, body, feet, right, left, axis):
    """Fill body and feet for one frame; hands and weapon axis come in as in the ready stance and go out as posed."""
    ready = axis.copy()
    idle_r, idle_l = right.copy(), left.copy()
    feet[0].x = feet[1].x = -.19
    feet[0].z = feet[1].z = -.4191
    body.update(yaw=0, lean=0, roll=0, dx=0, dy=0, dz=STAND, head_yaw=0, head_pitch=0, tilt=0, hips=0,
                boot=[0, 0], sole=[1, 1], ball=[None, None], swing=[0, 0], loose=[1, 1])
    if name == 'brake':
        feet[0].y, feet[1].y = .105, -.105
        R, L, A = BRAKE[style]
        f = t * CLIPS['brake']
        hold = curve([(0, .92), (1.5, 1.06), (6, .94), (10.5, .2), (14, 0)], f)
        step = lambda a, b: smooth((f - a) / (b - a))
        lead, rear = 1 - step(7.5, 11), 1 - step(10, 13)
        sit = 1.25 if style == 'kick' else 1
        body.update(lean=-22 * hold * sit, tilt=-14 * hold * sit, dx=-.08 * hold, dz=STAND - .135 * hold, yaw=-16 * hold, roll=-5 * hold,
                    head_pitch=15 * hold, head_yaw=9 * hold)
        feet[0].x += DIG[style] * lead
        feet[0].y += .02 * lead
        feet[0].z += .035 * sin(pi * step(7.5, 11)) + .012 * min(1, lead * 1.3)
        feet[1].x += .055 * rear
        feet[1].y -= .035 * rear
        feet[1].z += .03 * sin(pi * step(10, 13))
        body['boot'][0] = -24 * lead
        body['boot'][1] = 16 * rear * hold
        body['ball'] = [DIG[style] * lead if lead in (0, 1) else None, .055 * rear if rear in (0, 1) else None]
        arms = min(1, max(0, hold))
        right, left = idle_r.lerp(Vector(R), arms), idle_l.lerp(Vector(L), arms)
        if A:
            axis = ready.normalized().slerp(Vector(A).normalized(), arms)
        return right, left, axis.normalized()
    feet[0].y, feet[1].y = .08, -.08
    if name == 'run':
        right, left, arm = run_pose(style, t, body, feet)
    elif name == 'turn_skid':
        f = t * CLIPS['turn_skid']
        right, left, arm = start_pose(style, max(0, f - 3), 0, body, feet, sweep=.2 if style == 'kick' else .3)
        w = 1 - smooth((f - 2) / 4)
        body['lean'] += -10 * w
        body['dz'] += (.05 if style == 'kick' else -.035) * w      # long shins: any lower and he kneels
        body['roll'] += -9 * w
        body['boot'][0] += 22 * (1 - smooth((f - 3) / 3))
        feet[0].y += .06 * w
        feet[1].y -= .03 * w
        if style != 'kick':
            left = left.lerp(Vector((.07, -.2, .02)), w)
    else:
        right, left, arm = start_pose(style, t * 9, 0 if name == 'run_start' else 1, body, feet)
    return right, left, (Vector(arm) if arm else axis).normalized()


def pelvis(body, root, hip, update):
    """Tip and turn the hips themselves (the legs are solved afterwards, so the feet stay). Returns the hips' turn, the base of the spine."""
    if not body.get('tilt') and not body.get('hips'):
        return Quaternion()
    q = Quaternion((0, 0, 1), radians(body['hips'])) @ Quaternion((0, 1, 0), radians(body['tilt']))
    root.matrix = Matrix.Translation(hip) @ q.to_matrix().to_4x4() @ Matrix.Translation(-hip) @ root.matrix
    update()
    return q


class Soles:
    """The boots of the skinned mesh. Built in the ready stance; `shins` are the bone names of the two lower legs, `leg` the leg scale, `ankle` how far forward
    the ankles stand."""

    def __init__(self, bpy, arm, ob, shins, leg, ankle):
        import numpy as np
        global BALL
        self.np, self.bpy, self.ob, self.leg = np, bpy, ob, leg
        self.to_arm = np.array(arm.matrix_world.inverted() @ ob.matrix_world)
        names = {g.index: g.name for g in ob.vertex_groups}
        self.boot = [np.array([i for i, v in enumerate(ob.data.vertices) if sum(g.weight for g in v.groups if names[g.group] in s) > .6]) for s in shins]
        co = self.points()
        self.floor, self.ball, self.mark, self.shift = [], [], [], {}
        for b in self.boot:
            p = co[b]
            low = self.low(p)
            sole = b[p[:, 2] < low + .03 * leg]
            x = co[sole][:, 0]
            a, z = np.percentile(x, 3), np.percentile(x, 97)
            ball = sole[(x > a + .6 * (z - a)) & (x < a + .92 * (z - a))]
            self.floor.append(low)
            self.ball.append(ball)
            self.mark.append(float(co[ball][:, 0].mean()))
        BALL = max(.05, sum(self.mark) / 2 - ankle) / leg
        print('SOLES floor', self.floor, 'ball', round(BALL, 3))

    def points(self):
        np = self.np
        ev = self.ob.evaluated_get(self.bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        co = np.empty(len(me.vertices) * 3, dtype=np.float32)
        me.vertices.foreach_get('co', co)
        ev.to_mesh_clear()
        return co.reshape(-1, 3) @ self.to_arm[:3, :3].T + self.to_arm[:3, 3]

    def low(self, p):
        return float(self.np.percentile(p[:, 2], 1.2))

    def settle(self, name, style, t, arms, feet, once):
        """Pose the clip and move each ankle until its boot stands on its mark. In the air it only has to stay clear of the deck, and
        carries the correction of the push-off over into that of the landing, so nothing jumps."""
        def solve(name, t, carry):
            body, at = {}, [f.copy() for f in feet]
            right, left, axis = animate(name, t, style, body, at, *[Vector(a) for a in arms])
            total = [Vector((0, 0, 0)), Vector((0, 0, 0))]
            for i in (0, 1):
                if carry and body['ball'][i] is None:
                    s = smooth(body['swing'][i])
                    total[i] = (self.shift[(i, 1)] * (1 - s) + self.shift[(i, 0)] * s) * body['loose'][i] * (name != 'brake')
                    at[i] += total[i]
            for n in range(6):
                once(body, at, right.copy(), left.copy(), axis.copy())
                co, worst = self.points(), 0
                for i in (0, 1):
                    up = (self.floor[i] - self.low(co[self.boot[i]])) / self.leg
                    along = 0
                    if body['ball'][i] is not None:
                        along = (self.mark[i] - float(co[self.ball[i]][:, 0].mean())) / self.leg + body['ball'][i]
                    elif up < 0:
                        continue
                    move = Vector((along, 0, up))
                    at[i] += move
                    total[i] += move
                    if total[i].length > .14:      # out of the leg's reach: stop pulling
                        at[i] -= move
                        total[i] -= move
                    worst = max(worst, move.length)
                if worst < .002:
                    break
            else:
                print('UNSETTLED', name, round(t, 3), round(worst, 3))
            return total
        if not self.shift:
            d = GAITS[style]['duty']
            for i in (0, 1):
                self.shift[(i, 0)] = solve('run', (i * .5) % 1, False)[i]
                self.shift[(i, 1)] = solve('run', (d - 1e-6 + i * .5) % 1, False)[i]
            print('SHIFT', {k: [round(c, 3) for c in v] for k, v in self.shift.items()})
        solve(name, t, True)
