"""蓝潮's level-3 ultimate (see tripo_ults.py): discus throw, a sprint with trailing arms, a slide, a leap to the flying shield, the catch, the dunk.

ult_ready (14)  discus coil; the last two frames already swing, so the shield leaves a moving arm
ult_go    (12)  release and long follow-through (plays once, then holds)
ult_miss  (17)  overbalanced, then the arm goes up for the shield coming home
ult      (138)  the marks below; arena-ult-shield.js picks the frame for every moment, whole-body turns are done there
"""
from math import sin, cos, pi
from mathutils import Vector
import tripo_throws

CLIPS = dict(ult_ready=14, ult_go=12, ult_miss=17, ult=138)
REST = tripo_throws.REST
SWORD = dict(R=(.10, .10, -.17), axis=(.2, .75, -.55))            # the blade low and out of the way
# (left = the shield arm, at -Y; right = the sword arm)
COIL = dict(L=(-.17, -.135, .015), R=(.17, .10, .03), axis=(.75, .55, .35), yaw=-32, lean=13, roll=-6, dz=-.115, dx=-.035, hy=26, hp=-6, RF=(.14, .045, 0), LF=(-.15, -.05, 0))
OPEN = dict(L=(.02, -.255, .04), R=(.03, .16, -.10), axis=(.1, .85, -.45), yaw=2, lean=16, roll=4, dz=-.10, dx=.03, hy=-2, hp=-6, RF=(.10, .045, 0), LF=(-.06, -.05, .02))
FOLLOW = dict(L=(.225, .055, .055), R=(-.12, .145, .02), axis=(-.75, .6, .15), yaw=27, lean=27, roll=9, dz=-.125, dx=.085, hy=-20, hp=-18, RF=(-.12, .05, 0), LF=(.23, -.045, 0))
READY = {4: dict(L=(.06, -.07, -.06), R=(.13, .05, -.12), yaw=8, lean=-3, dz=.0, hy=-6, RF=(.02, .02, 0), LF=(.0, -.02, 0)),
         9.5: COIL,
         12.2: dict(COIL, L=(-.165, -.15, .03), yaw=-35, lean=15, dz=-.13),
         14: dict(COIL, L=(-.085, -.225, .04), yaw=-17, lean=15, dz=-.12, dx=.0, hy=14, LF=(-.12, -.05, .01), RF=(.12, .045, 0))}
GO = {0: READY[14], 1.6: OPEN, 3.6: FOLLOW, 8: dict(FOLLOW, L=(.205, .075, .02), lean=29, dz=-.135), 12: dict(FOLLOW, L=(.20, .08, .01), lean=28, dz=-.13)}
MISS = {0: GO[12], 4: dict(FOLLOW, L=(.17, .06, -.10), R=(-.05, .17, .02), lean=36, dz=-.12, dx=.10, hp=-24),
        8: dict(L=(.12, -.10, .10), R=(.02, .13, -.10), axis=(.2, .8, -.4), yaw=4, lean=2, dz=-.03, hp=10, RF=(-.05, .03, 0), LF=(.07, -.03, 0)),
        11: dict(L=(.07, -.06, .245), R=(.0, .12, -.15), axis=(.2, .7, -.5), yaw=-6, lean=-9, dz=.0, hp=14, RF=(-.04, .03, 0), LF=(.05, -.02, 0)),
        13: dict(L=(.09, -.06, .10), R=(.04, .10, -.16), axis=(.35, .5, .3), yaw=-9, lean=-6, dz=-.03, hp=2, RF=(-.04, .03, 0), LF=(.05, -.02, 0)),
        17: {}}

# ---- the film: frame -> pose
SPRINT, STEP = (4, 28), 12                    # the running cycle (one full cycle = STEP frames); both arms trail behind him like wings
WINGS = dict(L=(-.105, -.115, -.17), R=(-.105, .115, -.17), axis=(-.85, .4, -.25), lean=52, dz=-.09, dx=.10, hp=-38)
SLIDE = dict(L=(-.10, -.20, -.06), R=(.05, .21, .06), axis=(.1, .9, .4), lean=-31, roll=-10, yaw=-10, dz=-.245, dx=-.09, hp=13, hy=6, RF=(-.06, .05, 0), LF=(.33, -.03, .045))
PLANT = dict(L=(-.10, -.12, -.17), R=(-.10, .12, -.17), axis=(-.75, .45, -.35), lean=42, dz=-.235, dx=.03, hp=-52, RF=(-.08, .06, 0), LF=(.09, -.06, 0))
SPRING = dict(L=(.03, -.03, .262), R=(-.10, .12, -.14), axis=(-.4, .6, -.5), lean=-7, roll=5, yaw=-6, dz=.02, hp=-16, RF=(-.05, .02, .02), LF=(-.10, -.02, -.02))
REACH = dict(L=(.03, -.03, .265), R=(-.05, .20, -.10), axis=(-.35, .8, -.2), lean=-14, roll=7, yaw=-10, dz=.02, hp=-22, RF=(.16, -.02, .22), LF=(-.17, -.02, .04))
CATCH = dict(L=(-.015, -.055, .262), R=(-.03, .235, .02), axis=(-.1, .95, .25), lean=-16, roll=11, yaw=-16, dz=.02, hp=-8, hy=5, RF=(.20, -.02, .27), LF=(-.19, -.03, .08))
CATCH2 = dict(CATCH, L=(-.03, -.06, .256), R=(-.045, .23, .045), lean=-19, roll=12, yaw=-18, hp=-3, RF=(.205, -.02, .29), LF=(-.21, -.03, .105))
ARCH = dict(L=(-.12, -.02, .215), R=(-.12, .02, .215), axis=(-.7, .3, .6), lean=-31, dz=.02, hp=24, RF=(-.20, .05, .17), LF=(-.25, -.05, .24))
DIVE = dict(L=(.10, .0, .235), R=(.10, .0, .235), axis=(.2, .5, .8), lean=6, dz=.02, hp=-24, RF=(-.13, .03, .10), LF=(-.17, -.03, .17))
SPIKE = dict(L=(.215, .005, .08), R=(.215, -.005, .08), axis=(.4, .6, .6), lean=34, dz=.0, hp=-24, RF=(-.05, .07, .10), LF=(-.13, -.07, .13))
SLAM = dict(L=(.17, .02, -.20), R=(-.13, .17, .10), axis=(-.5, .5, .7), lean=50, roll=-6, yaw=14, dz=-.155, dx=-.02, hp=-46, hy=-8, RF=(-.27, .09, 0), LF=(.17, -.10, 0))
PRESS = dict(SLAM, lean=55, dz=-.175, hp=-52)
# he kneels in the spray, rises, and stands with the shield before him
KNEEL = dict(L=(.02, -.215, -.10), R=(.03, .18, -.17), axis=(.1, .45, -.85), lean=24, yaw=0, dz=-.18, dx=.0, hp=26, hy=0, RF=(-.21, .07, 0), LF=(.13, -.08, 0))
KNEEL2 = dict(KNEEL, lean=16, dz=-.17, hp=-8)
RISE = dict(L=(.05, -.225, -.10), R=(-.02, .215, -.13), axis=(-.1, .85, -.5), lean=2, yaw=0, dz=-.09, hp=-6, hy=0, RF=(-.11, .07, 0), LF=(.10, -.07, 0))
STAND = dict(L=(.03, -.235, -.075), R=(-.03, .215, -.13), axis=(-.1, .75, -.65), lean=-11, yaw=0, dz=-.03, hp=8, hy=0, RF=(-.08, .10, 0), LF=(.09, -.10, 0))
MARKS = [(0, GO[8]), (2, GO[12]), (5, dict(WINGS, L=(.10, -.17, -.17), R=(-.09, .15, -.13), axis=(-.8, .5, -.1), lean=42, hp=-30)), (8, WINGS), (28, WINGS), (33, SLIDE), (37, dict(SLIDE, lean=-29, hp=10)), (43, PLANT), (45, dict(PLANT, L=(-.02, -.16, -.19), dz=-.235)), (47, dict(PLANT, L=(.15, -.15, -.02), axis=(-.6, .5, -.4), lean=18, dz=-.12, hp=-34)), (49.5, SPRING), (54, REACH), (60, dict(REACH, lean=-16)),
         (64, CATCH), (74, CATCH2), (81, ARCH), (86, dict(ARCH, lean=-29)), (91, DIVE), (95, SPIKE), (99, SLAM), (103, PRESS), (107, dict(PRESS, dz=-.245)),
         (108, KNEEL), (112, KNEEL2), (119, RISE), (126, STAND), (134, dict(STAND, lean=-6, dz=-.016)), (138, {})]


def stride(t, body, feet, share):
    """The sprint of the film: long legs under a flat body. t in cycles."""
    for i in range(2):
        u = (t + i * .5) % 1
        if u < .40:
            x, z = .27 * (1 - 2 * u / .40), 0
        else:
            s = (u - .40) / .60
            x, z = .27 * (-1 + 2 * s * s * (3 - 2 * s)), sin(pi * s) ** 1.2 * (.20 + .05 * cos(pi * s))
        feet[i].x += (x + .06) * share
        feet[i].z += z * share
        feet[i].y *= 1 - .3 * share
    body['dz'] += (.022 - .030 * cos(4 * pi * t + 2.4)) * share
    body['yaw'] += 9 * cos(2 * pi * t) * share
    body['roll'] += 4 * sin(2 * pi * t) * share
    body['head_yaw'] += -9 * cos(2 * pi * t) * share


def animate(name, t, body, feet, right, left, axis):
    base = dict(REST, R=tuple(right), L=tuple(left), axis=tuple(axis))
    frame = t * CLIPS[name]
    marks = MARKS if name == 'ult' else sorted({'ult_ready': {0: {}, **READY}, 'ult_go': GO, 'ult_miss': MISS}[name].items())
    keys = [(f, dict(base, **p)) for f, p in marks]
    if name == 'ult' and frame >= 107.5:       # a cut lies between the slam and the kneeling pose: nothing may swing through it
        keys = [k for k in keys if k[0] >= 108]
        frame = max(frame, 108)
    elif name == 'ult':
        keys = [k for k in keys if k[0] <= 107]
        frame = min(frame, 107)
    pose = dict((k, tripo_throws.curve([(f, d[k]) for f, d in keys], frame)) for k in base)
    right, left, axis = tripo_throws.put(pose, body, feet)
    if name == 'ult' and 3 < frame < 32:
        up, down = min(1, (frame - 3) / 5), min(1, (32 - frame) / 4)
        stride((frame - SPRINT[0]) / STEP, body, feet, min(up, down))
    return right, left, axis
