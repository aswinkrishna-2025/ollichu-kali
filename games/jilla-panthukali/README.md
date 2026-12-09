# Jilla Panthukali · ജില്ലാ പന്തുകളി

Kerala's 14 districts in a 3D penalty shootout. Pick your district, draw your shot from the ball to the goal
(curve the line to bend it, swipe faster for power), take 5 penalties, and every goal counts for your district
on the live leaderboard. A FrameDrop Interactive game, rebuilt from the KICKD World Cup penalty game.

- Build: `npm install && npm run build` (writes `dist/index.html` and copies it to `docs/jilla-panthukali/`).
- Everything is in one HTML file: Three.js scene, synthesized sounds (crowd, whistle, chenda melam), embedded Baloo Chettan 2 font.
- Live leaderboard: no server. Each browser keeps a grow-only table of every player's goals and shots per district
  (merged by max, so nothing is double counted) and players meet on the public PeerJS broker at a hub id that rotates
  every 2 minutes. Scores are saved in each browser and come back when any returning player connects.
- Share: the end screen shares a score card (Web Share) or a WhatsApp link with `?c=<district>&s=<score>`,
  which opens the game with a challenge banner and that district in goal.
- Test hooks: `?offline` (no network), `?ps=127.0.0.1:9000` (local PeerServer), `?cap` (manual stepping via `window.__jf.step`).
