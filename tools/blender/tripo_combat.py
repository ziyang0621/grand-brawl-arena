"""Shared choreography in the pirate IK frame. X forward, Y right, Z up.
Frame 9 is the gameplay contact. Keep the stance foot fixed in ground moves.
"""
from math import sin, cos, pi
from mathutils import Vector

CLIPS = dict(attack_c=22, upper=22, slam=22, brake=10, stagger=12)


def animate(name, t, style, body, feet, right, left, axis):
    if name in ('walk', 'run'):
        # Hands lag the shoulder turn. The head stabilises on the target.
        phase = 2*pi*t
        fast = name == 'run'
        body['lean'] += (3 if fast else 1) + 1.7*sin(2*phase)
        body['roll'] += (2 if fast else 1)*sin(phase)
        body['head_pitch'] -= 4 if fast else 2
        if style != 'kick':
            left.x += .018*sin(phase)
            left.z += .03 if fast else .012
            right.x -= .014*sin(phase)
            right.z += .028 if fast else .01
        if style == 'fist':
            right.z += .065
            left.z += .065
        if style in ('sword', 'swordshield'):
            axis.y += .14*cos(phase)
            axis.z -= .17 if fast else .07
        return right, left, axis.normalized()
    if name == 'hurt':
        recoil = sin(pi*min(t*1.45, 1))
        body['roll'] += 6*recoil
        body['head_yaw'] -= 17*recoil
        right.x += .055*recoil
        left.z += .06*recoil
        return right, left, axis
    if name not in CLIPS:
        return right, left, axis

    def arc(a, b, c):
        # Ease out of anticipation, accelerate through the impact key.
        keys = (0, .23, 9/22, .66, 1)
        vals = (0, a, b, c, 0)
        for i in range(4):
            if t <= keys[i+1]:
                u = (t-keys[i])/(keys[i+1]-keys[i])
                return vals[i]+(vals[i+1]-vals[i])*u*u*(3-2*u)
        return 0

    def reach(rest, a, b, c):
        return Vector([v + arc(a[i]-v,b[i]-v,c[i]-v) for i,v in enumerate(rest)])

    if name in ('brake','stagger'):
        heavy = name == 'stagger'
        w = sin(pi*t**.62)
        body.update(lean=(-27 if heavy else -12)*w, yaw=(24 if heavy else -12)*w,
                    dx=(-.092 if heavy else -.045)*w, dz=.02-.066*w,
                    roll=-9*w, head_pitch=(-13 if heavy else 7)*w)
        feet[0].x -= .135*w
        feet[0].z += .04*max(0,sin(2*pi*t))
        feet[1].x += .09*w
        right.y += .084*w
        left.y -= .09*w
        left.z += (.19 if heavy else .07)*w
        return right, left, axis

    up = name == 'upper'
    down = name == 'slam'
    leg = style == 'kick'
    body.update(yaw=arc(26,-16,-35), head_yaw=arc(-9,6,14),
                roll=arc(8,-6,-10), dx=arc(-.042,.081,.066),
                lean=arc(19,-10,-16) if up else arc(-16,26,34) if down else arc(-11,18,12),
                dz=.02+(arc(-.105,-.025,-.004) if up else arc(-.04,-.061,-.035)),
                head_pitch=arc(4,-9,-11) if up else arc(-4,8,9))
    if down:
        feet[0].x += arc(-.15,-.1,-.04)
        feet[0].z += arc(.19,.12,.04)
        feet[1].x += arc(.135,.16,.08)
        feet[1].z += arc(.095,.035,.025)
    else:
        feet[1].x += arc(.025,.143,.145)
        feet[1].z += max(0, .065*sin(pi*min(1,t*22/9)))
        feet[0].x -= arc(.036,.04,.025)
    if leg:
        body.update(lean=arc(9,-21,-14), roll=arc(-4,-16,-12), yaw=arc(32,-24,-38))
        feet[0].x = -.19+arc(.11,.425,.31)
        feet[0].y = .105+arc(.105,-.02,-.17)
        feet[0].z = -.4191+(arc(.18,.43,.55) if up else arc(.50,.13,.055) if down else arc(.19,.31,.23))
        left.x -= arc(.03,.08,.08)
        return right, left, axis

    if up:
        r = ((.09,.085,-.195),(.218,.025,.11),(.085,.065,.218))
        edge = ((.65,.15,-.74),(.84,.14,.53),(.08,.06,1))
    elif down:
        r = ((.05,.05,.22),(.21,.06,-.105),(.105,-.06,-.177))
        edge = ((-.28,.18,.93),(.69,.12,-.71),(.1,-.35,-.84))
    else:
        r = ((-.06,.147,.116),(.248,.02,.017),(.084,-.14,-.113))
        edge = ((-.44,.76,.55),(.98,-.19,-.02),(.14,-.95,-.3))
    if style == 'swordshield' and not (up or down):
        # Third hit drives the buckler forward from the opposite shoulder.
        body['yaw'] *= -1
        body['head_yaw'] *= -1
        left = reach(left,(.04,-.07,-.11),(.255,-.02,-.01),(.22,.024,-.02))
        right.y += arc(.05,.11,.08)
    else:
        right = reach(right,*r)
        left = reach(left,(.14,-.07,-.025),(-.06,-.105,-.09),(-.04,-.08,-.12))
        if style == 'fist':
            left = reach(left,(.11,-.05,.025),(.12,-.055,-.016),(.1,-.055,-.025))
            if down:
                left = Vector((right.x,-.075,right.z))
        axis = reach(axis,*edge).normalized()
    return right, left, axis
