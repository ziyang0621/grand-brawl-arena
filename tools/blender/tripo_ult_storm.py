"""云雀, 「龙卷落天雷」. See tripo_ults.py for the interface and tripo_throws.py for the units (hands from the shoulder, feet as offsets from the stance).

ult_ready  (20)  the wind-up: she sinks, draws the staff up in front of her, and the rising air lifts her onto her toes; ends in frame 0 of `ult`
ult        (72)  k = 0 .. .72, one frame per .01: whirl overhead (0-12), thrust at the enemy (16-20), heave the tornado up (20-30), stir it (30-68), stop (70)
ult_call   (54)  one hand on the staff, the other free. 0-14 is k = .72 .. .82: head bowed, then the staff goes to the sky (13); 14-54 is the epilogue:
                 she comes down (22), twirls the staff to rest (24-40) and shoulders it (46)
Both hands ride the staff in the first two (apply_pose places the left one); hovering and turning round are in arena-ult-storm.js.
"""
from math import sin, cos, pi
from tripo_throws import curve, put, REST

CLIPS = dict(ult_ready=20, ult=72, ult_call=54)
TILT = pi / 6      # her fist holds the staff leaning back by this much from the axis it is given; the tables below say where the staff really points

GATHER = dict(R=(.15, -.03, .06), axis=(.08, .0, 1), lean=-7, dz=.004, hp=3, RF=(-.07, .045, 0), LF=(.075, -.045, 0))
READY = {
    6: dict(R=(.155, .0, -.15), axis=(-.12, .05, 1), lean=17, dz=-.115, hp=12, RF=(-.10, .05, 0), LF=(.10, -.05, 0)),
    12: dict(R=(.17, -.025, -.06), axis=(.0, .0, 1), lean=9, dz=-.07, hp=16, RF=(-.085, .05, 0), LF=(.09, -.05, 0)),
    20: GATHER,
}
THRUST = dict(R=(.225, -.02, .035), axis=(.96, .0, .28), yaw=-9, lean=20, dz=-.085, dx=.075, hp=-9, hy=3, RF=(-.15, .035, 0), LF=(.19, -.03, 0))
HOVER = dict(R=(.035, .0, .225), axis=(.0, .0, 1), lean=-9, dz=.012, hp=-9, RF=(-.03, .01, .0), LF=(-.075, -.01, .125), toes=(38, 52, 0))
HUSH = dict(R=(.15, -.02, .055), axis=(.02, .0, 1), lean=3, dz=.0, hp=10, RF=(-.01, .01, .0), LF=(-.05, -.01, .08), toes=(30, 42, 0))
STORM = {
    0: GATHER,
    2.5: dict(R=(.05, .015, .235), axis=(.2, .1, .95), lean=-8, dz=.0, hp=-4, RF=(-.06, .05, 0), LF=(.07, -.05, 0)),
    9.5: dict(R=(.015, .03, .245), axis=(.2, .1, .95), lean=-9, dz=-.005, hp=-3, RF=(-.06, .05, 0), LF=(.07, -.05, 0)),
    11.5: dict(R=(-.035, .075, .165), axis=(-.75, .25, .55), yaw=22, lean=-13, dz=-.03, dx=-.03, hp=6, hy=-12, RF=(-.09, .04, 0), LF=(.05, -.035, .05)),
    16.5: THRUST,
    20.5: dict(THRUST, R=(.215, -.02, .025), axis=(.97, .0, .22), lean=21, dz=-.095),
    24: dict(R=(.18, .0, -.085), axis=(.80, .0, .60), yaw=-3, lean=12, dz=-.115, dx=.03, hp=-6, RF=(-.12, .045, 0), LF=(.13, -.045, 0)),
    30: dict(R=(.075, .0, .205), axis=(.12, .0, 1), lean=-15, dz=.008, hp=-14, RF=(-.05, .035, .0), LF=(.06, -.035, .0)),
    36: HOVER,
    64: HOVER,
    70: HUSH,
    72: HUSH,
}
BOWED = dict(R=(.165, -.055, .005), L=(.03, -.15, -.155), axis=(.03, .05, 1), lean=6, dz=.0, hp=13, RF=(-.01, .01, .0), LF=(-.05, -.01, .08), toes=(30, 42, 0))
SKY = dict(R=(.022, .012, .262), L=(-.05, -.185, -.075), axis=(.05, -.04, 1), yaw=6, lean=-13, dz=.012, hp=-15, RF=(.0, .01, .0), LF=(-.085, -.005, .15), toes=(34, 58, 0))
SHOULDER = dict(R=(.085, .035, -.05), L=(.035, -.115, -.135), axis=(-.52, .20, .83), yaw=6, roll=4, lean=-4, dz=.0, dy=.012, hp=2, hy=-4, RF=(-.03, .035, 0), LF=(.045, -.03, 0))
CALL = {
    0: BOWED,
    5: dict(BOWED, R=(.165, -.05, .02), lean=3, hp=5),
    9: dict(R=(.145, -.025, .075), L=(.04, -.15, -.14), axis=(.06, .05, 1), lean=1, dz=-.012, hp=-2, RF=(-.005, .01, .01), LF=(-.05, -.01, .08), toes=(30, 42, 0)),
    12.6: SKY,
    15: dict(SKY, lean=-14, hp=-17),
    18: dict(R=(.09, .045, .20), L=(-.02, -.17, .0), axis=(.10, .15, 1), yaw=2, lean=-6, dz=.0, hp=-4, RF=(-.02, .02, .01), LF=(-.03, -.02, .09), toes=(24, 30, 0)),
    22: dict(R=(.155, .055, -.02), L=(.03, -.165, -.04), axis=(.12, .30, .95), lean=13, dz=-.105, hp=-2, RF=(-.07, .05, 0), LF=(.08, -.05, 0)),
    26: dict(R=(.165, .055, .0), L=(.02, -.15, -.09), axis=(.12, .25, .95), lean=5, dz=-.05, hp=2, RF=(-.05, .045, 0), LF=(.07, -.045, 0)),
    38: dict(R=(.16, .055, .01), L=(.02, -.145, -.10), axis=(.12, .25, .95), lean=0, dz=-.02, hp=2, RF=(-.04, .04, 0), LF=(.06, -.04, 0)),
    42: dict(R=(.13, .06, .04), L=(.04, -.13, -.12), axis=(-.15, .22, .96), yaw=3, lean=-3, dz=-.01, hp=2, RF=(-.03, .035, 0), LF=(.05, -.03, 0)),
    46: SHOULDER,
    54: dict(SHOULDER, lean=-5, hp=3),
}
TURNS = ((0, 12, 2, .95, .30), (31, 69, 5, .66, .74))   # `ult`: from frame, to frame, whole turns of the staff, how wide the circle is, how far it stays upright


def step(a, b, t):
    u = min(1, max(0, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)


def animate(name, t, body, feet, right, left, axis):
    c, s = cos(TILT), sin(TILT)
    base = dict(REST, toes=(0, 0, 0), R=tuple(right), L=tuple(left), axis=(axis[0] * c - axis[2] * s, axis[1], axis[0] * s + axis[2] * c))
    frame = t * CLIPS[name]
    table = dict(ult_ready=READY, ult=STORM, ult_call=CALL)[name]
    keys = [(f, dict(base, **table[f])) for f in sorted(table)]
    if name == 'ult_ready':
        keys.insert(0, (0, base))
    pose = dict((k, curve([(f, d[k]) for f, d in keys], frame)) for k in base)
    if name == 'ult_ready':     # she strains against the rising air
        pose['roll'] += 1.2 * sin(frame * 2.1) * step(8, 14, frame) * (1 - step(17, 20, frame))

    def swing(x, y, z, w):
        turn = pose['axis'].copy()
        turn.x, turn.y, turn.z = x, y, z
        pose['axis'] = pose['axis'].normalized() * (1 - w) + turn.normalized() * w
    if name == 'ult':
        for a, b, n, wide, up in TURNS:
            w = step(a, a + 3.5, frame) * (1 - step(b - 3, b, frame))
            if w > 0:
                q = (frame - a) / (b - a) * 2 * pi * n
                swing(cos(q) * wide, sin(q) * wide, up, w)
                pose['roll'] += 5 * sin(q) * w
                pose['lean'] += 4 * cos(q) * w
                pose['hy'] += 5 * sin(q) * w
    if name == 'ult_call' and 22 < frame < 42:      # the twirl: a wheel in front of her, square to the lens she has turned to
        w, q = step(22, 25.5, frame) * (1 - step(38, 42, frame)), (frame - 22) / 20 * 2 * pi * 2
        swing(.30 + .30 * (1 - cos(q)), -sin(q), cos(q), w)       # past her front, never straight down: her wrist would flip over there
        pose['roll'] += 2.5 * sin(q) * w
    if name != 'ult_ready' and pose['dz'] > -.02:   # breathing
        pose['dz'] += .004 * sin(frame * .55)
    a = pose['axis'].copy()
    a.x, a.z = a.x * c + a.z * s, a.z * c - a.x * s
    pose['axis'] = a
    body['boot'] = (pose['toes'][0], pose['toes'][1])      # hanging toes
    return put(pose, body, feet)
