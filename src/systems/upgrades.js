// 11 upgrades, choose 1 of 3 cards after bosses / every 3 waves / from upgrade stars.
export const UPGRADE_DEFS = [
  { id: 'rapid',     name: 'RAPID FIRE',     desc: '+25% fire rate',              icon: '⚡', apply: p => { p.fireRate *= 1.25; } },
  { id: 'spread',    name: 'SPREAD SHOT',    desc: '+1 projectile',               icon: '✦', apply: p => { p.projectiles = Math.min(5, p.projectiles + 1); } },
  { id: 'pierce',    name: 'PIERCING',       desc: 'Shots pierce +1 enemy',       icon: '➤', apply: p => { p.pierce += 1; } },
  { id: 'homing',    name: 'HOMING ROUNDS',  desc: 'Shots steer toward targets',  icon: '◎', apply: p => { p.homing += 2.2; } },
  { id: 'drones',    name: 'ORBITAL DRONES', desc: '+1 orbiting drone',           icon: '◉', apply: p => { p.orbitals = Math.min(3, p.orbitals + 1); } },
  { id: 'shield',    name: 'SHIELD BUBBLE',  desc: 'Blocks a hit, recharges 8s',  icon: '⬡', apply: p => { p.shieldCd = 0; p.shieldT = 1.2; } },
  { id: 'slowmo',    name: 'SLOW-MO FIELD',  desc: 'Enemies near you slow down',  icon: '◐', apply: p => { p.slowAura += 1; } },
  { id: 'magnet',    name: 'MAGNET CORE',    desc: '+80% pickup magnet radius',   icon: '🧲', apply: p => { p.magnet *= 1.8; } },
  { id: 'ricochet',  name: 'RICOCHET',       desc: 'Shots bounce to another enemy', icon: '↯', apply: p => { p.ricochet += 1; } },
  { id: 'explosive', name: 'EXPLOSIVE ROUNDS', desc: 'Shots explode on impact',   icon: '💥', apply: p => { p.explosive += 1; } },
  { id: 'bombup',    name: 'EXTRA BOMB',     desc: '+1 bomb right now',           icon: '💣', apply: p => { p.bombs = Math.min(p.maxBombs, p.bombs + 1); } },
];

export class Upgrades {
  constructor(E) { this.E = E; }
  roll3() {
    const pool = [...UPGRADE_DEFS];
    const out = [];
    while (out.length < 3 && pool.length) {
      const i = (Math.random() * pool.length) | 0;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }
  apply(u) { u.apply(this.E.player); this.E.audio.upgrade(); }
}
