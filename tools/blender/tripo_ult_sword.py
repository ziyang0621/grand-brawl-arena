"""红帆's level-3 ultimate, see tripo_ults.py for the interface and arena-ult-sword.js for the film that scrubs these frames.

ult_ready  low coil, the blade drawn far back (reaches the pose early, then only sinks deeper)
ult_go     the dash: torso almost flat, one leg trailing (the game pitches the whole body on top)
ult_miss   overshoots, brakes on the front foot, comes up
ult        key poses of the film, FRAMES below: cut, skid, spring, somersault, overhead hang, vertical cut, landing, rise, flick, walk

Hands and blade are written in the armature's own axes (X forward, Y to the weapon side, Z up; hands measured from the shoulder), not in those of the
leaning chest: at 50 degrees of lean nobody can guess where 'forward' ends up. yaw / lean belong to the chest, hips / tilt to the pelvis.
"""
from math import sin, cos, pi, radians
from mathutils import Vector, Quaternion

FRAMES = dict(contact=0, sweep=3, cut=6, cut_end=16, skid=22, skid_end=30, crouch=36, spring=41, tuck=47, tuck_end=53, hang=60, hang_end=66, swing=70, split=74, split_end=82,
              land=88, land_end=94, rise=108, still=115, lift=121, flick=126, flick_end=134, walk=140, end=164)
CLIPS = dict(ult_ready=14, ult_go=8, ult_miss=17, ult=FRAMES['end'])

REST = dict(yaw=0, hips=0, lean=0, tilt=0, roll=0, dx=0, dy=0, dz=0, hy=0, hp=0, RF=(0, 0, 0), LF=(0, 0, 0), BR=0, BL=0,
            R=(.145, .025, -.155), L=(.075, -.035, -.19), axis=(.68, -.12, .73))
P = {
    'coil': dict(yaw=40, hips=24, lean=26, tilt=10, dz=-.125, dx=-.02, hy=-14, hp=-14, RF=(-.19, .05, 0), LF=(.17, -.02, 0), BR=22,
                 R=(-.215, .085, -.05), axis=(-.97, .16, .10), L=(.215, .03, -.05)),
    'coil_deep': dict(yaw=46, hips=28, lean=31, tilt=13, dz=-.155, dx=-.04, hy=-16, hp=-18, RF=(-.21, .05, 0), LF=(.19, -.02, 0), BR=28,
                      R=(-.225, .08, -.04), axis=(-.98, .14, .05), L=(.225, .03, -.04)),
    'dash': dict(yaw=36, hips=14, lean=58, tilt=38, dz=-.06, hy=-13, hp=-40, RF=(-.33, .0, .17), LF=(.16, -.02, .13), BR=68, BL=8,
                 R=(-.20, .12, .03), axis=(-.96, .18, .20), L=(.12, .06, -.12)),
    'sweep': dict(yaw=2, hips=2, lean=54, tilt=30, dz=-.12, hy=-1, hp=-34, RF=(.04, .02, .07), LF=(-.12, -.03, .05), BR=0, BL=46,
                  R=(.09, .22, -.05), axis=(.30, .94, .05), L=(-.02, -.12, -.16)),
    'cut': dict(yaw=-38, hips=-18, lean=52, tilt=26, dz=-.205, dx=.05, hy=13, hp=-24, RF=(.27, .03, 0), LF=(-.30, -.05, .02), BL=52,
                R=(.25, .0, .0), axis=(.96, -.14, .17), L=(-.21, -.12, .06)),
    'cut_end': dict(yaw=-42, hips=-20, lean=56, tilt=28, dz=-.22, dx=.07, hy=14, hp=-27, RF=(.27, .03, 0), LF=(-.30, -.05, .02), BL=56,
                    R=(.253, -.005, .005), axis=(.96, -.18, .14), L=(-.215, -.11, .08)),
    # turned round, sliding away backwards: three points on the deck, the blade high behind him
    'skid': dict(yaw=26, hips=12, lean=66, tilt=30, dz=-.215, dx=-.02, hy=-9, hp=-48, RF=(-.29, .12, 0), LF=(.10, -.10, 0), BR=34,
                 R=(-.11, .16, .165), axis=(-.62, .30, .72), L=(.05, -.05, -.255)),
    'skid_end': dict(yaw=30, hips=14, lean=70, tilt=33, dz=-.235, dx=-.03, hy=-10, hp=-52, RF=(-.31, .13, 0), LF=(.10, -.11, 0), BR=38,
                     R=(-.13, .17, .145), axis=(-.70, .32, .63), L=(.045, -.06, -.255)),
    'crouch': dict(yaw=10, hips=4, lean=58, tilt=28, dz=-.24, dx=.01, hy=-3, hp=-50, RF=(-.05, .05, 0), LF=(.06, -.05, 0), BR=24, BL=6,
                   R=(-.215, .11, .01), axis=(-.95, .16, .20), L=(-.18, -.14, -.04)),
    'spring': dict(yaw=-4, lean=-10, tilt=2, dz=.03, hy=1, hp=-24, RF=(-.14, .0, .0), LF=(.12, -.0, .22), BR=70, BL=30,
                   R=(-.10, .10, .20), axis=(-.72, .10, .68), L=(.07, -.05, .24)),
    'tuck': dict(yaw=6, hips=2, lean=62, tilt=16, hy=0, hp=20, RF=(.15, .02, .30), LF=(.17, -.02, .27), BR=36, BL=36,
                 R=(-.13, .13, .17), axis=(-.80, .12, .58), L=(.16, .0, -.05)),
    # the overhead hang: a bow bent backwards from the heels to the point of the blade
    'hang': dict(yaw=4, lean=-30, tilt=-14, roll=-2, hy=-1, hp=40, RF=(-.27, .03, .24), LF=(-.02, -.03, .20), BR=80, BL=50,
                 R=(-.06, -.075, .235), L=(-.075, .075, .225), axis=(-.80, .02, .58)),
    'hang_end': dict(yaw=5, lean=-38, tilt=-19, roll=-2, hy=-1, hp=46, RF=(-.30, .03, .27), LF=(-.02, -.03, .22), BR=84, BL=50,
                     R=(-.09, -.075, .225), L=(-.105, .075, .21), axis=(-.92, .02, .36)),
    'swing': dict(yaw=0, lean=16, tilt=6, dz=-.05, hp=8, RF=(.10, .04, .10), LF=(-.10, -.04, .06), BR=0, BL=40,
                  R=(.21, -.075, .10), L=(.20, .075, .08), axis=(.62, .0, .78)),
    'split': dict(yaw=-3, lean=66, tilt=32, dz=-.225, dx=.03, hp=-24, RF=(.23, .07, 0), LF=(-.30, -.07, .02), BL=54,
                  R=(.195, -.075, -.125), L=(.18, .075, -.145), axis=(.93, .0, -.33)),
    'split_end': dict(yaw=-3, lean=70, tilt=34, dz=-.24, dx=.035, hp=-22, RF=(.23, .07, 0), LF=(-.30, -.07, .02), BL=58,
                      R=(.19, -.075, -.13), L=(.175, .075, -.15), axis=(.93, .0, -.32)),
    # his back to the enemy
    'land': dict(yaw=24, hips=12, lean=54, tilt=26, dz=-.225, hy=-8, hp=-2, RF=(-.22, .08, 0), LF=(.15, -.08, 0), BR=40,
                 R=(-.13, .20, -.01), axis=(-.74, .66, .12), L=(.09, -.05, -.24)),
    'land_end': dict(yaw=22, hips=11, lean=48, tilt=22, dz=-.20, hy=-8, hp=4, RF=(-.22, .08, 0), LF=(.15, -.08, 0), BR=36,
                     R=(-.13, .20, -.05), axis=(-.66, .74, -.05), L=(.08, -.05, -.24)),
    'rise': dict(yaw=8, hips=4, lean=6, dz=-.012, hy=-3, hp=17, RF=(-.05, .035, 0), LF=(.07, -.03, 0),
                 R=(-.02, .10, -.235), axis=(-.05, .45, -.89), L=(.02, -.045, -.25)),
    'still': dict(yaw=8, hips=4, lean=4, dz=-.008, hy=-3, hp=12, RF=(-.05, .035, 0), LF=(.07, -.03, 0),
                  R=(-.02, .10, -.235), axis=(-.05, .45, -.89), L=(.02, -.045, -.25)),
    'lift': dict(yaw=-12, hips=-4, lean=3, dz=-.02, hy=4, hp=8, RF=(-.05, .035, 0), LF=(.07, -.03, 0),
                 R=(.17, -.04, -.03), axis=(.30, -.60, .74), L=(-.01, -.07, -.24)),
    'flick': dict(yaw=22, hips=10, lean=9, tilt=3, dz=-.065, hy=-8, hp=12, RF=(-.13, .07, 0), LF=(.13, -.05, 0), BR=14,
                  R=(-.02, .235, -.085), axis=(-.12, .86, -.50), L=(.03, -.08, -.235)),
    'flick_end': dict(yaw=25, hips=11, lean=11, tilt=4, dz=-.075, hy=-9, hp=13, RF=(-.13, .07, 0), LF=(.13, -.05, 0), BR=16,
                      R=(-.03, .238, -.08), axis=(-.16, .87, -.46), L=(.02, -.09, -.235)),
    # away he goes, the blade over his shoulder
    'walk': dict(yaw=0, lean=3, dz=-.004, hp=2, RF=(0, -.03, 0), LF=(0, .03, 0), R=(-.03, .155, -.20), axis=(-.30, .62, -.72), L=(.03, -.05, -.235)),
    'brake': dict(yaw=-30, hips=-14, lean=30, tilt=10, dz=-.17, dx=-.04, hy=10, hp=-10, RF=(.24, .04, 0), LF=(-.26, -.05, .01), BL=44,
                  R=(.24, .06, -.06), axis=(.86, .10, -.10), L=(-.20, -.13, -.02)),
    'pant': dict(yaw=-10, hips=-4, lean=26, tilt=8, dz=-.10, hy=3, hp=6, RF=(.14, .04, 0), LF=(-.12, -.04, 0), BL=12,
                 R=(.15, .07, -.20), axis=(.62, .25, -.60), L=(.02, -.08, -.24)),
}
READY = [(0, None), (5.5, 'coil'), (14, 'coil_deep')]
GO = [(0, 'coil_deep'), (3, 'dash'), (8, 'dash')]
MISS = [(0, 'dash'), (3, 'sweep'), (6, 'brake'), (9, 'brake'), (13, 'pant'), (17, None)]   # the blade comes round the side: straight from behind to the front it would flip the wrist
FILM = [(FRAMES['contact'], 'dash'), (FRAMES['sweep'], 'sweep'), (FRAMES['cut'], 'cut'), (FRAMES['cut_end'], 'cut_end'), (FRAMES['skid'], 'skid'), (FRAMES['skid_end'], 'skid_end'),
        (FRAMES['crouch'], 'crouch'), (FRAMES['spring'], 'spring'), (FRAMES['tuck'], 'tuck'), (FRAMES['tuck_end'], 'tuck'), (FRAMES['hang'], 'hang'), (FRAMES['hang_end'], 'hang_end'),
        (FRAMES['swing'], 'swing'), (FRAMES['split'], 'split'), (FRAMES['split_end'], 'split_end'), (FRAMES['land'], 'land'), (FRAMES['land_end'], 'land_end'), (FRAMES['rise'], 'rise'),
        (FRAMES['still'], 'still'), (FRAMES['lift'], 'lift'), (FRAMES['flick'], 'flick'), (FRAMES['flick_end'], 'flick_end'), (FRAMES['walk'], 'walk'), (FRAMES['end'], 'walk')]
TABLES = dict(ult_ready=READY, ult_go=GO, ult_miss=MISS, ult=FILM)


def monotone(ts, vs, t):
    """Cubic through the keys that never overshoots: a held pose stays held, and a hand never dips below the one it is on its way to."""
    n = len(ts)
    i = 0
    while i < n - 2 and t > ts[i + 1]:
        i += 1
    slope = [(vs[j + 1] - vs[j]) / (ts[j + 1] - ts[j]) for j in range(n - 1)]

    def tangent(j):
        if j in (0, n - 1) or slope[j - 1] * slope[j] <= 0:
            return 0
        return 2 / (1 / slope[j - 1] + 1 / slope[j])
    h = ts[i + 1] - ts[i]
    u = min(1, max(0, (t - ts[i]) / h))
    u2, u3 = u * u, u * u * u
    return vs[i] * (2 * u3 - 3 * u2 + 1) + tangent(i) * h * (u3 - 2 * u2 + u) + vs[i + 1] * (3 * u2 - 2 * u3) + tangent(i + 1) * h * (u3 - u2)


def sample(name, frame):
    keys = [(f, dict(REST, **P[p]) if p else dict(REST)) for f, p in TABLES[name]]
    ts = [f for f, _ in keys]
    out = {}
    for k, v in REST.items():
        if isinstance(v, tuple):
            out[k] = Vector([monotone(ts, [p[k][c] for _, p in keys], frame) for c in range(3)])
        else:
            out[k] = monotone(ts, [p[k] for _, p in keys], frame)
    return out


def animate(name, t, body, feet, right, left, axis):
    frame = t * CLIPS[name]
    p = sample(name, frame)
    if name == 'ult' and frame > FRAMES['walk']:       # two slow, heavy steps
        u = (frame - FRAMES['walk']) / (FRAMES['end'] - FRAMES['walk'])
        ease = min(1, (frame - FRAMES['walk']) / 3)
        for i, foot in enumerate((p['RF'], p['LF'])):
            c, amp, duty = (u + .5 * i + .30) % 1, .165, .6
            if c < duty:
                foot.x += ease * amp * (1 - 2 * c / duty)
            else:
                s = (c - duty) / (1 - duty)
                foot.x += ease * amp * (-1 + 2 * s * s * (3 - 2 * s))
                foot.z += ease * sin(pi * s) ** 1.45 * .075
        ph = 2 * pi * (u + .30)
        p['dz'] += ease * (-.006 - .012 * cos(2 * ph))
        p['dx'] += ease * .02 * cos(2 * ph)
        p['yaw'] += ease * 7 * cos(ph)
        p['hy'] -= ease * 3 * cos(ph)
        p['roll'] += ease * 1.5 * sin(ph)
        p['L'].x += ease * .09 * cos(ph)
    stand = body['dz']
    body.update(yaw=p['yaw'], hips=p['hips'], lean=p['lean'], tilt=p['tilt'], roll=p['roll'], dx=p['dx'], dy=p['dy'], dz=stand + p['dz'], head_yaw=p['hy'], head_pitch=p['hp'], boot=(p['BR'], p['BL']))
    if not (p['hips'] or p['tilt']):
        body.pop('hips'), body.pop('tilt')
    feet[0] += p['RF']
    feet[1] += p['LF']
    chest = Quaternion((0, 0, 1), radians(p['yaw'])) @ Quaternion((1, 0, 0), radians(p['roll'])) @ Quaternion((0, 1, 0), radians(p['lean']))
    back = chest.inverted()
    return back @ p['R'], back @ p['L'], p['axis'].normalized()
