"""铁拳's level-3 ultimate, see tripo_ults.py. Hands are written in the frame of the stage (X towards the enemy, Z up, from the shoulder), not of the
turned chest, so a coiled or twisted body still punches where it should. The long arms themselves are drawn by the game (arena-ult-fist.js): while
they fly his own arms are folded away, so these poses only have to give them a shoulder to start from.
Whole-body turns, dives and the drill spin are not in here: caster() and body() of the film file turn the model.
"""
from math import sin, cos, pi, radians
from mathutils import Vector, Quaternion
from tripo_throws import curve

CLIPS = dict(ult_ready=14, ult_go=8, ult_miss=18, ult=132)

REST = dict(yaw=0, lean=0, roll=0, dx=0, dy=0, dz=0, hy=0, hp=0, RF=(0, 0, 0), LF=(0, 0, 0), R=(.10, .045, -.035), L=(.12, -.05, -.015))
P = lambda **k: dict(REST, **k)

GUARD = P()
COIL = P(yaw=52, lean=-9, roll=-4, dz=-.10, dx=-.05, hy=-34, hp=4, R=(-.20, .09, .03), L=(.22, -.05, .06), RF=(-.13, .06, 0), LF=(.17, -.05, 0))
ROCKET = P(yaw=-40, lean=17, roll=3, dz=-.09, dx=.09, hy=26, hp=-10, R=(.25, .0, .035), L=(-.17, -.11, -.05), RF=(-.20, .05, 0), LF=(.22, -.05, 0))
JAB_R = P(yaw=-32, lean=13, roll=2, dz=-.075, dx=.05, hy=20, hp=-8, R=(.24, .0, .03), L=(-.10, -.12, -.02), RF=(-.12, .07, 0), LF=(.15, -.07, 0))
JAB_L = P(yaw=32, lean=13, roll=-2, dz=-.075, dx=.05, hy=-20, hp=-8, L=(.24, .0, .03), R=(-.10, .12, -.02), RF=(-.12, .07, 0), LF=(.15, -.07, 0))
SEIZE = P(yaw=-34, lean=9, dz=-.07, dx=.06, hy=22, hp=-6, R=(.25, .0, .05), L=(-.08, -.13, -.08), RF=(-.13, .06, 0), LF=(.17, -.05, 0))
HAUL = P(yaw=-22, lean=-19, roll=3, dz=-.12, dx=-.08, hy=14, hp=16, R=(.25, .0, .06), L=(-.05, -.15, -.09), RF=(-.02, .08, 0), LF=(.24, -.06, 0))
DIVE = P(yaw=-24, lean=8, dz=.0, dx=.03, hy=14, hp=-34, R=(.245, .01, .07), L=(-.17, -.10, -.06), RF=(-.20, .02, .10), LF=(-.10, -.03, .19))
DIVE2 = P(yaw=-28, lean=4, dz=.0, dx=.03, hy=16, hp=-34, R=(.25, .0, .05), L=(-.19, -.09, -.03), RF=(-.23, .02, .13), LF=(-.06, -.03, .15))
LANDING = P(yaw=30, lean=30, roll=-4, dz=-.15, dx=.0, hy=-20, hp=-22, R=(-.12, .13, -.10), L=(.16, -.10, -.08), RF=(-.13, .08, 0), LF=(.13, -.08, 0))
CROUCH = P(yaw=48, lean=34, roll=-6, dz=-.175, dx=-.01, hy=-30, hp=-34, R=(-.13, .12, -.15), L=(.17, -.05, -.03), RF=(-.12, .08, 0), LF=(.11, -.08, 0))
DEEPER = P(yaw=56, lean=38, roll=-7, dz=-.19, dx=-.02, hy=-36, hp=-38, R=(-.16, .12, -.13), L=(.16, -.06, -.02), RF=(-.12, .085, 0), LF=(.11, -.085, 0))
SCOOP = P(yaw=8, lean=12, roll=-2, dz=-.08, dx=.03, hy=-6, hp=-24, R=(.15, .04, -.14), L=(.06, -.12, -.06), RF=(-.08, .05, 0), LF=(.08, -.05, 0))
UPPER = P(yaw=-42, lean=-12, roll=5, dz=.03, dx=.02, hy=20, hp=-16, R=(.035, .0, .252), L=(-.07, -.13, -.13), RF=(.07, .0, .19), LF=(-.06, -.02, -.02))
SOAR = P(yaw=-34, lean=-7, roll=7, dz=.03, dx=.0, hy=16, hp=-14, R=(-.005, -.01, .256), L=(-.04, -.14, -.12), RF=(.10, .0, .22), LF=(-.09, -.02, .0))
SOAR2 = P(yaw=-30, lean=-5, roll=8, dz=.03, dx=.0, hy=14, hp=-12, R=(-.01, -.012, .256), L=(-.03, -.145, -.125), RF=(.12, .0, .21), LF=(-.12, -.02, .02))
DROP = P(yaw=-10, lean=14, dz=-.02, hy=4, hp=-14, R=(.03, .12, .17), L=(.03, -.15, .08), RF=(.05, .04, .10), LF=(.0, -.04, .08))
KNEEL = P(yaw=-14, lean=36, roll=3, dz=-.19, dx=.0, hy=6, hp=-26, R=(.12, .06, -.21), L=(-.02, -.20, -.03), RF=(-.13, .06, 0), LF=(.10, -.07, 0))
FIST = P(yaw=-16, lean=-7, roll=4, dz=-.015, hy=8, hp=-10, R=(.0, .135, .215), L=(-.01, -.13, -.13), RF=(-.04, .05, 0), LF=(.05, -.05, 0))

READY = [(0, GUARD), (3.5, P(yaw=-14, lean=11, dz=-.05, hy=8, R=(.13, .03, .02), L=(.13, -.03, .02))), (9, COIL), (14, P(**dict(COIL, yaw=60, lean=-13, dz=-.125, dx=-.07, hy=-40)))]
GO = [(0, COIL), (2.4, P(yaw=4, lean=4, roll=0, dz=-.095, dx=.02, hy=-4, hp=-3, R=(.06, .06, .03), L=(.04, -.17, -.05), RF=(-.165, .055, 0), LF=(.195, -.05, 0))), (4.6, ROCKET), (8, P(**dict(ROCKET, lean=20, dz=-.10, dx=.11)))]
MISS = [(0, P(**dict(ROCKET, lean=20, dz=-.10, dx=.11))), (5, P(**dict(ROCKET, lean=31, yaw=-30, dz=-.12, dx=.13, hp=-2))), (10, P(yaw=12, lean=-12, dz=-.05, dx=-.05, hy=-6, hp=8, R=(.02, .14, .0), L=(-.03, -.155, -.09), RF=(-.10, .05, 0), LF=(.09, -.04, 0))), (18, GUARD)]
FILM = [(0, ROCKET), (6, P(**dict(ROCKET, lean=20, dz=-.10, dx=.11))),
        (10, JAB_R), (14, JAB_L), (18, JAB_R), (22, JAB_L), (26, JAB_R),
        (32, SEIZE), (38, HAUL), (42, P(**dict(HAUL, lean=-23, dz=-.14, dx=-.10))),
        (47, DIVE), (53, DIVE2),
        (58, LANDING), (62, CROUCH), (69, DEEPER),
        (72, SCOOP), (75, UPPER), (80, P(**dict(UPPER, yaw=-46, lean=-14))),
        (86, SOAR), (96, SOAR2), (106, SOAR),
        (111, DROP), (115, KNEEL), (120, P(**dict(KNEEL, lean=33, dz=-.18))), (127, FIST), (132, P(**dict(GUARD, dz=.0)))]
TABLES = dict(ult_ready=READY, ult_go=GO, ult_miss=MISS, ult=FILM)


def animate(name, t, body, feet, right, left, axis):
    keys, frame = TABLES[name], t * CLIPS[name]
    p = dict((k, curve([(f, d[k]) for f, d in keys], frame)) for k in REST)
    stand = body['dz']
    if name == 'ult_ready' and frame > 9:      # the arm is a drawn bow: everything trembles
        p['yaw'] += 1.6 * sin(frame * 2.9)
    body.update(yaw=p['yaw'], lean=p['lean'], roll=p['roll'], dx=p['dx'], dy=p['dy'], dz=stand + p['dz'], head_yaw=p['hy'], head_pitch=p['hp'])
    feet[0] += Vector(p['RF'])
    feet[1] += Vector(p['LF'])
    turn = (Quaternion((0, 0, 1), radians(p['yaw'])) @ Quaternion((1, 0, 0), radians(p['roll'])) @ Quaternion((0, 1, 0), radians(p['lean']))).inverted()
    return turn @ Vector(p['R']), turn @ Vector(p['L']), axis


def stretch(name, t):
    return 1.0
