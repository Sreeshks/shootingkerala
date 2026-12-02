# 🌴 Shooting Kerala

A multiplayer, top-down, cartoon shooting game set in a Kerala village. Join a room with friends, take each other down, climb the live leaderboard, and put **your district** on top.

> Phase 1 is done: core multiplayer. The gun shop and outfits come in Phase 2.

## 🎮 Features (Phase 1)

- **Online multiplayer:** create a room and share the 4-letter code or link (for example `KL7X`). Up to 10 players per room.
- **Quick play:** jump into a public room. Practice bots fill the room until enough real players join.
- **Kerala village map, "Gramam":**
  - **Padam** (paddy field): slows you down
  - **Kulam** (pond): you can swim through but can't shoot, and the kadavu steps lead in
  - **Tharavadu** (old house) with rooms, doorways and a nadumuttam courtyard
  - **Chayakada** (tea shop), laterite compound walls, an auto stand and the mud road
  - **Coconut trees** and **mango trees**: trunks block bullets and the leaves hide players
  - **Manga** 🥭 drops under mango trees and heals 25 HP
- **Pistol** for everyone (12-round magazine, reload with R)
- **Kill:** +100 points and +10 coins
  - 3-kill streak gives +20 bonus coins, 5-kill streak gives +50
  - Taking down the 👑 leader gives +20 bonus coins
- **Respawn after 5 seconds** with a 2-second spawn shield
- **Live leaderboard** with place, name, district and kills. The top player gets a 👑 crown that also shows above their head on the map
- **District names** shown above players, on the leaderboard, in the kill feed and on the podium
- **District ranking:** total kills per district (hold Tab, or tap 🏆 on a phone)
- **5-minute matches** ending in a **results podium** and a "Thrissur wins this round!" style district winner. The next match starts automatically
- **Coins saved** in a wallet on your device, ready for the shop in Phase 2
- **Mobile controls:** left stick to move, right stick to aim and fire

## 🕹 Controls

| | PC | Phone |
|---|---|---|
| Move | WASD / arrow keys | Left stick |
| Aim and shoot | Mouse and click | Right stick (push to fire) |
| Reload | R | R button |
| Scoreboard | Hold Tab | 🏆 button |
| Mute | M | — |

## 🚀 Run it locally

You need **Node.js 18 or newer**.

```bash
npm install
npm start
# open http://localhost:3000
```

Open it in two browser windows (or on your phone on the same Wi-Fi at `http://<your-pc-ip>:3000`) to play against yourself.

Shorter test matches:

```bash
MATCH_SECONDS=60 npm start
```

## 🌐 Put it online for free (Render)

GitHub Pages can't run the multiplayer server, so use **Render**:

1. Go to [render.com](https://render.com) and sign in with GitHub.
2. Click **New → Blueprint**, then pick this repo. Render reads `render.yaml` automatically.
   *Or* click **New → Web Service**, pick the repo, set Build to `npm install` and Start to `npm start`, and choose the **Free** plan.
3. Wait for the deploy to finish. You'll get a link like `https://shooting-kerala.onrender.com`. Share it with friends!

ℹ️ On the free plan the server sleeps after about 15 minutes with nobody playing. The first visit after that takes about 30–50 seconds to wake it up.

## 🛠 How it works

```
server/server.js   Express + Socket.IO: rooms, room codes, game loop (30 ticks/s, 20 snapshots/s)
server/room.js     Game rules: movement, bullets, hits, kills, coins, respawn, leaderboard, bots
shared/map.js      Map layout, constants and collision code, shared by server and browser
public/            The game client (canvas rendering, HUD, controls)
```

- The **server decides** every hit and kill, so players can't cheat by editing the browser.
- The browser **predicts your own movement** so it feels instant, and **smooths other players** between server updates.
- All graphics are drawn in code. There are no image downloads, so it loads fast on mobile data.

## 🗺 Roadmap

- **Phase 2:** coins shop with Chappal, SMG, Shotgun, Rifle, Thenga Bomb, Sniper and Chakka Bomb. Outfits: lungi, police khaki, kasavu mundu, Kathakali face paint. A locker for your loadout
- **Phase 3:** Karikku, Kattan chaya and Pazhampori pickups, coconuts falling from shot trees, a moving KSRTC bus, more sounds
- **Phase 4:** Kayal, Munnar and Kochi maps, District vs District team mode, logins, an all-time district leaderboard

---

Made with ❤️ in Kerala.
