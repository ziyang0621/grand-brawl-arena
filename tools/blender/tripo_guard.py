"""Guarding: one stance per fighting style, and how it takes a blow. Shared by both Tripo exporters.

guard         (36 frames)  0 the ready stance, 3 the front foot is down, BRACED (6) in the stance, a little deeper than it will be held;
                           from LOOP (12) to 36 he strains against it, and frame 36 equals frame 12, so the game can hold it for ever
guard_hit     (8)          a light blow: mark 2 = the arms give and the knees sink, back in the stance at the end
guard_heavy   (16)         a heavy blow: 2 = driven back over the rear leg, held to 5 while the game slides him over the deck, 10 = he shoves
                           back, 16 = the stance
guard_parry   (12)         a perfect guard: 2 = the whole body thrown forward behind the shield / blade / shin, 5 held, 12 = the stance
guard_walk    (16, loops)  shuffling in the stance: the front foot reaches, the rear foot follows; the game ties it to the way covered
guard_side    (16, loops)  the same across the line of the fight, to the weapon side (+Y). The game mixes the two by the way he really goes and plays
                           each backwards for the other way, so in both the front foot is in the air around .8 and the rear foot around .3
                           (the cook has only the standing leg: on the deck to .5, in the air after it)

arena-flinch.js scrubs these by the simulation, so change the marks in both places.
Units and frame as everywhere: X forward, Y to the weapon side, Z up; hands from the shoulder, feet as offsets from the ready stance, pirate units.
yaw > 0 brings the shield shoulder (-Y) forward. Extra keys of a stance, all blended in and out like the rest:
  shield, brace   the direction the buckler faces (armature space) and how much of the forearm twist that turns it there is applied
  ride, along     the off hand on the weapon: `along` = how far from the main fist, measured on the weapon axis; ride 0..1 = how much of that
                  replaces L. With ride 1 the hand is exactly on the shaft / barrel / back of the blade, wherever the main hand goes
  eR, eL          the way each elbow points (torso frame); elbows 0..1 = how much of that replaces the exporter's own pole
  boots           pitch of each boot in degrees (R, L), for a raised leg or a heel off the deck
  soles           0..1 (R, L), for rigs whose boots would tip with the shin (the cook's shoes hang on bones of their own, the stormcaller has no
                  ankle): 1 = pitched as `boots` says, flat on the deck
  turn            bare forearms turned about their own length (degrees); fist 0..1 closes the hands
  bend            0..1 = the arms are solved with their real length, for a rig whose arm bones are stored too short
`push` is added at mark 10 of guard_heavy, where he shoves back. `clasp` lays the palm of the off hand on a barrel, see apply_pose.
`first` changes the first step on the way in (frame STEP), and a style may bring its own `walk(t, pose)` for guard_walk and `across(t, pose)` for
guard_side; `side` is an offset from the stance all through guard_side.
"""
from math import cos, pi, sin
from mathutils import Vector
import tripo_throws

CLIPS = dict(guard=36, guard_hit=8, guard_heavy=16, guard_parry=12, guard_walk=16, guard_side=16)
STEP, BRACED, LOOP = 3, 6, 12
REACH = .075          # half a shuffle, on the deck for .6 of the cycle: arena-tripo.js tripoStride()
SIDE = .07            # the same for guard_side

REST = dict(tripo_throws.REST, shield=(.62, -.78, 0), brace=0, ride=0, along=.24, eR=(-.15, 1, -.2), eL=(-.15, -1, -.2), elbows=0, boots=(0, 0), soles=(0, 0),
            turn=0, fist=0, bend=0)

# One block per style: `stance`, then the offsets from it at the peak of a light blow, a heavy blow and a perfect guard.
STYLES = {}

# ---- guardian: behind the shield, the shoulder in it, the sword low and back, ready to answer
STYLES['swordshield'] = dict(
    stance=dict(L=(.105, .095, .012), R=(-.085, .125, -.16), axis=(-.80, .28, -.12), shield=(.97, -.24, 0), brace=1,
                yaw=34, lean=18, dz=-.155, dx=.075, hy=-22, hp=-6, RF=(-.19, .045, 0), LF=(.24, -.02, 0)),
    first=dict(brace=1, L=(.02, -.01, -.03)),       # the shield comes round to the front first, the body follows
    hit=dict(L=(-.05, 0, -.004), lean=-9, dz=-.014, dx=-.03, hp=7, roll=-2),
    heavy=dict(L=(-.055, 0, -.01), lean=-20, dz=-.05, dx=-.125, hp=13, roll=-3, RF=(-.02, .01, 0)),
    parry=dict(L=(.09, -.03, .015), lean=9, yaw=12, dz=-.015, dx=.09, hp=-7, hy=-6, RF=(-.03, 0, 0), LF=(.07, 0, 0)))
# ---- end guardian

# ---- swordsman
def sword_heel(deg):
    """The heel comes up and the tip of the boot stays where it is on the deck: how far the ankle travels (pitch of the boot in degrees)."""
    s, c, x, z = sin(deg * pi / 180), sin((90 - deg) * pi / 180), .156, -.08      # x, z: the tip of the sole, from the ankle
    return x - x * c - z * s, z + x * s - z * c


def sword_walk(t, pose):
    """Shuffling behind the blade: the default steps, but in a lunge this long the rear heel has to come up before the boot leaves the deck."""
    pose['RF'] = pose['RF'] + Vector((.03, 0, 0))
    for foot, ph in (('LF', 0), ('RF', .5)):
        u = (t + ph) % 1
        x = REACH * (1 - 2 * u / .6) if u < .6 else REACH * (-1 + 2 * smooth((u - .6) / .4))
        z = 0 if u < .6 else sin(pi * (u - .6) / .4) * .035
        if foot == 'RF' and .3 < u < .85:
            heel = 14 * (smooth((u - .3) / .3) if u < .6 else 1 - smooth((u - .6) / .25))
            pose['boots'] = Vector((heel, 0))
            x, z = x + sword_heel(heel)[0], z + sword_heel(heel)[1]
        pose[foot] = pose[foot] + Vector((x, 0, z))
    pose['dz'] += .006 * sin(4 * pi * t)


# the blade is a bar across his chest, tip up and out over the front knee; the open off hand is flat on its back
STYLES['sword'] = dict(
    stance=dict(R=(.156, -.092, -.127), L=(.13, .0, .03), axis=(.30, -.50, .77), ride=1, along=.15, eR=(-.2, .8, -.5), eL=(-.1, -.7, -.8), elbows=1,
                yaw=22, lean=18, dz=-.158, dx=.08, hy=-14, hp=-7, RF=(-.233, .045, 0), LF=(.24, -.02, 0)),
    hit=dict(R=(-.057, .01, .004), lean=-9, dz=-.022, dx=-.022, hp=8, roll=-2),
    heavy=dict(R=(-.084, -.012, -.004), axis=(-.08, .04, .02), lean=-25, yaw=6, dz=.004, dx=-.10, hp=15, hy=-4, roll=-3, RF=(-.025, 0, 0)),
    parry=dict(R=(.062, .024, .052), lean=10, yaw=-13, dz=-.012, dx=.09, hp=-6, hy=8, LF=(.07, 0, 0), RF=(sword_heel(22)[0], 0, sword_heel(22)[1]), boots=(22, 0)),
    walk=sword_walk, side=dict(RF=(.02, 0, 0)))
# ---- end swordsman

# ---- brawler: a low, wide stance and a tight double wall of forearms, fists closed, the face looking out over them
# turn: his fingers point home and the blow lands on the bone; push: he shoves both forearms out


def fist_walk(t, pose):
    """The common shuffle with the rear foot a little nearer: his short leg is almost straight in the stance and could not reach further back."""
    pose['RF'] = pose['RF'] + Vector((.065, 0, 0))
    for foot, ph in (('LF', 0), ('RF', .5)):
        u = (t + ph) % 1
        x = REACH * (1 - 2 * u / .6) if u < .6 else REACH * (-1 + 2 * smooth((u - .6) / .4))
        pose[foot] = pose[foot] + Vector((x, 0, 0 if u < .6 else sin(pi * (u - .6) / .4) * .035))
    pose['dz'] += .006 * sin(4 * pi * t)


STYLES['fist'] = dict(
    stance=dict(L=(.184, .105, .080), R=(.222, -.055, .010), yaw=18, lean=17, dz=-.215, dx=.035, hy=-7, hp=3, turn=105, fist=1,
                eR=(.5, .25, -1), eL=(.5, -.25, -1), elbows=1, RF=(-.29, .045, 0), LF=(.275, -.05, 0)),
    first=dict(L=(.045, 0, -.03), R=(.045, .01, -.03)),      # the fists go out first and come home in front of the chin, not through it
    hit=dict(L=(.006, 0, -.012), R=(-.004, 0, -.008), lean=-11, dz=-.04, dx=-.045, hp=4),
    heavy=dict(L=(.010, 0, -.056), R=(-.002, 0, -.050), lean=-24, dz=-.045, dx=-.13, hp=11, RF=(-.01, .01, 0), LF=(-.02, 0, 0)),
    push=dict(L=(.040, 0, .01), R=(.040, 0, .01), lean=6, dx=-.018, hp=-5),
    parry=dict(L=(.010, -.080, .085), R=(.015, .085, .095), lean=16, yaw=4, dz=-.01, dx=.065, hp=-14, turn=-85, RF=(.075, 0, 0), LF=(.09, 0, 0)),
    walk=fist_walk, side=dict(RF=(.05, 0, 0)))
# ---- end brawler

# ---- gunner: side-on behind his pistol, held across him like a bar, the weight on the rear leg
# `clasp`: the palm of the off hand lies behind the barrel, `along` from the grip (the barrel ends at .23); fingers, palm = where they point in the stance
STYLES['gun'] = dict(
    stance=dict(R=(.13, -.105, -.10), L=(.10, .02, .0), axis=(.30, -.48, .82), ride=1, along=.15, eR=(-.3, .6, -.75), eL=(.1, -.5, -.85), elbows=1,
                yaw=48, lean=-3, roll=-6, dz=-.17, dx=-.010, hy=-19, hp=-3, RF=(-.21, .045, 0), LF=(.25, -.02, .006)),
    clasp=dict(axis=(.30, -.48, .82), fingers=(.25, .35, .9), palm=(.95, .1, -.1), thick=.034),
    first=dict(LF=(0, 0, -.016)),
    hit=dict(R=(-.022, .015, -.03), axis=(-.06, -.10, 0), lean=-5, dz=-.022, dx=-.025, hp=-3, roll=-3),
    heavy=dict(R=(-.028, .018, -.03), axis=(-.05, -.12, 0), lean=-9, dz=-.04, dx=-.09, hp=-5, roll=-12, RF=(-.02, .01, 0), LF=(-.045, 0, .002), boots=(0, -11)),
    parry=dict(R=(.06, .03, .07), axis=(.02, -.22, -.12), lean=25, roll=14, yaw=-26, hy=8, dz=-.024, dx=.135, hp=-15, RF=(.012, 0, .052), LF=(.07, 0, 0), boots=(22, 0)))
# ---- end gunner

# ---- cook: one leg is his shield. He sinks on the standing leg, the other knee high and its shin held across in front of him; hands in the pockets
HOP = .036            # half a hop, on the deck for .5 of the cycle: arena-tripo.js tripoStride()


def hop(t, pose):
    """He cannot shuffle: planted for half the cycle while the body passes over the foot, then a small spring. The shin stays up all the time."""
    u = min(1, max(0, (t - .5) / .5))
    x = HOP * (1 - 4 * t) if t < .5 else HOP * (-1 + 2 * smooth(u))
    up = sin(pi * u) if t > .5 else -.45 * sin(2 * pi * t)
    pose['RF'] = pose['RF'] + Vector((x, 0, .085 * sin(pi * u)))
    pose['LF'] = pose['LF'] + Vector((0, 0, .045 * up))
    pose['dz'] += .05 * up
    pose['boots'] = pose['boots'] + Vector((22 * sin(pi * u), 0))


def hop_side(t, pose):
    """The same hop to the weapon side."""
    u = min(1, max(0, (t - .5) / .5))
    y = HOP * (1 - 4 * t) if t < .5 else HOP * (-1 + 2 * smooth(u))
    up = sin(pi * u) if t > .5 else -.45 * sin(2 * pi * t)
    pose['RF'] = pose['RF'] + Vector((0, y, .085 * sin(pi * u)))
    pose['LF'] = pose['LF'] + Vector((0, 0, .045 * up))
    pose['dz'] += .05 * up
    pose['boots'] = pose['boots'] + Vector((22 * sin(pi * u), 0))


# The arms of this scan hang on the head, which the game tips up towards the enemy: the hands sit a little further back here than they show.
# soles 9: capped at 1 by the exporter, so the shoe is flat from the first frame on, before the shin leans over it
STYLES['kick'] = dict(
    stance=dict(R=(-.024, -.02, -.172), L=(-.004, -.003, -.147), eR=(-.5, .85, -.2), eL=(-.5, -.8, -.2), elbows=1,
                RF=(.05, -.045, 0), LF=(.23, .115, .26), soles=(9, .8), boots=(0, -5),
                dz=-.115, dx=.0, dy=.03, lean=15, yaw=20, hy=-13, hp=-6),
    hit=dict(LF=(-.05, -.025, -.03), L=(.005, 0, .018), dz=-.03, dx=-.02, lean=5, hp=-2),
    heavy=dict(LF=(-.075, -.045, -.06), L=(.025, -.005, .045), dz=-.05, dx=-.09, lean=14, hp=-10),
    parry=dict(LF=(.29, -.03, .136), R=(-.01, 0, 0), dz=.05, dx=.06, lean=-9, yaw=-8, hp=6, hy=5, soles=(0, -.8)),
    walk=hop, across=hop_side)
# ---- end cook

# ---- stormcaller: braced behind the upright staff like behind a door in a gale, the main hand low, the off hand high on the shaft
TILT = pi / 6
BALL = (.11, .068)        # the tip of her stiff boot from the ankle: ahead, below


def upright(x, y, z):
    """The axis for a staff that really points this way: her fist holds it leaning back by TILT from the axis it is given (as in tripo_ult_storm)."""
    c, s = cos(TILT), sin(TILT)
    return x * c + z * s, y, z * c - x * s


def heel(deg):
    """How the ankle moves when the heel comes up by so many degrees and the tip of the boot stays where it is."""
    c, s = cos(deg * pi / 180), sin(deg * pi / 180)
    return BALL[0] * (1 - c) + BALL[1] * s, BALL[0] * s - BALL[1] * (1 - c)


def storm_shuffle(t, pose):
    """The common shuffle, but the rear heel comes up before that foot follows: her short legs do not reach far enough flat on the deck."""
    boots = [0, 0]
    for i, ph in ((1, 0), (0, .5)):
        u = (t + ph) % 1
        x = REACH * (1 - 2 * u / .6) if u < .6 else REACH * (-1 + 2 * smooth((u - .6) / .4))
        z = 0 if u < .6 else sin(pi * (u - .6) / .4) * .035
        if i == 0:
            boots[0] = 24 * (smooth(max(0, (u - .2) / .4)) if u < .6 else 1 - smooth((u - .6) / .4))
        ahead, up = heel(boots[i])
        pose['LF' if i else 'RF'] = pose['LF' if i else 'RF'] + Vector((x + ahead, 0, z + up))
    pose['boots'] = boots
    pose['dz'] += .006 * sin(4 * pi * t)


def round_shaft(axis, az, rise):
    """A hand lying round a shaft: the fingers point az degrees from straight ahead (to the weapon side) and `rise` degrees up along it, the palm on it."""
    up = Vector(axis).normalized()
    f = Vector((cos(az * pi / 180), sin(az * pi / 180), 0))
    f = (f - up * f.dot(up)).normalized()
    return dict(axis=tuple(up), fingers=tuple(f * cos(rise * pi / 180) + up * sin(rise * pi / 180)), palm=tuple(up.cross(f)))


# `clasp`: the off hand lies against the real shaft, beside it by the thickness of the palm. `grip`: both hands closed; turn = the main fist turned round the shaft
STAND = (.09, -.46, 1)      # the staff in the stance: upright, the head of it out to the audience side
STYLES['staff'] = dict(
    stance=dict(R=(.208, -.105, -.076), axis=upright(*STAND), ride=3, along=.17, eR=(-.5, .8, -.6), eL=(-.2, -.7, -.9), elbows=1, fist=1, bend=3,
                yaw=10, lean=19, dz=-.13, dx=.05, hy=-10, hp=-8, RF=(-.215, -.02, -.004), LF=(.235, .02, -.004), soles=(4, 4)),
    hit=dict(R=(-.035, -.015, -.012), axis=(-.10, -.04, 0), lean=-7, dz=-.028, dx=-.025, hp=6, hy=-6, roll=-2),
    heavy=dict(R=(-.030, -.040, -.022), axis=(-.17, -.10, 0), lean=-26, dz=-.03, dx=-.13, hp=13, hy=-12, roll=3, boots=(0, -12)),
    parry=dict(R=(.020, .010, .035), axis=(.10, 0, 0), yaw=-12, lean=9, dz=-.01, dx=.10, hp=-8, hy=-2, RF=(heel(28)[0] + .01, 0, heel(28)[1]), LF=(.05, 0, 0), boots=(28, 0)),
    clasp=dict(round_shaft(STAND, 27, 18), thick=.026, deep=.6),
    grip=dict(turn=42, R=dict(fingers=(88, 82, 52), side=15, thumb=((.76, .57, .3), (.8, .15, -.6), (.1, -.1, -1))),
              L=dict(fingers=(50, 58, 54), side=0, thumb=((0, 0, 1),) * 3)),
    walk=storm_shuffle, side=dict(RF=(.03, 0, 0)))
# ---- end stormcaller


def side_step(t, pose):
    """The boots pass each other a lunge apart, so they never touch; the hips swing over the boot that carries him."""
    for foot, ph in (('LF', 0), ('RF', .5)):
        u = (t + ph) % 1
        y = SIDE * (1 - 2 * u / .6) if u < .6 else SIDE * (-1 + 2 * smooth((u - .6) / .4))
        pose[foot] = pose[foot] + Vector((0, y, 0 if u < .6 else sin(pi * (u - .6) / .4) * .035))
    pose['dy'] -= .012 * sin(2 * pi * (t - .05))
    pose['dz'] += .006 * sin(4 * pi * t)


def add(pose, offset, w):
    out = dict(pose)
    for k, v in offset.items():
        a = pose[k]
        out[k] = tuple(x + y * w for x, y in zip(a, v)) if isinstance(a, tuple) else a + v * w
    return out


def animate(name, t, style, body, feet, right, left, axis):
    if name not in CLIPS or style not in STYLES:
        return right, left, axis
    f = t * CLIPS[name]
    ready = dict(REST, R=tuple(right), L=tuple(left), axis=tuple(axis))
    own = STYLES[style]
    full = dict(ready, **own['stance'])
    if name == 'guard':
        # in: the front foot steps while the hips drop, a touch too deep, then he settles into it
        half = {k: tuple(a + (b - a) * .6 for a, b in zip(ready[k], full[k])) if isinstance(full[k], tuple) else ready[k] + (full[k] - ready[k]) * .6 for k in full}
        half['LF'] = tuple(a + b for a, b in zip(half['LF'], (.03, 0, .045)))
        for k, v in own.get('first', {}).items():      # a tuple is an offset at the first step, a number the value itself
            half[k] = tuple(x + y for x, y in zip(half[k], v)) if isinstance(v, tuple) else v
        deep = add(full, dict(dz=-.018, lean=3, dx=.012), 1)
        strain = dict(dx=.010, lean=1.6, dz=-.006)
        keys = [(0, ready), (STEP, half), (BRACED, deep), (LOOP, full), (24, add(full, strain, 1)), (36, full)]
    elif name == 'guard_hit':
        keys = [(0, add(full, own['hit'], .75)), (2, add(full, own['hit'], 1)), (3.5, add(full, own['hit'], .8)), (8, full)]
    elif name == 'guard_heavy':
        h = own['heavy']
        keys = [(0, add(full, h, .75)), (2, add(full, h, 1)), (5, add(full, h, .92)), (10, add(add(full, h, -.18), own.get('push', {}), 1)), (16, full)]
    elif name == 'guard_parry':
        h = own['parry']
        keys = [(0, add(full, h, .5)), (2, add(full, h, 1)), (5, add(full, h, .85)), (12, full)]
    else:
        base = add(full, own.get('side', {}), 1) if name == 'guard_side' else full
        keys = [(0, base), (16, base)]
    flat = ready.keys()
    pose = {k: tripo_throws.curve([(q, d[k]) for q, d in keys], f) for k in flat}
    if name == 'guard_hit' or name == 'guard_heavy' or name == 'guard_parry':     # sudden: at rest on the peak, not swinging through it
        pose = {k: held([(q, d[k]) for q, d in keys], f) for k in flat}
    if name == 'guard_walk' and 'walk' in own:
        own['walk'](t, pose)
    elif name == 'guard_walk':
        for i, ph in ((1, 0), (0, .5)):
            u = (t + ph) % 1
            x = REACH * (1 - 2 * u / .6) if u < .6 else REACH * (-1 + 2 * smooth((u - .6) / .4))
            z = 0 if u < .6 else sin(pi * (u - .6) / .4) * .035
            pose['LF' if i else 'RF'] = pose['LF' if i else 'RF'] + Vector((x, 0, z))
        pose['dz'] += .006 * sin(4 * pi * t)
    elif name == 'guard_side':
        own.get('across', side_step)(t, pose)
    right, left, axis = tripo_throws.put(pose, body, feet)
    if pose['brace'] > .001:
        body['shield'] = (Vector(pose['shield']).normalized(), min(1, pose['brace']))
    body['ride'] = (pose['along'], min(1, max(0, pose['ride'])))
    body['elbows'] = (Vector(pose['eR']), Vector(pose['eL']), min(1, max(0, pose['elbows'])))
    body['boot'] = tuple(pose['boots'])
    body['turn'], body['fist'], body['bend'] = pose['turn'], min(1, max(0, pose['fist'])), min(1, max(0, pose['bend']))
    if style == 'kick':
        body['shoe'] = (tuple(pose['boots']), tuple(pose['soles']))
    elif max(pose['soles']) > 0:
        body['sole'] = tuple(pose['soles'])
    return right, left, axis


def smooth(x):
    return x * x * (3 - 2 * x)


def held(keys, t):
    vals = [Vector(v) if isinstance(v, (tuple, list, Vector)) else v for _, v in keys]
    i = 0
    while i < len(keys) - 2 and t > keys[i + 1][0]:
        i += 1
    u = smooth(min(1, max(0, (t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]))))
    return vals[i] + (vals[i + 1] - vals[i]) * u
