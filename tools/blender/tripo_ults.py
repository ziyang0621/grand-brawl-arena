"""The level-3 ultimates: one module per fighting style, each with

CLIPS                 clip name -> frames; 'ult' may be longer than the old 72. Usual names: ult_ready (the wind-up, .55 s, scrubbed by the game),
                      ult_go (the rush; loops if the film file says `loop`), ult_miss (the recovery, .7 s), ult (the film, scrubbed by k = 0..1).
animate(name, t, body, feet, right, left, axis) -> right, left, axis    called for the clips above; same frame and units as tripo_throws.
stretch(name, t)      optional, fists only: length of the right arm (1 = normal), None = leave it.
"""
import tripo_ult_sword, tripo_ult_shield, tripo_ult_fist, tripo_ult_kick, tripo_ult_gun, tripo_ult_storm

MODULES = {'sword': tripo_ult_sword, 'swordshield': tripo_ult_shield, 'fist': tripo_ult_fist, 'kick': tripo_ult_kick,
           'gun': tripo_ult_gun, 'staff': tripo_ult_storm}


def clips(style):
    return dict(MODULES[style].CLIPS) if style in MODULES else {}


def animate(name, t, style, body, feet, right, left, axis):
    if name not in clips(style):
        return right, left, axis
    return MODULES[style].animate(name, t, body, feet, right, left, axis)


def stretch(name, t, style):
    f = getattr(MODULES.get(style), 'stretch', None)
    return f(name, t) if f and name in clips(style) else None
