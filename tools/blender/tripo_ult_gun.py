"""火哨: 流星百炮阵. See tripo_ults.py for the interface and arena-ult-gun.js for which frame plays when.

ult_ready   the wind-up: the pistol comes up at arm's length, one eye closed, then swings away towards the sky
ult         a strip of held poses that the film scrubs at its own pace:
            0-14 signal shot straight up (frames 8-11 are also his victory pose, see ceremonyPose) | 18-28 'fire!' | 32-42 the stamp
            46-54 boot on the breech, the wink | 58-66 pistol along the barrel and the big shot | 70-78 riding the recoil | 82-106 blows the smoke away
Units and frame as in tripo_throws: X forward, Y to the weapon side, Z up; hands from the shoulder, feet as offsets from the stance, pirate units.
"""
from math import cos, sin, radians
from mathutils import Vector
from tripo_throws import REST, curve

CLIPS = dict(ult_ready=20, ult=106)
STANCE, STAND = Vector((-.19, .105, -.4191)), .02


def out(yaw, x, y, z):
    """A hand position meant in the direction the fighter faces, although the shoulders are turned by yaw."""
    a = radians(-yaw)
    return (x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z)


AIM = dict(yaw=-34, hy=26, R=out(-34, .238, -.01, .075), axis=(1, 0, .05), L=(-.055, -.10, -.10), lean=2, dz=-.03, RF=(.09, -.02, 0), LF=(-.09, -.02, 0))
UP = dict(yaw=-10, hy=4, R=(.012, .02, .252), axis=(.02, 0, 1), L=(.035, -.10, -.09), lean=-7, dz=-.008, hp=-12, RF=(.05, .03, 0), LF=(-.05, -.04, 0))
READY = {
    6: AIM,
    9: dict(AIM, lean=5, dz=-.038, hp=2),
    15: dict(AIM, lean=6, dz=-.045, hp=3),
    17.5: dict(AIM, R=out(-24, .20, .02, -.06), axis=(.9, 0, -.4), yaw=-24, hy=18, lean=9, dz=-.075, hp=4),
    20: dict(UP, R=(.15, .03, .13), axis=(.75, 0, .7), lean=0, dz=-.04, hp=0),
}
ULT = {
    0: READY[20],
    # bang: he ducks away from his own shot, the free hand over the ear
    3: dict(UP, L=(.045, .025, .135), lean=-5, dz=-.05, hp=14, hy=-8, roll=-4),
    6: dict(UP, L=(.045, .025, .135), R=(.014, .03, .222), axis=(-.10, .05, 1), lean=-9, dz=-.062, hp=15, hy=-10, roll=-6),
    10: dict(UP, L=(.02, -.125, -.03), lean=-10, hp=-16),
    14: dict(UP, L=(.02, -.125, -.03), lean=-11, hp=-18),
    # fire!
    18: dict(R=(-.055, .05, .205), axis=(-.55, .1, .85), L=(.17, -.06, .03), yaw=20, hy=-14, lean=-13, dz=-.02, RF=(.03, .02, .06), LF=(-.07, -.03, 0)),
    22: dict(R=out(-30, .245, -.015, .04), axis=(1, 0, -.02), L=(-.13, -.12, .03), yaw=-30, hy=24, lean=15, dz=-.085, dx=.05, hp=-9, RF=(.20, .01, 0), LF=(-.16, -.04, 0)),
    28: dict(R=out(-30, .240, -.015, .05), axis=(1, 0, .03), L=(-.13, -.12, .04), yaw=-30, hy=24, lean=13, dz=-.08, dx=.045, hp=-9, RF=(.20, .01, 0), LF=(-.16, -.04, 0)),
    # knee up to the chest, stamp
    32.5: dict(R=(.02, .13, .17), axis=(.1, .35, .93), L=(.03, -.14, .17), lean=-9, roll=-3, dz=.012, hp=4, RF=(.17, -.03, .27), LF=(-.02, .02, 0)),
    35: dict(R=(.0, .13, .17), axis=(.0, .35, .93), L=(.01, -.14, .17), lean=-11, roll=-4, dz=.015, hp=6, RF=(.18, -.03, .31), LF=(-.02, .02, 0)),
    38: dict(R=(.07, .17, -.09), axis=(.45, .75, .3), L=(.08, -.17, -.09), lean=16, roll=0, dz=-.125, dx=.02, hp=-16, RF=(.14, .03, 0), LF=(-.10, -.06, 0)),
    42: dict(R=(.07, .17, -.10), axis=(.45, .75, .35), L=(.08, -.17, -.10), lean=15, roll=0, dz=-.115, dx=.02, hp=-15, RF=(.14, .03, 0), LF=(-.10, -.06, 0)),
    # one boot on the breech, the arm across the knee, the pistol idly beside the cheek
    47: dict(R=(.135, .085, .02), axis=(.12, .16, .98), L=(.015, -.115, -.125), yaw=-6, lean=13, roll=2, dz=-.012, dx=.01, hp=-8, RF=(.25, -.02, .29), LF=(-.02, -.03, 0)),
    54: dict(R=(.135, .085, .035), axis=(.05, .20, .97), L=(.015, -.115, -.125), yaw=-6, lean=19, roll=5, dz=-.02, dx=.03, hp=-14, RF=(.25, -.02, .29), LF=(-.02, -.03, 0)),
    # along the barrel: 'there'
    59: dict(R=out(-26, .245, -.02, .055), axis=(1, 0, .16), L=(-.10, -.13, .05), yaw=-26, hy=20, lean=10, dz=-.02, dx=.03, hp=-4, RF=(.25, -.02, .29), LF=(-.05, -.04, 0)),
    62: dict(R=out(-26, .235, -.02, .085), axis=(1, 0, .30), L=(-.12, -.15, .10), yaw=-26, hy=20, lean=4, dz=-.03, dx=.0, hp=-4, RF=(.25, -.02, .29), LF=(-.06, -.05, 0)),
    66: dict(R=(.13, .11, .18), axis=(.55, .2, .8), L=(-.06, -.17, .13), yaw=-12, hy=10, lean=-12, dz=-.05, dx=-.02, hp=4, RF=(.24, .0, .29), LF=(-.09, -.05, 0)),
    # low, both boots wide, arms out: he rides it like a wave
    71: dict(R=(.02, .185, .07), axis=(.1, .55, .83), L=(.09, -.18, .05), yaw=14, hy=-12, lean=21, roll=-5, dz=-.15, hp=-20, RF=(.20, .02, .10), LF=(-.10, -.05, 0)),
    78: dict(R=(.03, .185, .04), axis=(.1, .6, .80), L=(.08, -.18, .09), yaw=16, hy=-14, lean=17, roll=6, dz=-.14, hp=-18, RF=(.20, .02, .10), LF=(-.10, -.05, 0)),
    # upright and easy, the muzzle in front of the lips
    83: dict(R=(.150, -.045, -.075), axis=(.10, -.10, 1), L=(.01, -.115, -.125), yaw=6, lean=-5, roll=-2, dz=-.004, hp=2, RF=(.05, .0, 0), LF=(-.04, -.03, 0)),
    88: dict(R=(.150, -.050, -.068), axis=(.08, -.12, 1), L=(.01, -.115, -.125), yaw=6, lean=1, roll=-2, dz=-.012, hp=9, RF=(.05, .0, 0), LF=(-.04, -.03, 0)),
    93: dict(R=(.155, -.045, -.075), axis=(.12, -.08, 1), L=(.01, -.115, -.125), yaw=6, lean=2, roll=-2, dz=-.012, hp=9, RF=(.05, .0, 0), LF=(-.04, -.03, 0)),
    # and the pistol rests on the shoulder
    100: dict(R=(.075, .05, .02), axis=(-.62, .22, .76), L=(.01, -.115, -.125), yaw=-4, lean=-7, roll=4, dz=.0, hp=-3, hy=6, RF=(.05, .0, 0), LF=(-.04, -.03, 0)),
    106: dict(R=(.075, .05, .02), axis=(-.62, .22, .76), L=(.01, -.115, -.125), yaw=-4, lean=-8, roll=4, dz=.0, hp=-4, hy=6, RF=(.05, .0, 0), LF=(-.04, -.03, 0)),
}

# Ways round the front of the shoulder for the free hand: straight through it, the arm would flip over.
VIA = {1.5: (.115, -.055, .035), 8: (.115, -.075, .065)}


def animate(name, t, body, feet, right, left, axis):
    # 'ult' comes here with the old 72-frame choreography already applied: start from the plain stance again
    for foot, side in zip(feet, (1, -1)):
        foot.x, foot.y, foot.z = STANCE.x, side * STANCE.y, STANCE.z
    table = READY if name == 'ult_ready' else ULT
    base = dict(REST, R=(.145, .025, -.155), L=(.075, -.035, -.19), axis=(.55, 0, .83))
    keys = [(f, dict(base, **table[f])) for f in sorted(table)]
    if name == 'ult_ready':
        keys.insert(0, (0, base))
    frame = t * CLIPS[name]
    track = dict((k, [(f, d[k]) for f, d in keys]) for k in base)
    if name == 'ult':
        track['L'] = sorted(track['L'] + list(VIA.items()))
    pose = dict((k, curve(track[k], frame)) for k in base)
    body.update(yaw=pose['yaw'], lean=pose['lean'], roll=pose['roll'], dx=pose['dx'], dy=pose['dy'], dz=STAND + pose['dz'], head_yaw=pose['hy'], head_pitch=pose['hp'])
    feet[0] += pose['RF']
    feet[1] += pose['LF']
    return Vector(pose['R']), Vector(pose['L']), Vector(pose['axis']).normalized()
