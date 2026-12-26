"""Holding and throwing an opponent: one personal hold and two throws per fighting style, shared by both Tripo exporters.

hold        (24 frames, loops)  standing with the victim: the strong pose, straining a little
hold_walk   (24 frames, loops)  the same grip over the walking stride of carry_walk (the cook hops: his other foot is busy)
throw_fwd   (16 frames)         J: starts in `hold`; frame 10 is the moment the victim leaves (BEAT), then the follow-through
throw_high  (16 frames)         U: the same marks
held        (24 frames, loops)  the victim: struggling, written upright; the game lays the whole body where the holder has him
flung       (8 frames, loops)   the victim once the throw has him: stretched out by the swing, legs straight, arms trailing

Whole-body turns, leaps and dives are not in here: arena-throws.js applies them to the model, in step with these frames.
Units and frame as everywhere: X forward, Y to the weapon side, Z up; hands from the shoulder, feet as offsets from the stance, pirate units.
"""
from math import sin, cos, pi
from mathutils import Vector

CLIPS = dict(hold=24, hold_walk=24, throw_fwd=16, throw_high=16, held=24, flung=8)
BEAT = 10

REST = dict(yaw=0, lean=0, roll=0, dx=0, dy=0, dz=0, hy=0, hp=0, RF=(0, 0, 0), LF=(0, 0, 0))
HOLD = {
    # overhead, lengthwise: one hand under the shoulders, one under the thighs, so both show from the side
    'sword': dict(R=(.125, -.05, .222), L=(-.085, .05, .225), axis=(-.1, .97, .2), lean=-4, dz=-.012, hp=4, RF=(-.05, .02, 0), LF=(.08, -.02, 0)),
    # one-armed press on the shield, the sword resting low at his side
    'swordshield': dict(L=(.03, .06, .255), R=(.02, .12, -.17), axis=(.3, .62, -.6), lean=-3, roll=-5, dz=-.01, hp=5, RF=(-.05, .035, 0), LF=(.06, -.03, 0)),
    # bear hug, leaning back under the load
    'fist': dict(R=(.19, -.015, .015), L=(.19, .015, -.01), lean=-13, dz=-.03, hp=6, hy=24, RF=(-.03, .05, 0), LF=(.05, -.05, 0)),
    # by the collar at arm's length, the muzzle at his belly
    'gun': dict(L=(.215, .055, .135), R=(.045, .03, -.095), axis=(.98, -.06, .16), yaw=12, lean=-1, dz=-.012, hy=-8, RF=(-.08, .02, 0), LF=(.06, -.02, 0)),
    # balanced on the sole, hands in the pockets
    'kick': dict(lean=-21, roll=-4, dz=.0, dx=-.03, hp=8, RF=(.33, -.045, .50), LF=(-.01, .035, 0)),
    # the staff lifted in front of him, nobody touching anybody
    'staff': dict(R=(.15, -.03, .02), axis=(.32, 0, .95), lean=-5, dz=.0, hp=5, RF=(-.07, .02, 0), LF=(.07, -.02, 0)),
}
FWD = {
    # giant swing: takes him by the ankles, one whole turn (the game turns the model), lets go in a lunge
    'sword': {3: dict(R=(.20, -.075, -.03), L=(.20, .075, -.03), axis=(-.35, .9, .2), lean=8, dz=-.085, RF=(-.05, .03, 0), LF=(.09, -.03, 0)),
              5: dict(R=(.235, -.08, .0), L=(.235, .08, .0), axis=(-.35, .9, .2), lean=-13, dz=-.06, RF=(.02, .0, .10), LF=(.03, -.01, 0)),
              7.5: dict(R=(.24, -.08, .01), L=(.24, .08, .01), axis=(-.35, .9, .2), lean=-16, dz=-.05, RF=(-.02, .01, 0), LF=(.02, .0, .09)),
              10: dict(R=(.225, -.02, .09), L=(.225, .02, .09), axis=(.3, .8, .5), lean=15, dz=-.055, dx=.05, RF=(-.11, .02, 0), LF=(.17, -.02, 0)),
              13: dict(R=(.21, .02, -.03), L=(.20, -.03, -.03), axis=(.7, .6, .1), lean=24, dz=-.075, dx=.07, hp=-10, RF=(-.12, .02, 0), LF=(.17, -.02, 0)),
              16: dict(R=(.17, .025, -.12), L=(.12, -.035, -.14), axis=(.75, .1, .6), lean=9, dz=-.03, dx=.03, RF=(-.05, .01, 0), LF=(.09, -.01, 0))},
    # draws back, steps in and plants him flat on the deck with the shield arm
    'swordshield': {3: dict(L=(-.07, .04, .25), R=(.0, .13, -.12), axis=(.1, .8, -.5), lean=-15, dz=-.02, hp=8, RF=(-.06, .035, 0), LF=(.07, -.03, .05)),
                    6.5: dict(L=(.13, .04, .22), R=(-.03, .14, -.08), axis=(-.2, .9, -.2), lean=4, dz=-.03, dx=.04, RF=(-.08, .035, 0), LF=(.20, -.03, .045)),
                    10: dict(L=(.215, .03, -.155), R=(-.07, .15, -.02), axis=(-.6, .7, .2), lean=39, yaw=10, dz=-.135, dx=.10, hp=-18, RF=(-.13, .04, 0), LF=(.24, -.03, 0)),
                    13: dict(L=(.215, .02, -.14), R=(-.07, .15, -.02), axis=(-.6, .7, .2), lean=39, yaw=11, dz=-.145, dx=.10, hp=-24, RF=(-.13, .04, 0), LF=(.24, -.03, 0)),
                    16: dict(L=(.14, -.02, -.13), R=(.07, .07, -.13), axis=(.4, .4, .7), lean=16, yaw=4, dz=-.06, dx=.05, hp=-8, RF=(-.07, .02, 0), LF=(.13, -.02, 0))},
    # squats under him, leaps, and drives him into the deck with his own weight on top
    'fist': {3: dict(R=(.18, -.015, .0), L=(.18, .015, -.02), lean=2, dz=-.16, hp=8, RF=(-.04, .08, 0), LF=(.04, -.08, 0)),
             6: dict(R=(.19, -.015, .03), L=(.19, .015, .0), lean=-14, dz=.03, hp=6, RF=(-.16, .03, .10), LF=(-.02, -.03, .16)),
             10: dict(R=(.20, .01, .05), L=(.20, -.01, .05), lean=6, dz=.0, hp=-22, RF=(-.10, .05, .12), LF=(.04, -.05, .20)),
             12.5: dict(R=(.15, .07, .06), L=(.15, -.07, .06), lean=10, dz=-.03, hp=-14, RF=(.0, .06, .12), LF=(.05, -.06, .12)),
             16: dict(R=(.11, .07, -.02), L=(.12, -.07, .0), lean=12, dz=-.11, hp=-6, RF=(-.02, .05, 0), LF=(.05, -.05, 0))},
    # pulls the pistol back, jams it into his belly, fires
    'gun': {3.5: dict(L=(.17, .05, .12), R=(-.075, .06, -.07), axis=(.98, -.05, .15), yaw=22, lean=-9, dz=-.03, hy=-14, RF=(-.10, .02, 0), LF=(.06, -.02, 0)),
            7.5: dict(L=(.20, .05, .13), R=(.10, .0, -.07), axis=(1, -.05, .12), yaw=2, lean=6, dz=-.05, dx=.03, hy=0, RF=(-.10, .02, 0), LF=(.10, -.02, 0)),
            10: dict(L=(.21, .0, .11), R=(.155, -.01, -.045), axis=(1, -.03, .16), yaw=-8, lean=10, dz=-.055, dx=.05, hy=4, RF=(-.10, .02, 0), LF=(.12, -.02, 0)),
            12: dict(L=(.10, -.14, .06), R=(.12, .02, .12), axis=(.45, .0, .9), yaw=-4, lean=-15, roll=-3, dz=-.05, dx=-.03, hp=6, RF=(-.13, .03, 0), LF=(.10, -.03, 0)),
            16: dict(L=(.09, -.09, -.08), R=(.13, .03, .03), axis=(.3, .0, .95), lean=-5, dz=-.02, hp=2, RF=(-.06, .02, 0), LF=(.05, -.02, 0))},
    # flicks him off the sole, one turn on the standing leg (the game turns the model), and the heel sends him off
    'kick': {2.5: dict(lean=-12, roll=-4, dz=-.05, RF=(.27, -.045, .42), LF=(-.01, .035, 0)),
             4: dict(lean=-24, roll=-5, dz=.0, hp=8, RF=(.30, -.045, .62), LF=(-.01, .035, 0)),
             5.6: dict(lean=-7, roll=1, dz=-.02, hp=3, RF=(.29, -.02, .38), LF=(-.01, .033, 0)),
             7.2: dict(lean=3, roll=5, dz=-.04, RF=(.20, .0, .20), LF=(.0, .03, .02)),
             10: dict(lean=-27, roll=-14, yaw=-14, dz=-.02, dx=.04, hy=10, RF=(.44, -.06, .39), LF=(-.02, .04, 0)),
             12.5: dict(lean=-25, roll=-13, yaw=-16, dz=-.02, dx=.04, hy=12, RF=(.43, -.08, .38), LF=(-.02, .04, 0)),
             16: dict(lean=-7, roll=-4, dz=-.01, RF=(.14, .0, .10), LF=(.0, .01, 0))},
    # gathers the storm over the shoulder, then the whole staff comes round and points him away
    'staff': {4: dict(R=(-.02, .05, .16), axis=(-.62, .12, .78), yaw=20, lean=-15, dz=-.02, hp=8, hy=-12, RF=(-.09, .03, 0), LF=(.05, -.02, .04)),
              7: dict(R=(.06, .02, .17), axis=(.05, .05, 1), yaw=8, lean=-4, dz=-.03, RF=(-.10, .03, .032), LF=(.14, -.02, .04)),
              10: dict(R=(.20, -.03, .01), axis=(.97, -.02, .12), yaw=-10, lean=18, dz=-.07, dx=.07, hp=-10, RF=(-.13, .03, .036), LF=(.20, -.02, 0)),
              13: dict(R=(.20, -.03, -.03), axis=(.97, -.05, -.02), yaw=-12, lean=20, dz=-.075, dx=.07, hp=-12, RF=(-.13, .03, .036), LF=(.20, -.02, 0)),
              16: dict(R=(.16, .01, -.10), axis=(.6, .0, .8), lean=7, dz=-.03, dx=.03, RF=(-.05, .01, .03), LF=(.09, -.01, 0))},
}
HIGH = {
    # sinks under the load, then heaves him straight up off his toes
    'sword': {4.5: dict(R=(.12, -.05, .09), L=(-.05, .05, .13), axis=(-.1, .97, .2), lean=6, dz=-.16, hp=10, RF=(-.06, .05, 0), LF=(.09, -.05, 0)),
              10: dict(R=(.06, -.03, .262), L=(-.04, .03, .262), axis=(-.1, .85, .5), lean=-9, dz=.0, hp=-18, RF=(-.03, .03, 0), LF=(.06, -.03, 0)),
              13: dict(R=(.04, .03, .25), L=(-.02, -.03, .25), axis=(.0, .6, .8), lean=-12, dz=-.01, hp=-22, RF=(-.03, .03, 0), LF=(.06, -.03, 0)),
              16: dict(R=(.13, .05, .0), L=(.06, -.07, -.02), axis=(.5, .2, .8), lean=-4, dz=.0, hp=-8, RF=(-.02, .02, 0), LF=(.03, -.02, 0))},
    # lets him drop, and the shield meets him coming up
    'swordshield': {2.4: dict(L=(.15, .02, .19), R=(.0, .12, -.16), axis=(.2, .7, -.6), lean=2, yaw=3, dz=-.07, RF=(-.07, .04, 0), LF=(.07, -.03, 0)),
                    4.4: dict(L=(.225, -.03, -.01), R=(-.01, .125, -.14), axis=(.15, .75, -.5), lean=12, yaw=12, dz=-.14, hp=-3, RF=(-.075, .045, 0), LF=(.085, -.035, 0)),
                    6: dict(L=(.06, -.06, -.17), R=(-.02, .13, -.12), axis=(.1, .8, -.4), lean=20, yaw=20, dz=-.17, hp=-6, RF=(-.08, .05, 0), LF=(.10, -.04, 0)),
                    8.1: dict(L=(.225, -.01, .05), R=(-.045, .13, -.13), axis=(-.1, .75, -.5), lean=4, yaw=4, dz=-.08, dx=.01, hp=-10, RF=(-.07, .04, 0), LF=(.085, -.03, 0)),
                    10: dict(L=(.10, .05, .25), R=(-.06, .13, -.14), axis=(-.3, .7, -.6), lean=-13, yaw=-12, dz=.01, dx=.02, hp=-14, RF=(-.06, .03, .02), LF=(.07, -.02, 0)),
                    13: dict(L=(.06, .06, .262), R=(-.06, .13, -.14), axis=(-.3, .7, -.6), lean=-15, yaw=-14, dz=.01, dx=.02, hp=-20, RF=(-.06, .03, .02), LF=(.07, -.02, 0)),
                    16: dict(L=(.10, -.03, .02), R=(.06, .07, -.15), axis=(.4, .4, .6), lean=-3, dz=.0, hp=-6, RF=(-.02, .02, 0), LF=(.03, -.02, 0))},
    # one hop round with him (the game turns the model), then both arms up
    'fist': {3: dict(R=(.18, -.015, .0), L=(.18, .015, -.02), lean=0, dz=-.15, RF=(-.03, .07, 0), LF=(.04, -.07, 0)),
             6: dict(R=(.19, -.015, .02), L=(.19, .015, .0), lean=-14, dz=-.03, RF=(.02, .02, .10), LF=(.02, -.02, .0)),
             8: dict(R=(.17, -.01, .05), L=(.17, .01, .05), lean=2, dz=-.13, hp=-6, RF=(-.03, .07, 0), LF=(.03, -.07, 0)),
             10: dict(R=(.08, -.02, .23), L=(.08, .02, .23), lean=-10, dz=.03, hp=-18, RF=(-.03, .05, 0), LF=(.03, -.05, 0)),
             13: dict(R=(.03, .03, .235), L=(.03, -.03, .235), lean=-13, dz=.03, hp=-22, RF=(-.03, .05, 0), LF=(.03, -.05, 0)),
             16: dict(R=(.09, .06, .06), L=(.10, -.06, .07), lean=-3, dz=-.01, hp=-8, RF=(-.01, .03, 0), LF=(.02, -.03, 0))},
    # boots him up, levels the pistol at the sky under him, fires
    'gun': {2.5: dict(L=(.17, .03, .06), R=(.02, .06, -.10), axis=(.95, .0, .3), yaw=10, lean=6, dz=-.05, RF=(-.14, .0, .03), LF=(.03, -.02, 0)),
            5: dict(L=(.08, -.13, .04), R=(.09, .11, -.08), axis=(.6, .2, .8), yaw=-8, lean=-20, dz=-.01, hp=2, RF=(.30, -.04, .42), LF=(.0, .01, 0)),
            6.5: dict(L=(.09, -.12, .04), R=(.17, .07, .04), axis=(.5, .1, .88), yaw=-4, lean=-15, dz=-.035, hp=-9, RF=(.22, -.01, .27), LF=(-.01, .0, 0)),
            7.8: dict(L=(.10, -.10, .04), R=(.125, .03, .15), axis=(.35, .0, .94), lean=-10, dz=-.06, hp=-20, RF=(.10, .01, .10), LF=(-.02, -.01, 0)),
            10: dict(L=(.09, -.08, .10), R=(.09, -.02, .225), axis=(.2, .0, .98), lean=-14, dz=-.05, hp=-22, RF=(.07, .03, 0), LF=(-.06, -.03, 0)),
            12: dict(L=(.07, -.12, .06), R=(.03, .02, .17), axis=(-.3, .05, .95), lean=-20, dz=-.075, hp=-20, RF=(.07, .03, 0), LF=(-.07, -.03, 0)),
            16: dict(L=(.09, -.08, -.10), R=(.12, .03, -.02), axis=(.35, .0, .93), lean=-4, dz=-.02, hp=-4, RF=(.02, .01, 0), LF=(-.02, -.01, 0))},
    # flicks him up, coils, and the boot goes straight through the roof
    'kick': {2.5: dict(lean=-22, roll=-4, dz=.0, hp=6, RF=(.31, -.045, .60), LF=(-.01, .035, 0)),
             4.3: dict(lean=-3, roll=-2, dz=-.05, hp=0, RF=(.27, -.03, .26), LF=(-.005, .028, .03)),
             6: dict(lean=13, roll=0, dz=-.11, hp=-6, RF=(.02, .0, .075), LF=(.0, .02, .05)),
             8: dict(lean=-6, roll=-2, dz=-.04, hp=-6, RF=(.31, -.03, .32), LF=(-.01, .035, .015)),
             10: dict(lean=-27, roll=-5, dz=.02, dx=.02, hp=-6, RF=(.23, -.07, .78), LF=(-.02, .05, 0)),
             12.5: dict(lean=-27, roll=-5, dz=.02, dx=.02, hp=-8, RF=(.23, -.07, .76), LF=(-.02, .05, 0)),
             14.3: dict(lean=-17, roll=-4, dz=.01, dx=.01, hp=-4, RF=(.32, -.04, .47), LF=(-.01, .03, 0)),
             16: dict(lean=-8, roll=-2, dz=.0, RF=(.17, -.01, .16), LF=(.0, .01, 0))},
    # brings the staff down to the deck, then thrusts it at the sky
    'staff': {4.5: dict(R=(.13, .02, -.15), axis=(.35, .1, .93), lean=15, dz=-.13, hp=-4, RF=(-.08, .05, .065), LF=(.09, -.05, .022)),
              7.3: dict(R=(.185, .01, -.01), axis=(.2, .05, .97), lean=3, dz=-.06, hp=-12, RF=(-.06, .04, .04), LF=(.075, -.04, 0)),
              10: dict(R=(.07, .0, .15), axis=(.05, .0, 1), lean=-11, dz=.015, hp=-20, RF=(-.04, .03, 0), LF=(.06, -.03, 0)),
              13: dict(R=(.06, .0, .155), axis=(.0, .0, 1), lean=-13, dz=.015, hp=-22, RF=(-.04, .03, 0), LF=(.06, -.03, 0)),
              16: dict(R=(.13, .01, -.04), axis=(.3, .0, .95), lean=-3, dz=.0, hp=-6, RF=(-.02, .02, 0), LF=(.03, -.02, 0))},
}


def curve(keys, t):
    """Catmull-Rom through (frame, value) keys, still at both ends."""
    vals = [Vector(v) if isinstance(v, (tuple, list, Vector)) else v for _, v in keys]
    ts = [k for k, _ in keys]
    n = len(keys)
    i = 0
    while i < n - 2 and t > ts[i + 1]:
        i += 1
    h = ts[i + 1] - ts[i]
    u = (t - ts[i]) / h

    def tangent(j):
        return vals[j] * 0 if j in (0, n - 1) else (vals[j + 1] - vals[j - 1]) * (1 / (ts[j + 1] - ts[j - 1]))
    u2, u3 = u * u, u * u * u
    return vals[i] * (2 * u3 - 3 * u2 + 1) + tangent(i) * h * (u3 - 2 * u2 + u) + vals[i + 1] * (3 * u2 - 2 * u3) + tangent(i + 1) * h * (u3 - u2)


def put(pose, body, feet):
    stand = body['dz']
    body.update(yaw=pose['yaw'], lean=pose['lean'], roll=pose['roll'], dx=pose['dx'], dy=pose['dy'], dz=stand + pose['dz'], head_yaw=pose['hy'], head_pitch=pose['hp'])
    feet[0] += Vector(pose['RF'])
    feet[1] += Vector(pose['LF'])
    return Vector(pose['R']), Vector(pose['L']), Vector(pose['axis']).normalized()


def stride(t, feet, style, body):
    """The walk of carry_walk. The cook has one leg up, so he hops on the other: planted for half the cycle, then a spring."""
    for i in range(2):
        if style == 'kick' and i == 0:
            continue
        u, amp, duty = (t + i * .5) % 1, .18, .6
        if style == 'kick':
            u, amp, duty = t, .15, .5
        if u < duty:
            feet[i].x += amp * (1 - 2 * u / duty)
        else:
            swing = (u - duty) / (1 - duty)
            feet[i].x += amp * (-1 + 2 * swing * swing * (3 - 2 * swing))
            feet[i].z += sin(pi * swing) ** 1.45 * (1 + .24 * cos(pi * swing)) * (.09 if style == 'kick' else .077)
    if style == 'kick':
        air = sin(pi * (t - .5) / .5) if t > .5 else -.35 * sin(pi * t / .5)
        body['dz'] += .075 * air
        feet[0].z += .055 * air
    else:
        body['dz'] += -.004 - .013 * cos(4 * pi * t)
        body['dx'] += .03 * cos(4 * pi * t)


def animate(name, t, style, body, feet, right, left, axis):
    if name not in CLIPS:
        return right, left, axis
    base = dict(REST, R=tuple(right), L=tuple(left), axis=tuple(axis))
    phase = 2 * pi * t
    if name == 'held':
        # Arms claw at the air, legs pedal, the back arches: nothing here is symmetrical, so it never looks like a run.
        k, j = sin(phase), sin(2 * phase + .8)
        body.update(lean=-7 + 7 * j, roll=6 * k, yaw=9 * sin(phase + 1.1), head_pitch=-8 + 9 * k, head_yaw=13 * sin(phase + 2))
        right = Vector((.15 + .05 * j, .10, .10 + .08 * k))
        left = Vector((.14 - .05 * k, -.11, .09 - .08 * j))
        axis = Vector((.35 + .2 * k, .55, .75)).normalized()
        for foot, a in zip(feet, (phase, phase + 2.6)):
            foot.x += .07 + .13 * sin(a)
            foot.z += .115 + .075 * cos(a)
        return right, left, axis
    if name == 'flung':
        k = sin(phase)
        body.update(lean=-11 + 2 * k, roll=2, yaw=0, head_pitch=-20, head_yaw=8 * k)
        for foot, side in zip(feet, (1, -1)):
            foot.y *= .62
            foot.x += -.02 + .035 * side
        return Vector((.03 + .02 * k, .09, .235)), Vector((.0 - .02 * k, -.085, .245)), Vector((-.2, .35, .9)).normalized()
    hold = dict(base, **HOLD[style])
    if name in ('hold', 'hold_walk'):
        right, left, axis = put(hold, body, feet)
        if name == 'hold':
            body['dz'] += .007 * sin(phase) - .004
            body['roll'] += 1.6 * sin(phase)
            body['lean'] += 1.2 * sin(2 * phase + 1)
            if style == 'kick':
                feet[0].z += .012 * sin(phase + .6)
        else:
            for foot, side in zip(feet, (1, -1)):       # the stance of the hold would limp: feet under the hips, as when walking
                if not (style == 'kick' and side == 1):
                    foot.x, foot.y = -.19, side * (.085 if style != 'kick' else .06)
            stride(t, feet, style, body)
            body['lean'] += 3
            body['roll'] += 1.2 * sin(phase)
        return right, left, axis
    table = (FWD if name == 'throw_fwd' else HIGH)[style]
    keys = [(0, hold)] + [(f, dict(base, **table[f])) for f in sorted(table)]
    frame = t * CLIPS[name]
    pose = dict((k, curve([(f, d[k]) for f, d in keys], frame)) for k in hold)
    return put(pose, body, feet)


def slim(path, more=()):
    """The exporter writes three tracks per bone and clip, and most of them only repeat the rest pose: 40 KB of JSON a clip. Drop those from
    the clips of this module (a bone without a track simply rests), so five clips cost less than two. Other clips are left as they are."""
    import json
    import struct
    data = open(path, 'rb').read()
    size = struct.unpack_from('<I', data, 12)[0]
    doc, blob = json.loads(data[20:20 + size]), data[28 + size:]
    acc, views = doc['accessors'], doc['bufferViews']
    rests = dict(translation=(0, 0, 0), rotation=(0, 0, 0, 1), scale=(1, 1, 1))

    def still(channel, sampler):
        path_, a = channel['target']['path'], acc[sampler['output']]
        if path_ not in rests or a['componentType'] != 5126:
            return False
        rest = doc['nodes'][channel['target']['node']].get(path_, rests[path_])
        n = len(rest)
        at = views[a['bufferView']].get('byteOffset', 0) + a.get('byteOffset', 0)
        values = struct.unpack_from('<%df' % (n * a['count']), blob, at)
        return all(abs(v - rest[i % n]) < 1e-4 for i, v in enumerate(values))
    dropped = set()
    for clip in doc['animations']:
        if clip['name'] not in CLIPS and clip['name'] not in more:
            continue
        keep = [c for c in clip['channels'] if not still(c, clip['samplers'][c['sampler']])]
        used = sorted({c['sampler'] for c in keep})
        for i, s in enumerate(clip['samplers']):
            if i not in used:
                dropped.update((s['input'], s['output']))
        for c in keep:
            c['sampler'] = used.index(c['sampler'])
        clip['channels'], clip['samplers'] = keep, [clip['samplers'][i] for i in used]
    # Everything that still points at an accessor, then close the gaps (and the bytes) the dropped ones leave.
    alive = {i for clip in doc['animations'] for s in clip['samplers'] for i in (s['input'], s['output'])}
    gone = dropped - alive
    number, n = {}, 0
    for i in range(len(acc)):
        if i not in gone:
            number[i] = n
            n += 1
    for clip in doc['animations']:
        for s in clip['samplers']:
            s['input'], s['output'] = number[s['input']], number[s['output']]
    for skin in doc.get('skins', []):
        if 'inverseBindMatrices' in skin:
            skin['inverseBindMatrices'] = number[skin['inverseBindMatrices']]
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            for table in [prim['attributes']] + prim.get('targets', []):
                for k in table:
                    table[k] = number[table[k]]
            if 'indices' in prim:
                prim['indices'] = number[prim['indices']]
    doc['accessors'] = [a for i, a in enumerate(acc) if i not in gone]
    needed = {a['bufferView'] for a in doc['accessors'] if 'bufferView' in a} | {i['bufferView'] for i in doc.get('images', []) if 'bufferView' in i}
    place, new_views, out = {}, [], bytearray()
    for i, v in enumerate(views):
        if i not in needed:
            continue
        place[i] = len(new_views)
        start = v.get('byteOffset', 0)
        out.extend(b'\0' * (-len(out) % 4))
        new_views.append(dict(v, byteOffset=len(out)))
        out.extend(blob[start:start + v['byteLength']])
    for item in doc['accessors'] + doc.get('images', []):
        if 'bufferView' in item:
            item['bufferView'] = place[item['bufferView']]
    out.extend(b'\0' * (-len(out) % 4))
    doc['bufferViews'], doc['buffers'] = new_views, [dict(doc['buffers'][0], byteLength=len(out))]
    text = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(out)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + out)
    print('SLIMMED', path, len(data), '->', 28 + len(text) + len(out))
