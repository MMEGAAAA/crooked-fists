// Gets the newest game files first, so old ones kept by the browser never mix with new ones after an update.
const FILES = ['arena', 'brain', 'camera', 'cutout', 'duel', 'eyes', 'foes', 'fx', 'game', 'ink', 'learned', 'menu', 'moves', 'net', 'player', 'rules', 'simpose', 'sound', 'stick', 'tracker'];
await Promise.all(FILES.map(f => fetch(new URL(`${f}.js`, import.meta.url), { cache: 'reload' }).catch(() => 0)));
await import('./game.js');
