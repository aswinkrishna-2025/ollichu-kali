# Parambile Cricket — free multiplayer

Published from main /docs on GitHub Pages at https://play.framedropinteractive.in/parambile-cricket/

## Hosting

The game uses the existing static site. No paid game server, DNS change, database, API key or tunnel is required. Node is for building and local testing only. PeerJS 1.5.4 is bundled like the library used by Ollichu Kali. Opening a room or joining one uses PeerJS Cloud for signaling, then WebRTC data channels carry the match. No camera or microphone permission is needed. A player who opens the link still needs to choose a name and join. Share the code privately.

The creator's tab owns match rules, scores, bot actions and the clock. Keep it open and active. Host refresh or exit ends the room. A guest can refresh the same tab to reclaim a seat while the room exists. Lobby seats expire after 30 seconds offline. Bots can play for disconnected guests during a match. There is no central score archive or protection against a dishonest host. Restrictive networks or signaling outages may prevent connections. Solo practice stays local once assets have loaded.

## Reproduce locally

From games/parambile-cricket, with Node 22 and pnpm installed

    pnpm install --frozen-lockfile --ignore-scripts
    node --test test.mjs
    node build.mjs
    node preview.mjs

Open http://127.0.0.1:4427/ or http://127.0.0.1:4427/parambile-cricket/ . In a second browser profile join the room by link. Only localhost is exposed. The preview serves the static files directly. No second process is needed.

Optional integration test with Chrome and Playwright installed — run node peer-test.cjs while the preview is running. PLAYWRIGHT_PATH can point to the installed Playwright directory. The test runs real signaling, guest reload and synchronized actions with rendering stubbed to avoid timing jitter. Set FULL_GRAPHICS=1 for real rendering on a GPU. The test creates a temporary room and checks that practice works after disconnecting from the network.

## Release checks

Refresh the main baseline and review the diff. Only docs/index.html, docs/assets/parambile-cricket.jpg, docs/parambile-cricket/ and games/parambile-cricket/ should change. Confirm the 2–6 player invitation flow with physical phones on different networks. Verify the published URL, copied invitations, catalogue links and all three existing titles. To roll back, revert only the game release commit. There is no separate service to retire.
