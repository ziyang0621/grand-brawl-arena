"""灶火's level-3 ultimate. See tripo_ults.py; the film itself (paths, spins, flips) is arena-ult-kick.js.

ult_ready  taps the toe twice on the deck, then coils on the standing leg
ult_go     (loops) the saw: one leg straight out, the other folded, the trunk leaning away from the kick; the game spins him
ult_miss   lands too fast, skids with a foot out in front, straightens up
ult        not one motion but a sheet of key poses with short transitions; the film jumps to the pose it needs (POSE below = P in the film file)

Hands stay in his pockets, except for the tie at the very end.
"""
from mathutils import Vector
from tripo_throws import REST, curve, put

CLIPS = dict(ult_ready=13, ult_go=8, ult_miss=17, ult=128)
POCKET = dict(R=(.04, .08, -.23), L=(.04, -.08, -.23), axis=(1, 0, 0))
STAND = dict()
SAW = dict(lean=-30, roll=-6, dz=.0, hp=14, RF=(.455, -.07, .425), LF=(.13, -.015, .20))
READY = {
    0: STAND,
    # one, two on the toe cap: the heel strikes fire
    2.5: dict(lean=4, dz=-.012, hp=-10, RF=(-.105, .0, .105), LF=(.01, .0, 0)),
    4.2: dict(lean=5, dz=-.016, hp=-12, RF=(-.085, .0, .030), LF=(.01, .0, 0)),
    5.6: dict(lean=4, dz=-.012, hp=-12, RF=(-.105, .0, .100), LF=(.01, .0, 0)),
    7.2: dict(lean=6, dz=-.02, hp=-12, RF=(-.085, .0, .030), LF=(.01, .0, 0)),
    # coils: sinks on the standing leg, the burning one drawn back and up
    10: dict(lean=22, yaw=14, hips=10, dz=-.11, dx=-.02, hp=-16, RF=(-.21, .03, .16), LF=(.05, .0, 0)),
    13: dict(lean=30, yaw=20, hips=14, dz=-.135, dx=.0, hp=-22, RF=(-.26, .04, .215), LF=(.07, .0, 0)),
}
GO = {0: SAW, 2: dict(SAW, lean=-31, LF=(.12, -.015, .215)), 4: SAW, 6: dict(SAW, lean=-29, LF=(.14, -.015, .19)), 8: SAW}
MISS = {
    0: SAW,
    3.5: dict(lean=-20, dz=-.06, hp=8, RF=(.32, -.02, .16), LF=(-.06, .0, .06)),
    6: dict(lean=-23, roll=5, dz=-.115, dx=-.03, hp=12, RF=(.27, .02, .0), LF=(-.09, -.05, 0), R=(-.05, .17, -.06), L=(-.03, -.19, -.02)),
    10: dict(lean=-14, roll=-4, dz=-.10, dx=-.02, hp=4, RF=(.23, .02, 0), LF=(-.08, -.05, 0), R=(-.02, .17, -.10), L=(-.01, -.18, -.07)),
    13.5: dict(lean=12, dz=-.05, hp=-10, RF=(.10, .01, 0), LF=(-.03, -.02, 0)),
    17: STAND,
}
UP = dict(lean=-34, roll=-6, dz=.02, dx=.02, hp=-12, RF=(.135, -.075, .845), LF=(-.05, .04, .0))
SIDE = dict(lean=-36, roll=-8, dz=.0, hp=16, RF=(.465, -.085, .435), LF=(.10, .0, .23))
LEFT = dict(lean=-34, roll=10, dz=.0, hp=16, LF=(.46, .085, .45), RF=(.08, .0, .24))
CALM = dict(lean=-3, roll=2, dz=-.004, hp=-20, hy=-6, RF=(-.105, -.035, .075), LF=(.012, .02, 0))
LAST = dict(lean=-41, roll=-15, yaw=-12, dz=-.015, dx=.05, hy=12, hp=18, RF=(.475, -.13, .49), LF=(-.02, .06, 0))
SHOW = dict(lean=-22, roll=-9, yaw=-6, dz=-.008, dx=.0, hy=8, hp=8, RF=(.37, -.10, .63), LF=(-.02, .06, 0))
TIE = dict(lean=-7, roll=3, yaw=8, dz=-.004, hp=8, hy=-14, RF=(.03, .015, 0), LF=(-.02, .0, 0), R=(.085, -.085, -.105))
ULT = {
    0: SAW, 4: dict(SAW, LF=(.14, -.015, .19)),
    9: dict(lean=8, dz=-.05, hp=-4, RF=(.24, -.01, .19), LF=(.02, .0, .06)),          # folds
    12: dict(lean=-8, roll=-3, dz=-.01, hp=-8, RF=(.32, -.04, .443), LF=(-.02, .03, .03)),
    16: UP, 21: dict(UP, lean=-34, RF=(.12, -.08, .85)),                            # straight up
    24: dict(lean=-12, dz=.0, hp=-10, RF=(.29, -.05, .60), LF=(.02, .03, .07)),
    28: dict(lean=16, dz=-.02, hp=-10, RF=(.22, .0, .27), LF=(.08, .0, .19)),       # tucked
    33: SIDE, 38: dict(SIDE, lean=-38),                                             # flying side kick
    43: dict(lean=12, dz=-.02, hp=-6, RF=(.16, .0, .22), LF=(.12, .0, .26)),
    48: LEFT, 53: dict(LEFT, lean=-36),                                             # the other foot
    58: dict(lean=6, dz=.0, hp=-4, RF=(.10, .01, .13), LF=(.08, -.01, .15)),        # drops, knees loose
    62: dict(lean=20, dz=-.10, hp=-18, RF=(-.05, .02, .01), LF=(.05, -.01, .0)),    # touches down without a sound
    68: CALM, 76: dict(CALM, lean=-4, hp=-22, RF=(-.11, -.035, .085)),              # his back to it all, one heel up
    80: dict(lean=22, yaw=24, hips=18, roll=4, dz=-.085, hp=-10, hy=-16, RF=(.10, .02, .15), LF=(.02, .01, 0)),   # winds up
    85: LAST, 92: dict(LAST, lean=-43, RF=(.475, -.13, .50)),                       # the blow
    98: SHOW, 106: dict(SHOW, lean=-24, RF=(.365, -.10, .645)),                     # the leg stays up while the house falls
    111: dict(lean=-6, roll=-2, dz=-.01, hp=0, RF=(.17, -.02, .20), LF=(-.02, .04, 0)),
    115: dict(lean=0, dz=-.012, hp=-4, RF=(.05, .01, .0), LF=(-.01, .01, 0)),
    121: TIE, 124: dict(TIE, hp=12, R=(.09, -.08, -.09), hy=-10), 128: dict(TIE, hp=10, R=(.085, -.085, -.11)),
}
SHEET = dict(ult_ready=READY, ult_go=GO, ult_miss=MISS, ult=ULT)


def animate(name, t, body, feet, right, left, axis):
    marks = {f: {**REST, 'hips': 0, 'tilt': 0, **POCKET, **p} for f, p in SHEET[name].items()}
    names = sorted(marks)
    pose = {}
    for k in marks[names[0]]:
        pose[k] = curve([(f, Vector(marks[f][k]) if isinstance(marks[f][k], tuple) else marks[f][k]) for f in names], t * CLIPS[name])
    if name == 'ult':       # the exporter has already run the old 72-frame choreography (STYLE_ULT) over these: start again from the stance
        body['dz'] = .02
        for i, side in enumerate((1, -1)):
            feet[i][:] = (-.19, .105 * side, -.4191)
    body['hips'], body['tilt'] = pose['hips'], pose['tilt']
    return put(pose, body, feet)
