"""Hit reactions shared by both Tripo exporters: one pose per place a blow can land.

flinch_high   the head snaps back, the chest opens, one foot steps back
flinch_low    doubled over a gut blow: hips driven back, arms folded over the belly, head down
flinch_left   head and shoulders whipped round and thrown to his OWN left, seen in the game (the blow came from his right)
flinch_right  the mirror image
flinch_back   struck from behind: chest thrown forward, head and arms trailing, a stumbling step
stagger       guard break or a heavy blow that does not floor him: reels back two steps, arms windmilling
guard_hit     a blow taken on the guard: pushed back behind it, then settles (starts and ends in the guard pose)

arena-flinch.js scrubs these by the simulation, so keep the marks: 0-2 only the last bit of the way in (the game never plays it: a blow is
sudden, he is simply there); 2 = the extreme pose, shown from the contact frame on and through the freeze; held to HOLD (5); the last frame is the idle stance (the guard for guard_hit).

Units and axes as in tripo_combat.py. Mind the names: +Y is the side the rig calls Right, which on screen is the fighter's own left (the
scan is mirrored; the weapon hand is there too). A clip name means the side seen in the game.
"""
import math
from mathutils import Vector

CLIPS = dict(flinch_high=13, flinch_low=13, flinch_left=13, flinch_right=13, flinch_back=13, stagger=16, guard_hit=8)
EXTREME, HOLD = 2, 5
LEAD = .8           # how far into the extreme pose the clip starts

STAND = .02                                    # PIRATE_STAND
SWORD = ((.145, .025, -.155), (.075, -.035, -.19))
REST = dict(fist=((.10, .045, -.035), (.12, -.05, -.015)), kick=((.04, .08, -.23), (.04, -.08, -.23)))
ZERO = dict(lean=0, yaw=0, roll=0, hy=0, hp=0, dx=0, dy=0, dz=0, RF=(0, 0, 0), LF=(0, 0, 0), ride=1)

# lean > 0 forward, yaw > 0 and roll < 0 towards +Y; RF / LF are offsets from the stance; R / L are hands from the shoulder; `ride` keeps
# the staff's off hand on the staff. Keep an outstretched hand well away from the elbow's own direction (straight out, a little back and down):
# there the elbow has no side to bend to and the arm flips.
KEYS = {
    'flinch_high': [
        (2, dict(lean=-29, hp=-27, yaw=-9, roll=5, dx=-.075, dz=-.05, R=(.03, .19, -.09), L=(.07, -.18, .09), RF=(.02, .01, 0), LF=(-.10, -.02, .055), axis=(.6, .75, .1), ride=0)),
        (5, dict(lean=-24, hp=-20, yaw=-7, roll=4, dx=-.085, dz=-.06, R=(.03, .175, -.12), L=(.04, -.185, .02), RF=(.02, .01, 0), LF=(-.17, -.02, 0), axis=(.65, .7, .2), ride=0)),
        (9, dict(lean=-5, hp=4, yaw=-3, roll=1, dx=-.03, dz=-.04, RF=(.02, 0, 0), LF=(-.13, -.01, .015), ride=.6)),
    ],
    'flinch_low': [
        (2, dict(lean=45, hp=26, yaw=5, dx=-.165, dz=-.07, R=(.12, -.035, -.15), L=(.12, .03, -.17), RF=(.04, .02, 0), LF=(-.03, -.02, 0), axis=(.5, .75, -.42), ride=0)),
        (5, dict(lean=41, hp=24, yaw=4, dx=-.15, dz=-.10, R=(.11, -.03, -.16), L=(.11, .03, -.18), RF=(.04, .02, 0), LF=(-.03, -.02, 0), axis=(.5, .75, -.42), ride=0)),
        (9, dict(lean=17, hp=6, yaw=2, dx=-.05, dz=-.05, RF=(.02, .01, 0), LF=(-.02, -.01, 0), ride=.7)),
    ],
    'flinch_left': [
        (2, dict(lean=-10, yaw=34, roll=-19, hy=34, hp=-6, dx=-.03, dy=.065, dz=-.035, R=(.03, .18, .06), L=(.15, .02, -.02), RF=(-.05, .075, 0), LF=(.02, .02, .06), axis=(-.1, .85, .5), ride=0)),
        (5, dict(lean=-6, yaw=30, roll=-16, hy=28, hp=2, dx=-.03, dy=.07, dz=-.055, R=(.04, .17, .02), L=(.14, .01, -.06), RF=(-.05, .075, 0), LF=(.02, .01, 0), axis=(.1, .85, .45), ride=0)),
        (9, dict(lean=3, yaw=10, roll=-5, hy=5, hp=4, dx=-.01, dy=.03, dz=-.035, RF=(-.03, .03, .01), LF=(.01, 0, 0), ride=.6)),
    ],
    'flinch_right': [
        (2, dict(lean=-10, yaw=-34, roll=19, hy=-34, hp=-6, dx=-.03, dy=-.065, dz=-.035, R=(.15, .0, -.01), L=(.03, -.18, .06), RF=(.02, -.02, .06), LF=(-.05, -.075, 0), axis=(.55, .35, .75), ride=0)),
        (5, dict(lean=-6, yaw=-30, roll=16, hy=-28, hp=2, dx=-.03, dy=-.07, dz=-.055, R=(.14, .0, -.05), L=(.04, -.17, .02), RF=(.02, -.01, 0), LF=(-.05, -.075, 0), axis=(.6, .35, .7), ride=0)),
        (9, dict(lean=3, yaw=-10, roll=5, hy=-5, hp=4, dx=-.01, dy=-.03, dz=-.035, RF=(.01, 0, 0), LF=(-.03, -.03, .01), ride=.6)),
    ],
    'flinch_back': [
        (2, dict(lean=27, hp=-46, yaw=6, dx=.10, dz=-.06, R=(-.16, .10, -.13), L=(-.16, -.11, -.12), RF=(.13, .0, .06), LF=(-.02, 0, 0), axis=(-.75, .55, .2), ride=0)),
        (5, dict(lean=36, hp=-34, yaw=5, dx=.12, dz=-.09, R=(-.11, .10, -.17), L=(-.12, -.10, -.16), RF=(.22, .0, 0), LF=(-.03, 0, .01), axis=(-.3, .75, .5), ride=0)),
        (9, dict(lean=18, hp=-6, yaw=2, dx=.06, dz=-.055, RF=(.15, 0, 0), LF=(.02, 0, .03), ride=.6)),
    ],
    'stagger': [
        (2, dict(lean=-31, hp=-20, yaw=12, roll=-6, dx=-.09, dz=-.06, R=(-.06, .20, .01), L=(.05, -.15, .19), RF=(.02, .01, 0), LF=(-.10, -.03, .06), axis=(-.2, .9, .3), ride=0)),
        (5, dict(lean=-27, hp=-10, yaw=-10, roll=5, dx=-.10, dz=-.07, R=(.03, .17, .14), L=(-.07, -.18, .08), RF=(.02, .01, .02), LF=(-.20, -.04, 0), axis=(.1, .7, .75), ride=0)),
        (8.5, dict(lean=-19, hp=-4, yaw=-14, roll=7, dx=-.07, dz=-.06, R=(.13, .13, -.10), L=(.03, -.17, .08), RF=(-.12, .03, .06), LF=(-.12, -.04, 0), axis=(.75, .55, .3), ride=0)),
        (11, dict(lean=-5, hp=6, yaw=6, roll=-3, dx=-.03, dz=-.07, R=(.09, .14, -.13), L=(.10, -.13, -.06), RF=(-.16, .03, 0), LF=(.0, -.03, .02), axis=(.7, .5, .5), ride=.2)),
    ],
}
# What only one build needs: the cook gives up his pockets only for the gut blow and to keep his balance; the gunner's short stiff torso has to be told to bend.
STYLE = {
    ('gun', 'flinch_low', 2): dict(lean=58),
    ('gun', 'flinch_low', 5): dict(lean=54),
    ('staff', 'flinch_high', 2): dict(axis=(.8, .4, -.45)),        # keep the big staff head off her face, and the shaft out of her back
    ('staff', 'flinch_high', 5): dict(axis=(.85, .45, -.3)),
    ('staff', 'flinch_back', 2): dict(axis=(-.2, .95, .2)),
    ('staff', 'flinch_back', 5): dict(axis=(-.15, .95, .3)),
    ('kick', 'flinch_low', 2): dict(R=(.13, -.02, -.17), L=(.13, .03, -.19), RF=(.04, .02, .018), LF=(-.03, -.02, .018)),   # his boots have no ankle: they tip with the shin
    ('kick', 'flinch_low', 5): dict(R=(.12, -.02, -.18), L=(.12, .03, -.20), RF=(.04, .02, .018), LF=(-.03, -.02, .018)),
    ('kick', 'flinch_back', 5): dict(RF=(.19, 0, .04), LF=(-.03, 0, .04)),
    ('staff', 'stagger', 11): dict(RF=(-.16, .03, .02)),
    ('kick', 'stagger', 11): dict(RF=(-.16, .03, .02)),
    ('swordshield', 'flinch_back', 2): dict(lean=38),              # the long coat hides the bend
    ('swordshield', 'flinch_back', 5): dict(lean=47),
    ('staff', 'flinch_back', 9): dict(ride=.15),
}


def curve(keys, t):
    """Hermite through (frame, value) keys: at rest at both ends and on the two marks of the held pose, flowing through the others."""
    n = len(keys)
    i = 0
    while i < n - 2 and t > keys[i + 1][0]:
        i += 1

    def slope(j):
        if j in (0, n - 1) or keys[j][0] in (EXTREME, HOLD) and n < 6:
            return keys[j][1] * 0
        return (keys[j + 1][1] - keys[j - 1][1]) * (1 / (keys[j + 1][0] - keys[j - 1][0]))
    (t0, a), (t1, b) = keys[i], keys[i + 1]
    h = t1 - t0
    u = min(1, max(0, (t - t0) / h))
    u2, u3 = u * u, u * u * u
    return a * (2 * u3 - 3 * u2 + 1) + slope(i) * (h * (u3 - 2 * u2 + u)) + b * (3 * u2 - 2 * u3) + slope(i + 1) * (h * (u3 - u2))


def animate(name, t, style, body, feet, right, left, axis):
    if name not in CLIPS:
        return right, left, axis
    f = t * CLIPS[name]
    if name == 'guard_hit':     # `body`, hands and weapon arrive in the guard pose; the arms give, the back foot takes the push
        w = curve([(0, LEAD), (EXTREME, 1.), (3.5, .85), (8, 0.)], f)
        body['lean'] -= 21 * w
        body['dx'] -= .095 * w
        body['dz'] -= .03 * w
        body['head_pitch'] += 17 * w
        body['yaw'] += 5 * w
        for hand in (right, left):
            hand.x -= .055 * w
            hand.z += .025 * w
        feet[1].x -= .10 * w
        feet[0].x += .03 * w
        axis = Vector(axis)
        axis.x -= .3 * w
        if style == 'staff':
            left = right + axis.normalized() * .24 + Vector((0, -.07, 0))
        return right, left, axis.normalized()
    r0, l0 = REST.get(style, SWORD)
    axis = Vector(axis).normalized()
    base = dict(ZERO, R=r0, L=l0, axis=tuple(axis))
    keys = [(k, dict(base, **dict(d, **STYLE.get((style, name, k), {})))) for k, d in KEYS[name]] + [(CLIPS[name], base)]
    def lead(d, k):         # frame 0: part of the way from the stance to the extreme pose
        a, b = base[k], d[k]
        return tuple(x + (y - x) * LEAD for x, y in zip(a, b)) if isinstance(b, tuple) else a + (b - a) * LEAD
    keys = [(0, {k: lead(keys[0][1], k) for k in base})] + keys
    s = {}
    for k in base:
        s[k] = curve([(q, Vector(d[k]) if isinstance(d[k], tuple) else float(d[k])) for q, d in keys], f)
    s['axis'].normalize()
    body.update(lean=s['lean'], yaw=s['yaw'], roll=s['roll'], dx=s['dx'], dy=s['dy'], dz=STAND + s['dz'], head_yaw=s['hy'], head_pitch=s['hp'])
    for i, (k, y) in enumerate((('RF', .105), ('LF', -.105))):
        feet[i] = Vector((-.19, y, -.4191)) + s[k]
        feet[i].z = max(-.4191, feet[i].z)
    right, left = s['R'], s['L']
    if style == 'staff':        # the off hand rides the staff in the stance and is knocked off it by the blow
        left = left.lerp(right + s['axis'] * .24 + Vector((0, -.07, 0)), max(0, min(1, s['ride'])))
    return right, left, s['axis']
