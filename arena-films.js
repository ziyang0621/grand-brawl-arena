// The level-3 ultimates, one file each: rhythm, paths, camera, effects. arena-cine.js plans them, arena-film.js poses and
// draws them, arena-core.js (RUSH) decides who is hit. No DOM and no THREE in the film files, so Node can check every path and every shot.
import sword from './arena-ult-sword.js';
import shield from './arena-ult-shield.js';
import fist from './arena-ult-fist.js';
import kick from './arena-ult-kick.js';
import gun from './arena-ult-gun.js';
import storm from './arena-ult-storm.js';
export const FILMS={whirlwind:sword,shieldQuake:shield,fistStorm:fist,flameKick:kick,barrage:gun,thunder:storm};
