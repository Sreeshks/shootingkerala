/* Shooting Kerala — 3D third-person client (Three.js)
   World mapping: server (x, y) on the ground  ->  three.js (x, height, z=y) */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildVehicle, TOWN_SIZE, seatRiders } from "./vehicles3d.js";
import { buildPerson, buildGun, projectileMesh, buildProp, animatePerson, compactModel, prayPose, seatPerson } from "./person3d.js";
import { buildStreetBuilding, setTownNight } from "./town3d.js";
import { createStreetLife } from "./street3d.js";
import { createHud } from "./hudedit.js";
import { VOICES } from "./voicelines.js";
import { pooramGame } from "./pooram.js";
import { storyMode } from "./story.js";
import { phoneApp } from "./phone.js";
import { homeApp } from "./home.js";
import { createPad } from "./gamepad.js";
import { buildPoliceStation } from "./police3d.js";
import { buildStation, tickStations } from "./station3d.js";
import { buildMetro, tickMetro } from "./metro3d.js";
import { buildRailTrain } from "./train3d.js";
import { createTrains } from "./rail3d.js";
import { createTerrain, landTint } from "./terrain3d.js";
import { buildRivers, tickRivers, forest, buildFlyovers, medians, buildGates, tickGates } from "./river3d.js";
import { buildGunShop, serveGun, takeGun, tickGunShop } from "./gunshop3d.js";
import { makeBolt, setRainSound, thunder } from "./storm3d.js";
import { createBirds } from "./birds3d.js";
import { surface, skyLight } from "./surface3d.js";
import { draw } from "./post3d.js";
import { preloadPeople } from "./human3d.js";
import { buildThrissur, buildTempleWall } from "./thrissur3d.js";
import { buildSites, buildFortWall, buildWelcome, tickWelcome, buildGround, buildChair } from "./sites3d.js";
import { buildAnimal, animateAnimal, buildElephant } from "./animals3d.js";
import { buildAirport, tickAirports } from "./airport3d.js";
import { hedge, cliff, stream, mist } from "./places3d.js";
import { bird as birdModel } from "./birds3d.js";
import { setupRenderer, addGroundDetail, waterMaterial, tickWater, setWind, forgetWater, createSky, createGrass, buildRoadRibbons, leafMat } from "./realism3d.js";
import { loadout, openShop } from "./shop.js";
import { initAccount } from "./account.js";
import { createLobbyChar } from "./lobbychar.js";
import { createSnakes } from "./snakes3d.js";
import { createLudo } from "./ludo3d.js";
import { createZombies } from "./zombies3d.js";
import { createOnam } from "./onam3d.js";
import { createCarrom } from "./carrom3d.js";
import { createMono } from "./mono3d.js";
import { createGotti } from "./gotti3d.js";
import { createVallam } from "./vallam3d.js";
import { createKutti } from "./kutti3d.js";

const SK = window.SK;
const { C, WEAPONS, DISTRICTS, VEHICLES } = SK;

// ---------------- helpers ----------------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAng = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };
const store = {
  get(k, d) { try { const v = localStorage.getItem("sk-" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("sk-" + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
const placeLabel = (i, crowned) => (i === 0 ? (crowned ? "👑" : "1st") : i === 1 ? "🥈" : i === 2 ? "🥉" : ordinal(i + 1));
const rankSort = (a, b) => b.k - a.k || a.de - b.de || b.pt - a.pt;
const fmtTime = (ms) => { const t = Math.max(0, ms) / 1000; return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`; };
function sortFor(players) {
  if (curMode === "race") return [...players].sort((a, b) => a.pl - b.pl);
  if (curMode === "hide") return [...players].sort((a, b) => b.pt - a.pt || b.k - a.k);
  if (curMode === "adventure" || curMode === "police") return [...players].sort((a, b) => b.pt - a.pt || b.co - a.co);
  return [...players].sort(rankSort);
}
let seed = 7;
const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const isTouch = "ontouchstart" in window || matchMedia("(pointer: coarse)").matches;
if (isTouch) document.body.classList.add("touch");

// sizes (world units = server px)
const GUN_Y = 58;
const HEIGHTS = { house: 120, laterite: 62, shop: 105, bench: 22, auto: 48 };

// ---------------- home screen ----------------
const nameIn = $("#nameIn"), districtIn = $("#districtIn"), codeIn = $("#codeIn");
districtIn.innerHTML = DISTRICTS.map((d) => `<option>${d}</option>`).join("");
nameIn.value = store.get("name", "");
districtIn.value = store.get("district", "Ernakulam");
const urlRoom = new URLSearchParams(location.search).get("room");
if (urlRoom) codeIn.value = urlRoom.toUpperCase().slice(0, 6);
const urlTeam = (new URLSearchParams(location.search).get("team") || "").toLowerCase();
if (urlTeam) setTimeout(() => ($("#teamIn").value = urlTeam.startsWith("t") ? "T" : urlTeam.startsWith("m") ? "M" : ""), 0);
let wallet = store.get("wallet", 0);
$("#walletAmt").textContent = wallet;
const setErr = (m) => ($("#homeErr").textContent = m || "");

// game mode + vehicle pickers
let gameMode = store.get("mode", "adventure");
if (!["mission", "shoot", "race", "hide", "adventure", "snakes", "ludo", "zombie", "onam", "carrom", "mono", "gotti", "vallam", "kutti", "police"].includes(gameMode)) gameMode = "shoot";
let vehicle = store.get("veh", "auto");
if (!VEHICLES[vehicle]) vehicle = "auto";
const MODE_HELP = {
  mission: "Quick Play as a team (up to 8)! Travel down Kerala from Kasaragod to Thiruvananthapuram through 20 team missions: gather, hold the stones together, share a secret code, carry the uruli, keep every lamp lit, herd cows, drum in sync, pass the torch and ride together to the next town. Bots help when your team is small.",
  shoot: "Everyone for themselves. +100 points and +10 coins per kill. Respawn in 5 seconds.",
  adventure: "Explore a huge 5 km Kerala, from Bekal Fort to Kovalam! Drive autos, jeeps, boats, planes & helicopters, take jobs, fight, or enter any mini-game counter. Endless open world — play as long as you like.",
  race: "3 laps on the Kerala Circuit. 1st place gets 50 coins, 2nd 30, 3rd 20, and every finisher gets 10.",
  police: "Cops and robbers in Kavala town! Thieves loot the shops and carry the bag back to the old kalappura; the bank and the jewellery set off an alarm. Police catch a thief just by touching them and lock them in the jail. A free thief at the jail gate lets everyone out. Each team has two 4-seat jeeps: one drives, three ride along. Teams swap every round.",
  kutti: "Gilli-danda on the village ground! Pop the kutti out of the pit with the kol when the power meter is high, then hit it while it's in the air. 3 strikes an innings; the distance counts in kol lengths. Everyone else fields: run under the kutti to catch it, and the batter is out.",
  vallam: "Snake-boat race on the Punnamada backwaters! Four chundan vallams, each with a crew. Tap THUZHA on every chenda beat: the better your crew keeps the rhythm together, the faster your boat. The drum speeds up as the race goes on. First to the Nehru Trophy pavilion wins.",
  gotti: "Gotti kali in the courtyard sand: 13 glass marbles in a chalk ring. Slide along your line, pull back your shooter and flick. Every gotti you knock out of the ring is yours, and you shoot again from where yours stopped (up to 3 in a row). Three rounds, most gotti wins. Solo or teams.",
  mono: "Kerala Kachavadam: roll two dice and go round Kerala. Buy places from Kasaragod to MG Road, collect rent, build houses and hotels. Lottery and Panchayat cards, the police station and ₹200 every time you pass Start. Last one standing, or the richest after 18 minutes, wins.",
  carrom: "Carrom on a real board. Slide the striker along your line, pull back and flick. Pocket all your coins (White or Black) and take the queen 👑 on the way: cover it with your next coin. 1 vs 1, or 2 vs 2 with your partner sitting opposite.",
  onam: "Onam party! Four quick games in a pookalam courtyard: Vadamvali (tug of war), Kasera kali (musical chairs), Uriyadi (blindfolded pot breaking) and Sundarikku pottu thodal. Points from every game decide the Onam champion. 2 to 8 players.",
  zombie: "Night has fallen on the village and the zombies are coming. Team up with friends (and helper bots) and survive wave after wave. Runners are fast, the big Thadiyan takes a lot of bullets. Coins for every zombie, bonus for every wave survived.",
  ludo: "Ludo on a wooden 3D board. Roll a 6 to bring a pawn out, cut other pawns to send them back to their yard, and get all four home first. Play solo with up to 4, or in teams (partners sit opposite). Winner gets 60 coins.",
  snakes: "Paambum Koniyum on a big 3D board in a Kerala courtyard. Roll the dice, climb the wooden ladders, and try not to get swallowed by the snakes. A 6 rolls again, land exactly on 100 to win. Play solo, or in teams: once you're home you keep rolling for your teammate. Winner gets 50 coins.",
  hide: "Prop hunt! Hiders turn into a kudam, vaikol, chakka, cycle… and blend in with the real ones. Seekers must grab the right one: grab a real object and you're dizzy for 2 s. Hiders whistle every 25 s. Survive for 30 coins.",
};
// the games on the home screen
const GAMES = [
  { id: "mission", em: "🎯", name: "Team Missions", ml: "ടീം ദൗത്യം", pl: "1–8 · one team", acc: "#ffe3a3", cat: "Action" },
  { id: "adventure", em: "🌴", name: "Keralam Open World", ml: "കേരളം · ഓപ്പൺ വേൾഡ്", pl: "1–50 · open world", acc: "#cfe3b0", cat: "Action" },
  { id: "shoot", em: "🔫", name: "Shooting", ml: "വെടി", pl: "2–10 · teams", acc: "#f6c3a6", cat: "Action" },
  { id: "zombie", em: "🧟", name: "Zombie Kerala", ml: "സോംബി കേരളം", pl: "1–10 · co-op", acc: "#cfe3b0", cat: "Action" },
  { id: "race", em: "🏁", name: "Race", ml: "ഓട്ടം", pl: "1–10", acc: "#bfe0e6", cat: "Action" },
  { id: "police", em: "👮", name: "Kallanum Policum", ml: "കള്ളനും പോലീസും", pl: "4–10 · two teams", acc: "#c9d6f2", cat: "Action" },
  { id: "hide", em: "🙈", name: "Hide & Seek", ml: "ഒളിച്ചുകളി", pl: "2–10", acc: "#f3d98a", cat: "Action" },
  { id: "vallam", em: "🚣", name: "Vallamkali", ml: "വള്ളംകളി", pl: "2–8 · crews", acc: "#bfe0e6", cat: "Action" },
  { id: "kutti", em: "🏏", name: "Kuttiyum Kolum", ml: "കുട്ടിയും കോലും", pl: "2–8 · solo or teams", acc: "#d9e8b0", cat: "Action" },
  { id: "snakes", em: "🐍", name: "Paambum Koniyum", ml: "പാമ്പും കോണിയും", pl: "2–6 · teams", acc: "#cfe3b0", cat: "Board" },
  { id: "ludo", em: "🎲", name: "Ludo", ml: "ലുഡോ", pl: "2–4 · teams", acc: "#f6c3a6", cat: "Board" },
  { id: "carrom", em: "🎯", name: "Carrom", ml: "കാരംസ്", pl: "2 or 2 vs 2", acc: "#f3d98a", cat: "Board" },
  { id: "gotti", em: "🔮", name: "Gotti Kali", ml: "ഗോട്ടികളി", pl: "2–6 · teams", acc: "#cfe3b0", cat: "Board" },
  { id: "mono", em: "🏷️", name: "Kachavadam", ml: "കച്ചവടം", pl: "2–6", acc: "#bfe0e6", cat: "Board" },
  { id: "onam", em: "🎉", name: "Onam Games", ml: "ഓണക്കളികൾ", pl: "2–8 · party", acc: "#f6c3a6", cat: "Board" },
];
const FEATURED = ["adventure", "mission", "shoot"];
function renderGameCards() {
  const card = (g) => `<button class="mode-tab g-card" data-mode="${g.id}" role="tab" style="--acc:${g.acc}"><span class="g-em">${g.em}</span><b>${g.name}</b><small lang="ml">${g.ml}</small><span class="g-pl">👥 ${g.pl}</span></button>`;
  $("#gridFeat").innerHTML = FEATURED.map((id) => card(GAMES.find((g) => g.id === id))).join("");
  $("#gridAction").innerHTML = GAMES.filter((g) => g.cat === "Action" && !FEATURED.includes(g.id)).map(card).join("");
  $("#gridBoard").innerHTML = GAMES.filter((g) => g.cat === "Board").map(card).join("");
}
$("#moreBtn").onclick = () => { const box = $("#moreBox"), open = box.classList.toggle("hidden") === false; $("#moreBtn").setAttribute("aria-expanded", open); };
renderGameCards();
let misChapter = Math.min(store.get("mchap", 1), store.get("mchapSel", 1));
// Rebuild the lobby's 3D background only when the map really changes, and only after the tap has
// painted, so picking a game card feels instant (building the Kerala world takes a moment).
let lobbyBuildT = 0;
function lobbyWorld() {
  if (inGame || !booted) return;
  const map = homeMap(), decoys = gameMode === "hide";
  if (map.id + (decoys ? ":d" : "") === builtKey) return;
  clearTimeout(lobbyBuildT);
  requestAnimationFrame(() => { lobbyBuildT = setTimeout(() => { if (!inGame) buildWorld(homeMap(), gameMode === "hide"); }, 120); });
}
function homeMap() { return gameMode === "race" ? SK.getMap("circuit") : gameMode === "adventure" || gameMode === "mission" ? SK.getMap("keralam") : SK.getMap(MapUI.selected()); }
const TEAM_NAME = { T: "🥥 Team Thenga", M: "🥭 Team Manga" }, TEAM_EM = { T: "🥥", M: "🥭" };
let myTeam = null, teamMode = false;
function renderModes() {
  document.body.classList.toggle("home-shoot", gameMode === "shoot" || gameMode === "snakes" || gameMode === "ludo" || gameMode === "carrom" || gameMode === "gotti");
  document.querySelectorAll(".mode-tab").forEach((b) => { b.classList.toggle("active", b.dataset.mode === gameMode); b.setAttribute("aria-selected", b.dataset.mode === gameMode); });
  $("#modeHelp").textContent = MODE_HELP[gameMode];
  const G = GAMES.find((g) => g.id === gameMode) || GAMES[0];
  $("#modeEm").textContent = G.em; $("#modeMl").textContent = G.ml; $("#modePl").textContent = "👥 " + G.pl;
  const active = document.querySelector(`.g-card[data-mode="${gameMode}"]`);
  if (active && active.scrollIntoView && document.readyState === "complete") active.scrollIntoView({ block: "nearest", behavior: "smooth" });
  const MODE_NAME = { mission: "🎯 Team Missions", shoot: "🔫 Shooting", race: "🏁 Race", hide: "🙈 Hide & Seek", adventure: "🗺️ Adventure", snakes: "🐍 Paambum Koniyum", ludo: "🎲 Ludo", zombie: "🧟 Zombie Kerala", onam: "🎉 Onam Games", carrom: "🎯 Carrom", mono: "🏷️ Kachavadam", gotti: "🔮 Gotti Kali", vallam: "🚣 Vallamkali", kutti: "🏏 Kuttiyum Kolum", police: "👮 Kallanum Policum" };
  $("#modeTitle").textContent = G.name;
  $("#playSub").textContent = `Quick match · ${MODE_NAME[gameMode].split(" ").slice(1).join(" ")}`;
  $("#mapField").classList.toggle("hidden", gameMode === "race" || gameMode === "adventure" || gameMode === "mission" || gameMode === "snakes" || gameMode === "ludo" || gameMode === "onam" || gameMode === "carrom" || gameMode === "mono" || gameMode === "gotti" || gameMode === "vallam" || gameMode === "kutti" || gameMode === "police");
  $("#advField").classList.toggle("hidden", gameMode !== "adventure");
  $("#misField").classList.toggle("hidden", gameMode !== "mission");
  if (gameMode === "mission") {
    const open = store.get("mchap", 1);
    $("#misChaps").innerHTML = ["Kasaragod", "Kannur", "Kozhikode", "Thrissur", "Alappuzha"].map((t, i) => `<button type="button" class="ms-chip ${i + 1 === misChapter ? "sel" : ""}" data-chap="${i + 1}" ${i + 1 > open ? "disabled" : ""}>${i + 1 > open ? "🔒" : i + 1} <small>${t}</small></button>`).join("");
  }
  $("#vehField").classList.toggle("hidden", gameMode !== "race");
  $("#createBtn").textContent = "👥 Create room";
  const max = { max: 640, accel: 640, turn: 3.1 };
  $("#vehCards").innerHTML = Object.values(VEHICLES).filter((v) => !v.advOnly && v.id !== "pjeep" && v.id !== "kjeep").map((v) => `<button class="veh-card ${v.id === vehicle ? "sel" : ""}" data-veh="${v.id}" aria-pressed="${v.id === vehicle}">
      <span class="em">${v.emoji}</span><b>${v.name}</b>
      <span class="bars" title="Speed / acceleration / handling"><i style="--v:${Math.round((v.max / max.max) * 100)}%"></i><i style="--v:${Math.round((v.accel / max.accel) * 100)}%"></i><i style="--v:${Math.round(v.grip * 100)}%"></i></span>
    </button>`).join("") + `<p class="veh-desc">${VEHICLES[vehicle].emoji} <b>${VEHICLES[vehicle].name}</b>: ${VEHICLES[vehicle].desc}. Bars: speed, acceleration, grip.</p>`;
}
document.addEventListener("click", (e) => {
  const m = e.target.closest(".mode-tab");
  if (m) { gameMode = m.dataset.mode; store.set("mode", gameMode); renderModes(); lobbyWorld(); return; }
  const ch = e.target.closest("[data-chap]");
  if (ch && !ch.disabled) { misChapter = +ch.dataset.chap; store.set("mchapSel", misChapter); renderModes(); return; }
  const v = e.target.closest("[data-veh]");
  if (v) { vehicle = v.dataset.veh; store.set("veh", vehicle); renderModes(); }
});
renderModes();

const socket = io({ transports: ["websocket", "polling"] });
const account = initAccount(socket, store);
// the character on the home screen, wearing your look and your own colours
function myLook() {
  const o = store.get("eq-o", "mundu"), O = SK.OUTFITS[o] || SK.OUTFITS.mundu, oc = String(store.get("oc", "") || "");
  const [top, bottom] = oc.split(",");
  return { outfit: oc ? { ...O, top: top || O.top, bottom: bottom || O.bottom } : o, extras: store.get("eq-x", ""), weapon: store.get("eq-w", "pistol") };
}
const lobbyChar = createLobbyChar($("#lbChar"), myLook);
$("#lbDress").onclick = () => openShop();
window.addEventListener("loadout-change", () => lobbyChar.refresh());
window.addEventListener("profile-loaded", () => { hud.apply(); lobbyChar.refresh(); const w = $("#walletAmt"); if (w) w.textContent = store.get("wallet", 0); });
// house-and-land plots: who owns which (everyone sees the owner's name on the gate)
const plotOwners = new Map();
socket.on("plot_update", (u) => { if (u && u.id) { plotOwners.set(u.id, u.name); drawPlotBoard(u.id); } });
function loadPlots() { socket.emit("plots", (o) => { plotOwners.clear(); for (const [id, n] of Object.entries(o || {})) plotOwners.set(id, n); for (const p of MAP.plots || []) drawPlotBoard(p.id); }); }
function drawPlotBoard(id) {
  const b = world.plotBoards && world.plotBoards.get(id); if (!b) return;
  const plot = (MAP.plots || []).find((q) => q.id === id), owner = plotOwners.get(id), g = b.cv.getContext("2d");
  g.fillStyle = owner ? "#1f3d2b" : "#fff6dc"; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = owner ? "#e6bf5a" : "#c0392b"; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120);
  g.textAlign = "center"; g.fillStyle = owner ? "#f3d98a" : "#c0392b";
  g.font = "bold 26px 'Noto Sans Malayalam', sans-serif";
  if (owner) { g.fillText(plot ? plot.ml : "", 128, 44); g.fillStyle = "#ffffff"; g.font = "bold 30px sans-serif"; g.fillText(owner, 128, 84, 236); g.font = "18px sans-serif"; g.fillStyle = "#cfe3b0"; g.fillText("ഉടമ · Owner", 128, 110); }
  else { g.fillText("വിൽപ്പനയ്ക്ക്", 128, 40); g.font = "bold 28px sans-serif"; g.fillText("FOR SALE", 128, 76); g.fillStyle = "#1f3d2b"; g.font = "bold 24px sans-serif"; g.fillText(`${plot ? plot.price : ""} 🪙`, 128, 108); }
  b.tex.needsUpdate = true;
}
socket.on("connect_error", () => setErr("Can't reach the game server. Check your internet and try again."));
socket.on("disconnect", () => { if (inGame) { exitGame(); setErr("Disconnected from the server. Tap a button to play again."); } });

function join(mode) {
  const name = nameIn.value.trim();
  if (!name) { setErr("Enter your name first."); nameIn.focus(); return; }
  // "KL7X-M" style team codes
  const raw = codeIn.value.trim().toUpperCase();
  const m2 = raw.match(/^([A-Z0-9]{4})[-\s]?([TM])$/);
  if (m2) { codeIn.value = m2[1]; $("#teamIn").value = m2[2]; }
  if (mode === "join" && codeIn.value.trim().length < 4) { setErr("Enter the 4-letter room code your friend shared."); codeIn.focus(); return; }
  store.set("name", name); store.set("district", districtIn.value); setErr("");
  document.querySelectorAll(".home-card .btn").forEach((b) => (b.disabled = true));
  socket.emit("join", { mode, gameMode, vehicle, ...loadout(), teams: $("#teamsIn").checked, team: $("#teamIn").value || null, name, district: districtIn.value, code: codeIn.value, bots: $("#botsIn").checked, chapter: misChapter, map: gameMode === "race" ? "circuit" : gameMode === "adventure" || gameMode === "mission" ? "keralam" : MapUI.selected() }, (res) => {
    document.querySelectorAll(".home-card .btn").forEach((b) => (b.disabled = false));
    if (!res || !res.ok) { setErr(res ? res.error : "Couldn't join. Try again."); return; }
    startGame(res);
  });
}
function goFullscreen() {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (req && !document.fullscreenElement && !document.webkitFullscreenElement) {
    Promise.resolve(req.call(el)).then(() => {
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(() => {});
    }).catch(() => {});
  }
}
function toggleFullscreen() {
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    (document.exitFullscreen || document.webkitExitFullscreen || (() => {})).call(document);
  } else goFullscreen();
}
$("#fsBtn").onclick = toggleFullscreen;
// phone menu: fullscreen, controls, sound, graphics, room code and leave live here instead of on screen
const gameMenu = $("#gameMenu");
const openGameMenu = () => {
  $("#gmRoom").textContent = $("#roomCode").textContent;
  $("#gmSound").textContent = muted ? "🔇 Sound off" : "🔊 Sound on";
  gameMenu.classList.remove("hidden");
};
const closeGameMenu = () => gameMenu.classList.add("hidden");
$("#menuBtn").onclick = openGameMenu;
$("#gmClose").onclick = closeGameMenu; $("#gmResume").onclick = closeGameMenu;
gameMenu.addEventListener("click", (e) => { if (e.target === gameMenu) closeGameMenu(); });
$("#gmMap").onclick = () => { closeGameMenu(); $("#mapBtn").click(); };
$("#gmFs").onclick = () => { closeGameMenu(); toggleFullscreen(); };
$("#gmHelp").onclick = () => { closeGameMenu(); $("#helpBtn").click(); };
$("#gmStory").onclick = () => { closeGameMenu(); if (story && curMode === "adventure") story.open(); };
$("#gmHud").onclick = () => { closeGameMenu(); editHud(); };
$("#gmCopy").onclick = () => $("#copyBtn").click();
$("#gmSound").onclick = () => { muted = !muted; store.set("muted", muted); $("#gmSound").textContent = muted ? "🔇 Sound off" : "🔊 Sound on"; };
$("#gmLeave").onclick = () => { closeGameMenu(); $("#leaveBtn").click(); };
$("#quickBtn").onclick = () => { if (isTouch) goFullscreen(); join("quick"); };
$("#shopBtn").onclick = () => openShop();
$("#howBtn").onclick = () => toggleHelp();

// ---------------- lobby: what you're wearing ----------------
function lobbyBuild() {
  const lo = loadout(), o = SK.OUTFITS[lo.outfit] || SK.OUTFITS.mundu, w = WEAPONS[lo.weapon] || WEAPONS.pistol;
  $("#lbLoadout").textContent = `${o.emoji} ${o.name} · ${w.emoji} ${w.name}${SK.parseExtras(lo.glasses).map((x) => " " + SK.EXTRAS[x].emoji).join("")}`;
  $("#lbAvatar").textContent = o.emoji;
}
window.addEventListener("loadout-change", lobbyBuild);
$("#createBtn").onclick = () => join("create");
$("#joinBtn").onclick = () => join("join");
codeIn.addEventListener("keydown", (e) => { if (e.key === "Enter") join("join"); });
nameIn.addEventListener("keydown", (e) => { if (e.key === "Enter") join("quick"); });

// ---------------- game state ----------------
let inGame = false, myId = null, roomCode = "";
let snaps = [], latest = null, clockOffset = null;
const me = { x: 0, y: 0, alive: false };
const view = { yaw: 0, pitch: 0.12 };
let announceQ = [], announceUntil = 0;
let prevPlaces = new Map(), lastPhase = null, matchKey = null, banked = 0;
let lastMyAlive = true, killedByText = "", firstSnap = true;
let sbOpen = false, sbTab = "players";
let curMode = "shoot", myRole = "", lastBoard = "";
// round-trip time to the server, used to line up race prediction
let rtt = 120;
setInterval(() => { if (!inGame) return; const t0 = performance.now(); socket.emit("ping2", t0, () => { rtt = rtt * 0.7 + (performance.now() - t0) * 0.3; }); }, 2000);
const race = { goUntil: 0, lastPhase: null, camYaw: 0 };
const meCar = { x: 0, y: 0, h: 0, vx: 0, vy: 0, s: 0, veh: "auto", ready: false };

// building a whole world takes a moment: say so, let the screen show it, then build
function startGame(res) {
  const heavy = !BOARD[res.mode || "shoot"] && (res.map + (res.mode === "hide" ? ":d" : "") !== builtKey || night), B = window.KaliBoot; if (!heavy || !B) return startGameNow(res);
  B.busy(res.map === "keralam" ? "കേരളം ഒരുക്കുന്നു…" : "മുറ്റം ഒരുക്കുന്നു…");
  setTimeout(() => { startGameNow(res); let n = 0; const w = () => (++n < 4 ? requestAnimationFrame(w) : B.done()); requestAnimationFrame(w); setTimeout(() => B.done(), 12000); }, 60);
}
function startGameNow(res) {
  myId = res.id; roomCode = res.code; inGame = true; firstSnap = true;
  curMode = res.mode || "shoot";
  teamMode = !!res.teams; myTeam = res.team || null;
  $("#lockHint").classList.add("hidden");
  $("#teamScore").classList.toggle("hidden", !teamMode);
  $("#copyBtn").textContent = teamMode ? "Copy team link" : "Copy";
  document.body.classList.remove("mode-shoot", "mode-race", "mode-hide", "mode-adventure", "mode-snakes", "mode-ludo", "mode-zombie", "mode-onam", "mode-carrom", "mode-mono", "mode-gotti", "mode-vallam", "mode-kutti", "mode-police", "driving", "riding", "board-game", "hider", "seeker");
  document.body.classList.add("mode-" + curMode);
  $("#fireBtn").textContent = curMode === "hide" ? "CATCH" : "FIRE"; handKey = ""; $("#fireBtn").classList.remove("hand"); $("#reloadBtn").classList.remove("hidden"); document.body.classList.remove("free-hands", "pooram-near", "pooram-play", "st-on", "st-cine");
  myDg = null; if (curMode === "hide") renderDgBar();
  race.goUntil = 0; race.lastPhase = null;
  if (BOARD[curMode]) { BOARD[curMode].start(res); document.body.classList.add("board-game"); }
  else if (res.map + (res.mode === "hide" ? ":d" : "") !== builtKey || night) { setNight(false); buildWorld(SK.getMap(res.map), res.mode === "hide"); }
  if (curMode === "zombie") { setNight(true); if (!ZB) ZB = createZombies(scene, (x, y) => SK.heightAt(MAP, x, y)); ZB.clear(); }
  snaps = []; latest = null; announceQ = []; prevPlaces = new Map();
  lastPhase = null; banked = 0; matchKey = null; lastMyAlive = true;
  $("#home").classList.add("hidden");
  $("#hud").classList.remove("hidden");
  $("#roomCode").textContent = roomCode;
  $("#feed").innerHTML = "";
  if (BOARD[curMode]) { /* board game: no sticks or mouse look */ }
  else if (isTouch) {
    $("#touch").classList.remove("hidden");
    if (innerHeight > innerWidth) { $("#rotate").classList.remove("hidden"); setTimeout(() => $("#rotate").classList.add("hidden"), 4000); }
  } else if (curMode !== "race") {
    $("#lockHint").innerHTML = curMode === "police" ? "Click to look around <small>E to steal or get in a jeep · Q whistle / sprint · Esc frees the mouse</small>" : curMode === "adventure" ? "Click to look around <small>Walk with WASD · M for the map · Esc frees the mouse</small>" : curMode === "hide" ? (myRole === "h" ? "Click to look around <small>Keys 1–7 change your object · Esc frees the mouse</small>" : "Click to look around <small>Face a suspicious object and click to catch · Esc frees the mouse</small>") : "Click to aim and shoot <small>Esc frees the mouse</small>";
    $("#lockHint").classList.remove("hidden");
  }
  history.replaceState(null, "", "?room=" + roomCode + (teamMode && myTeam ? "&team=" + (myTeam === "T" ? "thenga" : "manga") : ""));
  if (teamMode) { $("#roomCode").textContent = `${roomCode}-${myTeam}`; pushFeed(`You are in <b>${TEAM_NAME[myTeam]}</b>. Team code: <b>${roomCode}-${myTeam}</b>`, "info"); }
  pushFeed(`You joined room <b>${esc(roomCode)}</b>. Share the code with friends!`, "info");
  audioInit();
  if (curMode === "race") engineStart();
  if (!isTouch) { const tip = document.createElement("div"); tip.className = "key-tip"; tip.innerHTML = curMode === "police" ? `${k("E")} steal / jeep · ${k("Q")} whistle or sprint · ${k("H")} for help` : curMode === "kutti" ? `${k("Space")} to pop and hit · ${k("W")}${k("A")}${k("S")}${k("D")} to field · ${k("H")} for help` : curMode === "vallam" ? `${k("Space")} on every drum beat · ${k("H")} for help` : curMode === "carrom" || curMode === "gotti" ? `Pull back from the striker and let go to shoot · ${k("H")} for help` : curMode === "onam" ? `${k("Space")} is your action key · ${k("H")} for help` : BOARD[curMode] ? `Press ${k("Space")} to roll the dice · ${k("H")} for help` : `Press ${k("H")} for controls${curMode !== "race" ? ` · ${k("Space")} to jump` : ""}`; $("#hud").appendChild(tip); setTimeout(() => tip.remove(), 7200); }
}

function bankCoins() {
  const mine = latest && latest.players.find((p) => p.id === myId);
  if (!mine) return;
  const add = Math.max(0, mine.co - banked);
  if (add) { wallet = store.get("wallet", 0) + add; banked += add; store.set("wallet", wallet); }
}

function exitGame() {
  bankCoins(); if (story) story.clear(); if (phone) phone.clear(); if (house) leaveHouse(true);
  inGame = false;
  socket.emit("leave");
  if (document.pointerLockElement) document.exitPointerLock();
  MapUI.closeFull();
  ["#hud", "#death", "#results", "#scoreboard", "#touch"].forEach((s) => $(s).classList.add("hidden"));
  $("#home").classList.remove("hidden");
  $("#walletAmt").textContent = store.get("wallet", 0);
  codeIn.value = roomCode;
  for (const av of avatars.values()) av.dispose();
  avatars.clear();
  for (const c of cars.values()) c.dispose();
  cars.clear();
  for (const o of advCars.values()) scene.remove(o.mesh);
  advCars.clear();
  $("#carTip").classList.add("hidden"); $("#carBtn").classList.add("hidden");
  engineStop();
  const bg = boardGame();
  if (bg) { bg.stop(); buildWorld(homeMap(), gameMode === "hide"); }
  if (night) { setNight(false); if (ZB) ZB.clear(); buildWorld(homeMap(), gameMode === "hide"); }
  document.body.classList.remove("mode-shoot", "mode-race", "mode-hide", "mode-adventure", "mode-snakes", "mode-ludo", "mode-zombie", "mode-onam", "mode-carrom", "mode-mono", "mode-gotti", "mode-vallam", "mode-kutti", "mode-police", "driving", "riding", "board-game", "hider", "seeker");
  msClear();
  ["#blind", "#countdown", "#wrongWay", "#endIn", "#gtaGuns", "#gtaWheel", "#jailHud", "#portalHud", "#backAdvBtn", "#compass"].forEach((x) => $(x).classList.add("hidden"));
}
let advReturn = null;
function switchRoom(joinPayload, cb) {
  socket.emit("leave");
  exitGame();
  setTimeout(() => {
    socket.emit("join", joinPayload, (res) => {
      if (!res || !res.ok) { setErr(res ? res.error : "Couldn't switch room."); if (cb) cb(false); return; }
      startGame(res);
      if (cb) cb(true);
    });
  }, 60);
}
function returnToAdventure() {
  if (!advReturn) return;
  const ret = advReturn; advReturn = null;
  switchRoom({
    mode: "join", code: ret.code, gameMode: "adventure", vehicle, ...loadout(),
    name: ret.name, district: ret.district, returnToken: ret.token, map: "keralam",
  });
}
$("#leaveBtn").onclick = () => { if (advReturn && curMode !== "adventure") returnToAdventure(); else exitGame(); };
$("#backAdvBtn").onclick = returnToAdventure;
function toggleMap() {
  if (!inGame) return;
  if (!MapUI.isFullOpen() && document.pointerLockElement) document.exitPointerLock();
  MapUI.toggleFull(MAP, () => latest && {
    me: { x: me.x, y: me.y, a: view.yaw },
    pickups: latest.pickups,
    landmarks: MAP.landmarks ? MAP.landmarks.map((l) => ({ x: l.x, y: l.y, name: l.name, found: (latest.found || []).includes(l.id) })) : null,
    icons: MAP.adventure ? [...MAP.towns.map((t) => [t.x, t.y, "🏘️"]), ...(MAP.airports || []).map((a) => [a.x, a.y, "✈️"]), ...(MAP.portals || []).map((pt) => [pt.x, pt.y, pt.emoji]), ...MAP.leds.map((l) => [l.x + 90, l.y, "📺"]), ...(latest.job ? [[latest.job.x, latest.job.y, "🎯"]] : []), ...(latest.story && latest.story.k !== "evade" ? [[latest.story.x, latest.story.y, "🎯"]] : []), ...(latest.mission ? [[...(latest.mission.dest || latest.mission.P), "🎯"]] : []), ...(MAP.metro ? MAP.metro.stations.map((q) => [q.x, q.y, "Ⓜ️"]) : []), ...(world.rail ? Array.from({ length: SK.RAIL.N }, (_, i) => { const q = SK.railPose(MAP, i, world.rail.sec), p = SK.railAt(MAP, q.s, q.side); return [p.x, p.y, "🚆"]; }) : [])] : null,
    others: curMode === "race" ? latest.players.filter((p) => p.id !== myId).map((p) => ({ x: p.x, y: p.y, c: p.c, label: ordinal(p.pl) })) : [],
    leader: (() => { const l = latest.players.find((p) => p.id === latest.leaderId && p.al && p.id !== myId); return l && { x: l.x, y: l.y, name: l.n }; })(),
  });
}
$("#mapBtn").onclick = toggleMap;
$("#minimap").addEventListener("click", toggleMap);

$("#copyBtn").onclick = () => {
  const link = `${location.origin}${location.pathname}?room=${roomCode}${teamMode && myTeam ? `&team=${myTeam === "T" ? "thenga" : "manga"}` : ""}`;
  const done = () => { $("#copyBtn").textContent = "Copied"; setTimeout(() => ($("#copyBtn").textContent = "Copy"), 1500); };
  if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, done); else done();
};

// ---------------- network ----------------
// ---------------- nearby chat (Adventure) ----------------
const CHAT_QUICK = ["ഹായ് 👋", "എന്താ വിശേഷം?", "ചായ കുടിക്കാം? ☕", "എവിടെ പോവാ?", "വാ, ഒരുമിച്ച് പോകാം 🚗", "നന്ദി 🙏", "ഹഹ 😂", "പോടാ 😄", "പിന്നെ കാണാം 👋"];
let chatOpen = false, chatNearAt = 0;
const chatIn = $("#chatIn");
$("#chatQuick").innerHTML = CHAT_QUICK.map((q) => `<button type="button" data-q="${esc(q)}">${esc(q)}</button>`).join("");
function openChat() {
  if (curMode !== "adventure" || !inGame) return;
  chatOpen = true; keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  $("#chatBox").classList.remove("hidden");
  setTimeout(() => chatIn.focus(), 0);
}
function closeChat() { chatOpen = false; $("#chatBox").classList.add("hidden"); chatIn.blur(); chatIn.value = ""; }
function sendChat(text) { text = String(text || "").trim(); if (text) socket.emit("chat", text.slice(0, 90)); closeChat(); }
$("#chatBox").addEventListener("submit", (e) => { e.preventDefault(); sendChat(chatIn.value); });
chatIn.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") closeChat(); });
$("#chatQuick").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) sendChat(b.dataset.q); });
$("#chatBtn").addEventListener("click", (e) => { e.stopPropagation(); if (chatOpen) closeChat(); else openChat(); });
$("#chatClose").addEventListener("click", () => closeChat());
socket.on("portal_go", (g) => {
  if (!inGame) return;
  advReturn = { code: g.returnCode, token: g.returnToken, name: nameIn.value.trim() || "Player", district: districtIn.value };
  switchRoom({
    mode: "join", code: g.code, gameMode: g.mode, vehicle, ...loadout(),
    name: advReturn.name, district: advReturn.district, map: g.map,
  });
});
socket.on("chat", (m) => {
  if (!inGame || curMode !== "adventure") return;
  const log = $("#chatLog"), row = document.createElement("div");
  row.className = "chat-row" + (m.id === myId ? " me" : "");
  row.innerHTML = `<b>${esc(m.n)}${m.b ? " 🤖" : ""}</b> ${esc(m.t)}`;
  log.appendChild(row);
  while (log.children.length > 6) log.firstChild.remove();
  setTimeout(() => row.classList.add("old"), 14000);
  const av = avatars.get(m.id); if (av) av.say(m.t);
  if (m.id !== myId) sfx("note", null, null, 72);
});
// a little nudge when someone is close enough to talk to
function chatNearby(nowP) {
  if (nowP - chatNearAt < 500) return;
  chatNearAt = nowP;
  const el = $("#chatNear");
  let best = null, bd = 700;
  if (!chatOpen && latest) for (const p of latest.players) { if (p.id === myId || !p.al) continue; const d = Math.hypot(p.x - me.x, p.y - me.y); if (d < bd) { bd = d; best = p; } }
  el.classList.toggle("hidden", !best);
  if (best) el.innerHTML = isTouch ? `💬 ${esc(best.n)} is nearby · tap 💬 to talk` : `💬 ${esc(best.n)}${best.b ? " 🤖" : ""} is nearby · ${k("Enter")} to talk`;
}

socket.on("snap", (s) => {
  if (!inGame) return;
  const now = Date.now();
  const sample = s.t - now;
  noteClock(s.t, now); void sample;
  s.recv = now;
  if (BOARD[curMode]) { latest = s; BOARD[curMode].snap(s); bankCoins(); return; }
  snaps.push(s);
  if (snaps.length > 30) snaps.shift();
  latest = s;
  if (firstSnap) {
    const mine = s.players.find((p) => p.id === myId);
    if (mine) { me.x = mine.x; me.y = mine.y; view.yaw = Math.atan2(WORLD.h / 2 - mine.y, WORLD.w / 2 - mine.x); const qy = window.__testYaw; if (qy != null) view.yaw = +qy; }
    firstSnap = false;
  }
  handleEvents(s);
  handlePhase(s);
  updateHud(s);
});

function findPlayer(id) { return latest && latest.players.find((p) => p.id === id); }

function handleEvents(s) {
  for (const e of s.events) {
    if (curMode === "police" && policeEvent(e, s)) continue;
    if (e.type.startsWith("m_") && missionEvent(e)) continue;
    switch (e.type) {
      case "shot": { const W = WEAPONS[e.w] || {}; if (e.id === myId && curMode === "adventure" && street && e.a != null && e.w !== "kai") street.shoot(e.x, e.y, e.a, W.range || 600); if (!W.thrown && !W.melee) fxFlash(e.x, e.y); sfx(W.thrown || W.melee ? "hop" : "shot", e.x, e.y); if (e.id === myId) kickCrosshair(); break; }
      case "spark": fxSpark(e.x, e.y); break;
      case "strike": { const av = avatars.get(e.id); if (av && (e.id !== myId || e.k === "off")) { av.strike(e.k, e.a); if (e.k !== "off") sfx("swish", av.root.position.x, av.root.position.z); } break; }
      case "ouch": { const av = avatars.get(e.id); if (av) av.strike("ouch"); sfx(e.k === "slap" || e.k === "chap" ? "slap" : "punch", e.x, e.y); comic(e.x, e.y, HITS[Math.floor(Math.random() * HITS.length)]); if (e.id === myId || e.by === myId) shake = Math.max(shake, e.id === myId ? 7 : 3); break; }
      case "train_hit": {
        const av = avatars.get(e.id), mineT = e.id === myId; sfx("boom", e.x, e.y); sfx("horn", e.x, e.y); fxPuff(e.x, e.y);
        if (mineT) { shake = 16; killedByText = "🚆 A train hit you. Wait for the gate to open!"; }
        pushFeed(`🚆 <b>${esc((findPlayer(e.id) || {}).n || "Someone")}</b> was hit by the train`, mineT ? "me" : "info"); if (e.car) break;
        if (av) av.thrown = { t: 0, x: e.x, y: e.y, tx: e.tx, ty: e.ty, f: e.f }; if (mineT) { me.downTill = performance.now() + 2300; me.x = e.tx; me.y = e.ty; inputHist = []; visOff.x = visOff.y = 0; }
        break;
      }
      case "boom": fxBoom(e.x, e.y, e.r); sfx("boom", e.x, e.y); break;
      case "blocked": fxRing(e.x, e.y); break;
      case "zdie": {
        const z = (latest.zs || []).find((q) => q[0] === e.id);
        if (ZB) ZB.die(z ? { id: z[0], x: e.x, y: e.y, a: z[3], kind: z[5] } : { id: e.id, x: e.x, y: e.y, a: 0, kind: e.k });
        fxSpark(e.x, e.y);
        if (e.by === myId) { dmgText(e.x, e.y, `+${e.coins} 🪙`, "heal"); sfx("kill"); }
        break;
      }
      case "groan": sfx("groan", e.x, e.y); break;
      case "wave_start": queueAnnounce(`🧟 Wave ${e.wave}`, e.wave === 1 ? "Stay together and keep shooting!" : `${e.count} zombies are coming`); sfx("die"); break;
      case "wave_clear": queueAnnounce(`✅ Wave ${e.wave} survived!`, `+${e.bonus} coins · everyone is back up`); sfx("kill"); break;
      case "zdown":
        if (e.id === myId) killedByText = "🧟 The zombies got you. Your friends can hold on!";
        pushFeed(`🧟 <b>${esc(e.name)}</b> is down`, e.id === myId ? "me" : "info");
        break;
      case "hit":
        if (ZB && typeof e.id === "string" && e.id[0] === "z") ZB.hit(e.id);
        dmgText(e.x, e.y, "-" + e.dmg, e.by === myId ? "mine" : "");
        if (e.by === myId) { sfx("hit"); hitMarker(); }
        if (e.id === myId) { sfx("hit"); hurtFlash(); }
        break;
      case "pickup": {
        const em = { coin: "🪙", manga: "🥭", chakka: "🍈", thenga: "🥥" }[e.kind] || "🥭";
        if (e.coins != null) { if (e.id === myId) { dmgText(e.x, e.y, `+${e.coins} ${em}${e.heal ? curMode === "adventure" ? ` +${Math.round(e.heal * 0.6)}⚡` : ` +${e.heal}❤` : ""}`, "heal"); sfx("coin"); } }
        else { dmgText(e.x, e.y, "+25 🥭", "heal"); if (e.id === myId) sfx("coin"); }
        break;
      }
      case "job_take": if (e.id === myId) { const J = SK.JOBS[e.kind]; queueAnnounce(`${J.emoji} Job: ${J.name}`, J.desc); sfx("coin"); } break;
      case "job_step": if (e.id === myId) sfx("coin"); break;
      case "job_done": {
        const J = SK.JOBS[e.kind];
        if (e.id === myId) { queueAnnounce(`✅ Job done! +${e.pay} 🪙`, `${J.emoji} ${J.name} · +${e.pay * 10} points`); sfx("kill"); dmgText(e.x, e.y, `+${e.pay} 🪙`, "heal"); pushFeed(`✅ You finished <b>${J.name}</b> (+${e.pay} coins)`, "me"); }
        else { const p = latest.players.find((q) => q.id === e.id); if (p) pushFeed(`${J.emoji} <b>${esc(p.n)}</b> finished ${J.name}`, "info"); }
        break;
      }
      case "job_fail": if (e.id === myId) { queueAnnounce("⏱ Too late!", "The customer left. Try another job"); sfx("die"); } break;
      case "job_quit": if (e.id === myId) pushFeed("You quit the job", "info"); break;
      case "job_busy": if (e.id === myId) pushFeed("You already have a job. Finish it or press Quit", "info"); break;
      case "job_tired": if (e.id === myId) queueAnnounce("😩 Too tired to work", "Have a chaya first ☕"); break;
      case "ate": if (e.id === myId) { const f = SK.FOODS.find((x) => x.id === e.item); if (f) dmgText(me.x, me.y, `${f.emoji} +${f.en}⚡`, "heal"); } break;
      case "dishes": if (e.id === myId) { dmgText(me.x, me.y, `🍽️ +${e.coins} 🪙`, "heal"); sfx("coin"); } break;
      case "flew":
        if (e.id === myId) { startFlight(e.code); queueAnnounce(`✈️ Landed at ${esc(e.name)}!`, `${esc(e.ml)} (${esc(e.code)})`); sfx("kill"); }
        break;
      case "dog_bite":
        if (e.id === myId) { hurtFlash(); sfx("hit"); dmgText(e.x, e.y, "🐕 കടി! -4⚡", "mine"); }
        break;
      case "dog_scared":
        if (e.id === myId) { sfx("coin"); dmgText(e.x, e.y, "🐕💨 ഓടിച്ചു! +3🪙", "heal"); }
        break;
      case "refuel":
        if (e.id === myId) { sfx("coin"); dmgText(e.x, e.y, "⛽ Full Tank!", "heal"); }
        break;
      case "house_bought":
        if (e.id === myId) { queueAnnounce(`🏡 Bought ${esc(e.name)}!`, `${esc(e.ml)} · Home saved!`); sfx("kill"); }
        break;
      case "train_off":
        if (e.id === myId) { me.lv = 0; queueAnnounce(`📍 ${esc(e.st)}`, esc(e.ml)); }
        break;
      case "taxi_start":
        if (e.id === myId) { queueAnnounce(`🚕 Taxi Fare: ${e.name}`, `Drop off for +${e.pay} 🪙 · Follow the cyan GPS beam!`); sfx("coin"); }
        break;
      case "taxi_done":
        if (e.id === myId) { queueAnnounce(`🚕 Dropped off at ${e.name}!`, `Earned +${e.pay} 🪙`); sfx("kill"); dmgText(me.x, me.y, `+${e.pay} 🪙`, "heal"); }
        break;
      case "fished":
        if (e.id === myId) { dmgText(me.x, me.y, `🎣 ${e.fish} +${e.coins}🪙`, "heal"); sfx("coin"); }
        break;
      case "ach":
        if (e.id === myId) { queueAnnounce(`🏅 ${esc(e.title)}`, `${esc(e.desc)} · +${e.bonus} 🪙`); sfx("kill"); }
        break;
      case "discover":
        if (e.id === myId) { queueAnnounce(`📍 ${esc(e.name)} discovered!`, `${esc(e.ml)} · +20 coins · ${e.count}/${e.total} places`); sfx("kill"); pushFeed(`📍 You discovered <b>${esc(e.name)}</b>`, "me"); }
        break;
      case "ride_here": case "ride_go": case "ride_end": if (phone) phone.event(e); break;
      case "st_step": case "st_got": case "st_seen": case "st_chap": case "st_fail": case "st_done": case "th_strike": case "th_hit": if (story) story.event(e); break;
      case "pooram": case "pooram_win": case "pooram_pay": case "vedi": if (poo) poo.event(e); break;
      case "weather": {
        const wm = { clear: ["☀️ Clear Sky", "Sunny Kerala weather"], rain: ["🌧️ Mazha (Rain)", "Monsoon rain has started!"], mist: ["🌫️ Thanupp (Cool Mist)", "Cool misty breeze across Kerala"] }[e.w];
        if (wm) queueAnnounce(wm[0], wm[1]);
        break;
      }
      case "wanted":
        if (e.id === myId) { if (e.stars > 0) { queueAnnounce(`🚔 ${"★".repeat(e.stars)} Wanted!`, e.stars >= 3 ? "Someone phoned the police. More jeeps are on the way!" : "Someone phoned the police. Leave before they come, and lie low!"); sfx("die"); } else queueAnnounce("😮‍💨 Lost the police", "Your wanted stars are gone."); }
        else if (e.stars > 0) pushFeed(`🚔 Police are chasing <b>${esc(e.name)}</b> ${"★".repeat(e.stars)}`, "info");
        break;
      case "cops_come": if (e.id === myId) { pushFeed("🚨 A police jeep is on its way", "me"); sfx("whistle", null, null); } break;
      case "arrested":
        if (e.id === myId) { queueAnnounce("🚔 പോലീസ് പിടിച്ചു!", "Riding to the station in the police jeep…"); sfx("die"); setTimeout(() => fade("🚔 പോലീസ് സ്റ്റേഷൻ", "Kerala Police · Central Jail"), 4500); setTimeout(() => fade(null), 6500); }
        else pushFeed(`🚔 <b>${esc(e.name)}</b> was caught by the police!`, "info");
        break;
      case "jailed":
        if (e.id === myId) { queueAnnounce("🔒 Arrested! 1 Minute Jail", "Wait 60s, pay ₹100 fine (F), or do jail work (E)"); sfx("die"); }
        else pushFeed(`🔒 <b>${esc(e.name)}</b> was sent to Central Jail`, "info");
        break;
      case "freed":
        if (e.id === myId) { queueAnnounce("🔓 Released from Jail!", e.how === "fine" ? "Fine paid (₹100)" : e.how === "work" ? "Jail work completed!" : "Sentence completed"); sfx("coin"); }
        break;
      case "jail_work":
        if (e.id === myId) { dmgText(me.x, me.y, "-15s ⛏️ +2🪙", "heal"); sfx("coin"); }
        break;
      case "kill": onKill(e); break;
      case "new_leader":
        if (s.players.length > 1) queueAnnounce(e.id === myId ? "You're No. 1! 👑" : `${esc(e.name)} is now No. 1! 👑`, esc(e.district));
        break;
      case "joined": pushFeed(`<b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> joined`, "info"); break;
      case "left": pushFeed(`<b>${esc(e.name)}</b> left`, "info"); break;
      case "match_start": banked = 0; break;
      // ---- hide & seek ----
      case "round_start": {
        banked = 0;
        const mine = s.players.find((p) => p.id === myId);
        if (mine && mine.r === "s") queueAnnounce("You are the seeker 👀", "Wait 30 seconds, then find them all");
        else queueAnnounce("Hide! 🙈", "Seekers open their eyes in 30 seconds");
        break;
      }
      case "seek_start": queueAnnounce("Seekers are coming! 👀", ""); sfx("kill"); break;
      case "new_seeker": if (e.id === myId) queueAnnounce("You are now a seeker 👀", "Find the hiders"); break;
      case "catch_try": if (e.id === myId && !e.ok) dmgText(me.x, me.y, "Nothing there!", ""); break;
      case "wrong": {
        const dg = SK.DISGUISES.find((d) => d.id === e.kind) || { emoji: "", name: "thing" };
        if (e.id === myId) { queueAnnounce(`❌ That's a real ${dg.name.toLowerCase()} ${dg.emoji}`, "Dizzy for 2 seconds 😵"); sfx("die"); hurtFlash(); }
        else dmgText(e.x, e.y, "❌", "");
        break;
      }
      case "taunt": {
        dmgText(e.x, e.y, "🎵", "taunt");
        sfx("whistle", e.x, e.y);
        if (e.id === myId) queueAnnounce("🎵 You whistled!", "Seekers heard that. Move or stay very still");
        break;
      }
      case "caught": {
        pushFeed(`👀 <b style="color:${e.seeker.color}">${esc(e.seeker.name)}</b> caught 🙈 <b style="color:${e.hider.color}">${esc(e.hider.name)}</b> <span class="dist">${e.left} left</span>`, e.seeker.id === myId || e.hider.id === myId ? "me" : "");
        fxPuff(e.x, e.y);
        if (e.seeker.id === myId) { sfx("kill"); queueAnnounce("Caught! +5 coins", `${e.left} hider${e.left === 1 ? "" : "s"} left`); }
        if (e.hider.id === myId) { sfx("die"); queueAnnounce("You were caught!", "Now you're a seeker 👀"); }
        break;
      }
      // ---- race ----
      case "race_countdown": banked = 0; meCar.ready = false; break;
      case "race_go": race.goUntil = performance.now() + 900; sfx("kill"); break;
      case "lap": if (e.id === myId) { queueAnnounce(e.lap === s.laps ? "Final lap! 🏁" : `Lap ${e.lap} / ${s.laps}`, ""); sfx("coin"); } break;
      case "finish":
        pushFeed(`🏁 <b>${esc(e.name)}</b> <span class="dist">${esc(e.district)}</span> finished ${ordinal(e.place)} (${fmtTime(e.time)})`, e.id === myId ? "me" : "");
        if (e.id === myId) { queueAnnounce(`You finished ${ordinal(e.place)}! 🏁`, fmtTime(e.time)); sfx("kill"); }
        break;
      case "crash": if (e.id === myId) { sfx("hit"); hurtFlash(); } break;
      case "bump": sfx("hit", e.x, e.y); break;
    }
  }
}

function onKill(e) {
  const v = e.victim, k = e.killer;
  const vp = findPlayer(v.id);
  if (vp) fxPuff(vp.x, vp.y);
  const mineK = k && k.id === myId, mineV = v.id === myId;
  const line = k && k.id !== v.id
    ? `<b style="color:${k.color}">${esc(k.name)}</b> <span class="dist">${esc(k.district)}</span> 🔫 <b style="color:${v.color}">${esc(v.name)}</b> <span class="dist">${esc(v.district)}</span>`
    : `<b>${esc(v.name)}</b> fell`;
  pushFeed(line, mineK || mineV ? "me" : "");
  if (mineV) { killedByText = k && k.id !== v.id ? `Taken down by <b>${esc(k.name)}</b> <small>(${esc(k.district)})</small>` : "You fell"; sfx("die"); }
  if (mineK) {
    sfx("kill");
    queueAnnounce(`+${C.KILL_POINTS} points`, `+${C.KILL_COINS} coins`);
    for (const b of e.bonus) queueAnnounce(b.label + "!", `+${b.coins} bonus coins`);
  }
}

function handlePhase(s) {
  if (s.phase !== lastPhase) {
    if (s.phase === "results") { showResults(s); if (document.pointerLockElement) document.exitPointerLock(); }
    else { $("#results").classList.add("hidden"); if (lastPhase === "results" && curMode === "shoot") queueAnnounce("New match! Fight!", "Everyone starts at 0"); }
    lastPhase = s.phase;
  }
  if (s.phase === "results") $("#nextIn").textContent = Math.ceil(s.timeLeft / 1000);
}

// ---------------- three.js scene ----------------
const cv = $("#game");
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !isTouch, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 2));
renderer.shadowMap.enabled = !isTouch;
// phones can drop the graphics when memory runs low: say so and offer a clean reload instead of a frozen screen
cv.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  if (document.getElementById("gfxLost")) return;
  const d = document.createElement("div");
  d.id = "gfxLost"; d.className = "gfx-lost";
  d.innerHTML = `<div><b>Graphics paused</b><span>Your phone needed the memory back. Tap to reload and jump back in.</span><button type="button">↻ Reload</button></div>`;
  d.addEventListener("click", () => location.reload());
  document.body.appendChild(d);
}, false);
cv.addEventListener("webglcontextrestored", () => location.reload(), false);
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
setupRenderer(renderer, isTouch);

const scene = new THREE.Scene();
const SKY = new THREE.Color("#cfe9f3");
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 700, 2600);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 2, 4000);

const hemi = new THREE.HemisphereLight("#e8f6ff", "#4f7f3c", 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff0d2", 2.0);
sun.position.set(-500, 900, -300);
sun.castShadow = !isTouch;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -650, right: 650, top: 650, bottom: -650, near: 10, far: 2500 });
sun.shadow.bias = -0.0008;
scene.add(sun, sun.target);

// ---- the sky dome, moving water and grass tufts are refreshed once per rendered frame ----
const sky = createSky(scene, isTouch);
const grass = createGrass(scene, isTouch);
const skyLook = { cloud: 0.42, cloudCol: new THREE.Color("#ffffff"), sunVis: 1, sunDir: new THREE.Vector3(-0.45, 0.8, -0.3).normalize() };
const _blueDay = new THREE.Color("#2f74c4"), _blueNight = new THREE.Color("#02060f"), _tmpC = new THREE.Color();
let lastSkyT = performance.now();
// walking people and self-driving traffic (Adventure, while playing)
let street = null, birds = null;
const mapOver = () => !!(window.MapUI && MapUI.isFullOpen());      // the big map covers the view: the last picture stays behind it
let freshPicture = true;      // HD draws the scene several times for one picture; the street, birds and grass move only once
function paintFrame() {
  if (mapOver()) { perf.t0 = 0; return; }
  freshPicture = true;
  if (flying) flightCam(Math.min(0.05, (performance.now() - (flying.at || performance.now())) / 1000)), flying && (flying.at = performance.now()); if (!gfxLow) skyLight(renderer, scene, sky, performance.now()); draw(renderer, scene, camera, !isTouch && !gfxLow && inGame); }
preloadPeople();
const streetPeople = [];
scene.onBeforeRender = () => {
  if (!freshPicture) return; freshPicture = false;
  const now = performance.now(), dt = Math.min(0.1, (now - lastSkyT) / 1000); lastSkyT = now;
  const u = sky.uni, hz = scene.background && scene.background.isColor ? scene.background : SKY;
  u.horizon.value.copy(hz);
  const L = hz.r * 0.3 + hz.g * 0.55 + hz.b * 0.15;
  _tmpC.copy(L > 0.3 ? _blueDay : _blueNight);
  u.top.value.copy(hz).lerp(_tmpC, L > 0.3 ? 0.62 : 0.7);
  u.cloud.value += (skyLook.cloud - u.cloud.value) * Math.min(1, dt * 0.3);
  u.cloudCol.value.lerp(_tmpC.copy(skyLook.cloudCol).multiplyScalar(L > 0.3 ? 1 : 0.18), Math.min(1, dt * 0.5));
  u.sunVis.value += (skyLook.sunVis - u.sunVis.value) * Math.min(1, dt * 0.5);
  u.sunDir.value.copy(skyLook.sunDir);
  u.time.value += dt;
  setWind(inGame && curMode === "adventure" && latest ? latest.w : "clear"); tickWater(dt);

  watchGfx(now);
  if (!(inGame && curMode === "adventure") || muted) setRainSound(actx, 0);
  if (!street) street = createStreetLife(scene, {
    flyAt: SK.flyAt,
    isTouch, getMap: () => MAP, groundY: (x, z) => (world.groundY ? world.groundY(x, z) : 0), sfx: (k, x, y) => sfx(k, x, y),
    getDrive: () => { const mn = inGame && curMode === "adventure" && latest && latest.players.find((p) => p.id === myId); return mn && mn.cr && myDrive.ready ? { x: myDrive.x, y: myDrive.y, h: myDrive.h, s: myDrive.s, alt: myDrive.alt || 0, r: (VEHICLES[myDrive.veh] || {}).r || 40 } : null; },
    onCarHit: (f) => { if (myDrive.ready) { myDrive.s *= 1 - f * 0.8; if (myDrive.vx != null) { myDrive.vx *= 1 - f * 0.8; myDrive.vy *= 1 - f * 0.8; } if (performance.now() - (onCarHitAt || 0) > 600) { onCarHitAt = performance.now(); sfx("hit"); shake = Math.max(shake, 6); } } },
    onCivKill: (x, y) => socket.emit("civkill", Math.round(x), Math.round(y)),
    speak: speakMl,
    onCivPunch: (x, y) => { socket.emit("civ_hit"); sfx("punch", x, y); const av = avatars.get(myId); if (av) av.strike("ouch"); comic(me.x, me.y, HITS[Math.floor(Math.random() * HITS.length)]); shake = Math.max(shake, 5); },
  });
  {
    const live = inGame && curMode === "adventure" && latest;
    streetPeople.length = 0;
    const mineP = live && latest.players.find((p) => p.id === myId);
    const focus = mineP && mineP.cr && myDrive.ready ? myDrive : me;
    if (live) for (const p of latest.players) if (p.al && p.tn == null && p.id !== myId) streetPeople.push({ x: p.x, y: p.y });
    const vx = (focus.x - (streetVel.x ?? focus.x)) / Math.max(dt, 0.001), vy = (focus.y - (streetVel.y ?? focus.y)) / Math.max(dt, 0.001);
    streetVel.x = focus.x; streetVel.y = focus.y; streetVel.vx += (vx - streetVel.vx) * Math.min(1, dt * 10); streetVel.vy += (vy - streetVel.vy) * Math.min(1, dt * 10);
    street.update(dt, { x: focus.x, y: focus.y, vx: streetVel.vx, vy: streetVel.vy }, streetPeople, live && !(mineP && mineP.tn != null));
    if (!birds) birds = createBirds(scene, { isTouch, getMap: () => MAP, groundY: (x, z) => (world.groundY ? world.groundY(x, z) : 0) });
    birds.update(dt, focus, live && !(mineP && mineP.tn != null), streetPeople);
  }
  if (grassOn() && !gfxLow) grass.update(camera.position.x, camera.position.z, world.groundY || (() => 0), grassAllowed, true);
  else grass.mesh.visible = false;
};
// ---- graphics quality: "high" (grass, clouds, ground grain) or "low" (lighter on slow phones) ----
let gfx = store.get("gfx", "auto");
let gfxLow = gfx === "low";
const groundMats = new Set();
function applyGfx() {
  sky.dome.visible = !gfxLow;
  for (const m of groundMats) { m.userData.lite = gfxLow; m.needsUpdate = true; }
  document.querySelectorAll("[data-gfx]").forEach((b) => b.classList.toggle("on", b.dataset.gfx === gfx));
}
function setGfx(v, auto) {
  gfxLow = v === "low";
  if (!auto) { gfx = v; store.set("gfx", v); }
  applyGfx();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-gfx]"); if (!b) return; if (perf.level) setLevel(0); perf.t0 = perf.was = perf.up = perf.hot = 0; perf.told = false; if (fps === "auto" && cool) setCool(false); setGfx(b.dataset.gfx); });
// ---- pictures a second: "auto", "60", or "30" (half the work, so a laptop stays cool) ----
let fps = store.get("fps", "auto"), cool = fps === "30";
function setCool(on) { cool = on; perf.t0 = perf.was = 0; document.querySelectorAll("[data-fps]").forEach((b) => b.classList.toggle("on", (b.dataset.fps === "30") === cool)); }
document.addEventListener("click", (e) => { const b = e.target.closest("[data-fps]"); if (b) { fps = b.dataset.fps; store.set("fps", fps); setCool(fps === "30"); } });
applyGfx();
// on "auto", keep an eye on the frame time all the while and give up one thing at a time when it is slow:
// first grass and clouds, then sharpness, then how far you see. When it runs well for long, take a step back.
const LEVELS = [{ res: 1, see: 1 }, { res: 1, see: 1, low: 1 }, { res: 0.82, see: 0.88, low: 1 }, { res: 0.7, see: 0.74, low: 1 }, { res: 0.58, see: 0.62, low: 1 }];
const perf = { level: 0, see: 1, t0: 0, n: 0, sum: 0, last: 0, good: 0, up: 0, told: false, res: 1 };
setCool(cool);
const baseRatio = () => Math.min(window.devicePixelRatio || 1, isTouch ? (MAP.adventure ? 1.15 : 1.25) : MAP.adventure ? 1.5 : 2);
function setLevel(l) { perf.level = l; const L = LEVELS[l]; perf.see = L.see; if (perf.res !== L.res) { perf.res = L.res; renderer.setPixelRatio(baseRatio() * L.res); } const lite = !!L.low; if (gfx === "auto" && lite !== gfxLow) setGfx(lite ? "low" : "high", true); }
function watchGfx(now) {
  if (gfx !== "auto") return;      // chosen by hand: it stays as it is, however slow
  if (!MAP.adventure || !inGame || document.hidden) { perf.t0 = 0; return; }
  if (!perf.t0) { perf.t0 = now + 5000; perf.n = perf.sum = perf.good = 0; perf.last = now; return; }
  const d = now - perf.last; perf.last = now; if (now < perf.t0 || d > 400) return; perf.n++; perf.sum += d; if (perf.n < 100) return;
  const avg = perf.sum / perf.n; perf.n = perf.sum = 0; perf.avg = avg;
  // a computer that cannot keep up (often because it got hot): an even 30 is smoother and cooler than an uneven 40
  if (!isTouch && fps === "auto" && !cool) { perf.hot = avg > 23 ? (perf.hot || 0) + (avg > 34 ? 2 : 1) : 0; if (perf.hot >= 3) { perf.hot = 0; setCool(true); pushFeed("❄️ കൂൾ മോഡ് (30 FPS) ഓണായി · Controls-ൽ മാറ്റാം"); return; } if (perf.hot) return; }
  if (cool) { if (avg > 40 && perf.level < LEVELS.length - 1) { setLevel(Math.max(2, perf.level + 1)); perf.good = 0; perf.up++; perf.t0 = now + 2500; } else if (avg < 35 && perf.level > 0 && ++perf.good > 14 * Math.max(1, perf.up)) { setLevel(perf.level - 1); perf.good = 0; perf.t0 = now + 2500; } return; }
  // a phone that saves battery draws 30 pictures a second whatever we do: then giving things up is no use
  if (perf.was) { const w = perf.was; perf.was = 0; if (avg > w * 0.94 && avg > 31.5 && avg < 35.5) { perf.lock = 1; setLevel(Math.max(0, perf.level - 1)); return; } } if (perf.lock && avg < 37) return; perf.lock = 0;
  if (avg > (isTouch ? 30 : 34) && perf.level < LEVELS.length - 1) { perf.was = avg; setLevel(perf.level + 1); perf.good = 0; perf.t0 = now + 2500; perf.up++; if (!perf.told && perf.level >= 1) { perf.told = true; pushFeed("⚙️ ഗ്രാഫിക്സ് ഫോണിനനുസരിച്ച് ക്രമീകരിച്ചു · Controls-ൽ മാറ്റാം"); } }
  else if (avg < 19 && perf.level > 0 && ++perf.good > 14 * perf.up) { setLevel(perf.level - 1); perf.good = 0; perf.t0 = now + 2500; }
}
// sun direction from the time of day (morning in the east, evening in the west), kept high enough for sane shadows
function placeSun(x, z) {
  const d = skyLook.sunDir;
  sun.position.set(x + d.x * 1100, d.y * 1100, z + d.z * 1100); sun.target.position.set(x, 0, z);
}

// Zombie Kerala happens at night: moonlight, dark fog and a lantern that follows you
const lantern = new THREE.PointLight("#ffc77a", 0, 520, 1.4);
scene.add(lantern);
let night = false;
function setNight(on) {
  if (on === night) return;
  night = on;
  hemi.color.set(on ? "#4a5a8a" : "#e8f6ff"); hemi.groundColor.set(on ? "#1a2414" : "#4f7f3c"); hemi.intensity = on ? 0.55 : 1.15;
  sun.color.set(on ? "#9fb4ff" : "#fff0d2"); sun.intensity = on ? 0.55 : 2.0;
  lantern.intensity = on ? 2.4 : 0;
  skyLook.sunVis = on ? 0 : 1; skyLook.cloud = on ? 0.3 : 0.42;
  if (on) { scene.background = new THREE.Color("#0b1630"); scene.fog.color.set("#0b1630"); scene.fog.near = 250; scene.fog.far = 1700; camera.far = 2000; camera.updateProjectionMatrix(); }
}
let ZB = null;

const lamCache = new Map();
const lambert = (color, extra = {}) => {
  const key = color + JSON.stringify(extra);
  let m = lamCache.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial({ color, ...extra }); m.userData.shared = true; lamCache.set(key, m); }
  return m;
};
const solids = []; // meshes the camera and aim ray collide with

function shadow(m, cast = true, recv = true) { m.castShadow = cast; m.receiveShadow = recv; return m; }

function canvasTex(cvs, repeat) {
  const t = new THREE.CanvasTexture(cvs);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

function makeTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }

const lateriteCv = makeTex(128, 128, (g, w, h) => {
  g.fillStyle = "#a9472c"; g.fillRect(0, 0, w, h);
  seed = 11;
  for (let i = 0; i < 300; i++) { g.fillStyle = srand() < 0.5 ? "rgba(60,20,10,0.35)" : "rgba(230,140,90,0.25)"; g.fillRect(srand() * w, srand() * h, 2 + srand() * 3, 2 + srand() * 3); }
  g.strokeStyle = "rgba(60,25,10,0.6)"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 64); g.lineTo(w, 64); g.moveTo(0, 127); g.lineTo(w, 127);
  g.moveTo(64, 0); g.lineTo(64, 64); g.moveTo(0, 64); g.lineTo(0, 128); g.stroke();
});
const plasterCv = makeTex(64, 128, (g, w, h) => {
  g.fillStyle = "#efe6d2"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#7a4a2a"; g.fillRect(0, h - 26, w, 26);   // wooden/laterite base band
  g.fillStyle = "#5b3420"; g.fillRect(0, 0, w, 8);         // wooden beam on top
});
const tileCv = makeTex(128, 128, (g, w, h) => {
  g.fillStyle = "#b4472e"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { g.fillStyle = "rgba(80,20,10,0.4)"; g.fillRect(0, y, w, 3); for (let x = (y / 16) % 2 ? 0 : 8; x < w; x += 16) { g.fillStyle = "rgba(255,170,120,0.18)"; g.fillRect(x, y + 3, 8, 13); } }
});

let MAP = SK.getMap(MapUI.selected());
let WORLD = MAP.world;
let worldGroup = null, builtMap = null;
const groundCv = document.createElement("canvas");

function disposeTree(o) {
  o.traverse((n) => {
    if (n.isInstancedMesh) n.dispose();
    if (n.geometry && !n.geometry.userData.shared) n.geometry.dispose();
    if (n.material) { const ms = Array.isArray(n.material) ? n.material : [n.material]; ms.forEach((m) => { if (m.userData.shared) return; if (m.map) m.map.dispose(); m.dispose(); }); }
  });
}

// one material per texture; the box UVs carry the tiling instead (so walls can be merged)
const sharedMat = {};
function tiledBox(w, h, d, ru, rv) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
  return g;
}

// ---- where grass tufts may grow: not on water, sand, roads, paths, rails, floors or inside buildings ----
let grassHash = null;
const GH = 500;
function buildGrassHash(map) {
  const h = new Map(), put = (it, x0, y0, x1, y1) => {
    for (let gx = Math.floor(x0 / GH); gx <= Math.floor(x1 / GH); gx++) for (let gy = Math.floor(y0 / GH); gy <= Math.floor(y1 / GH); gy++) {
      const k = gx * 100000 + gy; let l = h.get(k); if (!l) h.set(k, (l = [])); l.push(it);
    }
  };
  const rect = (r, pad = 12) => put({ r: [r.x - pad, r.y - pad, r.x + r.w + pad, r.y + r.h + pad] }, r.x - pad, r.y - pad, r.x + r.w + pad, r.y + r.h + pad);
  for (const r of map.roads || []) rect(r, 14);
  for (const r of map.rects || []) rect(r, r.kind === "bldg" ? 42 : r.kind === "home" ? 34 : 10);
  for (const f of map.floors || []) if (!f.pts) rect(f, 8);
  const line = (pts, rad) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1]; put({ s: [x1, y1, x2, y2, rad] }, Math.min(x1, x2) - rad, Math.min(y1, y2) - rad, Math.max(x1, x2) + rad, Math.max(y1, y2) + rad); } };
  for (const p of map.paths || []) line(p.pts, p.w / 2 + 10);
  for (const G of map.grounds || []) rect({ x: G.x - G.w / 2, y: G.y - G.h / 2, w: G.w, h: G.h }, 0);
  if (map.railway) line(map.railway, 110);
  for (const r of map.rivers || []) line(r.P.map((p) => [p.x, p.y]), Math.max(...r.P.map((p) => p.hw)) * 0.8 + 50);
  if (map.metro) for (const S of map.metro.stations) for (const e of [-1, 1]) for (const v of [-1, 1]) { const w = SK.mWld(S, e * 610, v * 298); rect({ x: w.x - 90, y: w.y - 90, w: 180, h: 180 }, 0); }
  for (const st of map.stations || []) rect({ x: st.x - (st.big ? 520 : 290), y: st.y - 770, w: st.big ? 1330 : 1100, h: 1540 }, 0);
  return h;
}
function grassOn() { return !!(MAP && MAP.adventure && !night && grassHash); }
function grassAllowed(x, z) {
  if (x < 0 || z < 0 || x > WORLD.w || z > WORLD.h) return false;
  if (MAP.coastX && x < MAP.coastX(z) + 200) return false;
  const zn = SK.zoneAt(MAP, x, z);
  if (zn && zn.type !== "land") return false;
  const l = grassHash.get(Math.floor(x / GH) * 100000 + Math.floor(z / GH));
  if (!l) return true;
  for (const it of l) {
    if (it.r) { if (x > it.r[0] && x < it.r[2] && z > it.r[1] && z < it.r[3]) return false; }
    else if (SK.segDist(x, z, it.s[0], it.s[1], it.s[2], it.s[3]) < it.s[4]) return false;
  }
  return true;
}

let builtKey = "";
function buildWorld(map, decoys = false) {
  builtKey = map.id + (decoys ? ":d" : "");
  if (!sharedMat.laterite) {
    sharedMat.laterite = surface(new THREE.MeshLambertMaterial(), "laterite", { size: 82, mode: "rep" });
    const pt = canvasTex(plasterCv, [1, 1]); pt.wrapT = THREE.ClampToEdgeWrapping;
    sharedMat.plaster = surface(new THREE.MeshLambertMaterial({ map: pt }), "plaster", { size: 120, k: 0.7, stain: 1 });
    sharedMat.laterite.userData.shared = sharedMat.plaster.userData.shared = true;
  }
  MAP = map; WORLD = map.world; builtMap = map.id;
  polFx = null;
  forgetWater();
  groundMats.clear();
  updateWeatherFx.snap = true;
  const gm = (m) => { m.userData.lite = gfxLow; groundMats.add(m); return m; };
  grassHash = map.adventure ? buildGrassHash(map) : null;
  if (worldGroup) { unsettleWorld(); scene.remove(worldGroup); disposeTree(worldGroup); }
  worldGroup = new THREE.Group();
  scene.add(worldGroup);
  solids.length = 0;
  const add = (o) => { worldGroup.add(o); return o; };

  // sky & fog per map
  const sky = new THREE.Color(map.theme.sky);
  scene.background = sky; scene.fog.color.copy(sky);
  scene.fog.near = map.theme.fog[0]; scene.fog.far = map.theme.fog[1];

  // ground
  const maxTex = Math.min(8192, renderer.capabilities.maxTextureSize || 4096);
  const gs = WORLD.h > 9000 ? Math.min(0.25, maxTex / Math.max(WORLD.w, WORLD.h)) : WORLD.h > 4000 ? 0.5 : 1;
  groundCv.width = Math.round(WORLD.w * gs); groundCv.height = Math.round(WORLD.h * gs);
  const gctx = groundCv.getContext("2d"); gctx.setTransform(gs, 0, 0, gs, 0, 0);
  MapDraw.drawGround(map, gctx, { treeShadows: true, light: gs < 1 });
  let ground;
  if (map.hills) {
    // hilly ground: a displaced grid, greener on slopes and rocky near the tops
    const cell = WORLD.h > 9000 ? Math.max(40, Math.round(Math.max(WORLD.w, WORLD.h) / 300)) : 20;
    const geo = new THREE.PlaneGeometry(WORLD.w, WORLD.h, Math.round(WORLD.w / cell), Math.round(WORLD.h / cell));
    geo.rotateX(-Math.PI / 2); geo.translate(WORLD.w / 2, 0, WORLD.h / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const X = pos.getX(i), Z = pos.getZ(i); let h = SK.heightAt(map, X, Z);
      // from afar the coarse sheet stays under the true ground, so roads and rivers aren't buried
      if (map.rivers) { h = SK.heightAt(map, X, Z, true); const top = h, c2 = cell * 0.4; for (const [a, b] of [[c2, 0], [-c2, 0], [0, c2], [0, -c2]]) h = Math.min(h, SK.heightAt(map, X + a, Z + b, true)); h = h > 600 ? h * 0.35 + top * 0.65 : h; pos.setY(i, h - 2.5); landTint(h, 0.4, 999, col, i * 3); continue; }
      pos.setY(i, h);
      const t = Math.min(1, h / 420);
      const rock = Math.max(0, (h - 300) / 160);
      col[i * 3] = 1 - t * 0.25 + rock * 0.2; col[i * 3 + 1] = 1 - t * 0.1; col[i * 3 + 2] = 1 - t * 0.3 + rock * 0.15;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    // the exact height of this (coarse) ground mesh at any point, so roads and grass sit on it
    {
      const nx = Math.round(WORLD.w / cell), nz = Math.round(WORLD.h / cell), cw = WORLD.w / nx, cz = WORLD.h / nz, Y = pos.array, X1 = nx + 1;
      world.groundY = (x, z) => {
        const fx0 = Math.min(nx - 1e-6, Math.max(0, x / cw)), fz0 = Math.min(nz - 1e-6, Math.max(0, z / cz));
        const ix = Math.floor(fx0), iz = Math.floor(fz0), fx = fx0 - ix, fz = fz0 - iz;
        const h = (i, j) => Y[((j) * X1 + i) * 3 + 1];
        const ha = h(ix, iz), hb = h(ix, iz + 1), hc = h(ix + 1, iz + 1), hd = h(ix + 1, iz);
        return fx + fz <= 1 ? ha + (hd - ha) * fx + (hb - ha) * fz : hc + (hb - hc) * (1 - fx) + (hd - hc) * (1 - fz);
      };
    }
    const gmat = gm(addGroundDetail(new THREE.MeshLambertMaterial({ map: canvasTex(groundCv), vertexColors: true }), renderer, isTouch));
    world.land = null;
    if (map.rivers) { world.land = createTerrain(map, SK, worldGroup, gmat, WORLD.w, WORLD.h); groundMats.add(world.land.mat); world.groundY = (x, z) => SK.heightAt(map, x, z); }
    ground = shadow(new THREE.Mesh(geo, gmat), false, true);
    ground.userData.noRay = true;
  } else {
    ground = shadow(new THREE.Mesh(new THREE.PlaneGeometry(WORLD.w, WORLD.h), gm(addGroundDetail(new THREE.MeshLambertMaterial({ map: canvasTex(groundCv) }), renderer, isTouch))), false, true);
    ground.rotation.x = -Math.PI / 2; ground.position.set(WORLD.w / 2, 0, WORLD.h / 2);
  }
  if (!map.hills) { world.groundY = () => 0; world.land = null; }
  add(ground); solids.push(ground);
  // real asphalt on the highway and roads (adventure; small maps keep their painted paths)
  if (map.adventure && map.paths) for (const r of buildRoadRibbons(map.paths, world.groundY, renderer)) add(r);
  const outer = add(new THREE.Mesh(map.rivers ? (() => { const a = WORLD.w / 2, b = WORLD.h / 2, s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * (a + 9000), y * (b + 9000)))); s.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => new THREE.Vector2(x * a, y * b)))); return new THREE.ShapeGeometry(s); })() : new THREE.PlaneGeometry(WORLD.w + 9000, WORLD.h + 9000), gm(addGroundDetail(new THREE.MeshLambertMaterial({ color: map.coastX ? "#4f8a3f" : map.theme.outer }), renderer, isTouch))));
  outer.rotation.x = -Math.PI / 2; outer.position.set(WORLD.w / 2, -1, WORLD.h / 2);
  miniCv.getContext("2d").drawImage(groundCv, 0, 0, 180, 120);

  // boundary wall
  const latMat = surface(new THREE.MeshLambertMaterial(), "laterite", { size: 82, mode: "rep" });
  const edge = [[WORLD.w / 2, -10, WORLD.w + 40, 20], [WORLD.w / 2, WORLD.h + 10, WORLD.w + 40, 20], [-10, WORLD.h / 2, 20, WORLD.h], [WORLD.w + 10, WORLD.h / 2, 20, WORLD.h]];
  for (const [x, z, w, d] of edge) { const m = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(w, 45, d), latMat))); m.position.set(x, 22, z); m.userData.big = true; solids.push(m); }

  // zones: water and rice
  const lakeMat = (rx, ry) => waterMaterial("#2f7d9c", { opacity: 0.88, rx, ry });
  world.waters = [];
  seed = 21;
  for (const z of map.zones) {
    if (z.type === "water" && z.shape !== "river") {
      let w;
      if (z.shape === "poly") {
        const sh = new THREE.Shape(z.pts.map(([x, y]) => new THREE.Vector2(x, -y)));
        // the sea: ShapeGeometry UVs are world units, so 1/90 gives ripples ~90 units across
        w = new THREE.Mesh(new THREE.ShapeGeometry(sh), waterMaterial("#1f6f93", { rx: 1 / 90, ry: 1 / 90, flow: [0.03, 0.012] }));
        w.position.y = 3; w.rotation.x = -Math.PI / 2; add(w); world.waters.push(w);
        continue;
      }
      if (z.shape === "ellipse") { w = new THREE.Mesh(new THREE.CircleGeometry(1, 48), lakeMat(z.rx / 45, z.ry / 45)); w.scale.set(z.rx, z.ry, 1); w.position.set(z.cx, 4, z.cy); }
      else { w = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.h), lakeMat(z.w / 90, z.h / 90)); w.position.set(z.x + z.w / 2, 4, z.y + z.h / 2); }
      w.rotation.x = -Math.PI / 2; add(w); world.waters.push(w);
      // lotus pads
      const n = z.shape === "ellipse" ? 10 : 24;
      for (let i = 0; i < n; i++) {
        const px = z.shape === "ellipse" ? z.cx + (srand() * 2 - 1) * z.rx * 0.6 : z.x + srand() * z.w;
        const pz = z.shape === "ellipse" ? z.cy + (srand() * 2 - 1) * z.ry * 0.5 : z.y + 20 + srand() * (z.h - 40);
        if (SK.zoneAt(map, px, pz) !== z) continue;
        const pad = add(new THREE.Mesh(new THREE.CircleGeometry(10, 12), lambert("#3f8f4a", { side: THREE.DoubleSide })));
        pad.rotation.x = -Math.PI / 2; pad.position.set(px, 5, pz);
        if (i % 3 === 0) { const f = add(new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), lambert("#f4a7c0"))); f.position.set(px, 9, pz); }
      }
    }
  }
  for (const z of map.zones) {
    if (z.type !== "bridge" || z.shape !== "rect" || !map.adventure) continue;
    const deck = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(z.w, 6, z.h), lambert("#7a5230"))));
    deck.position.set(z.x + z.w / 2, 8, z.y + z.h / 2);
  }
  const riceSpots = [], lateChunks = [];
  for (const z of map.zones) {
    if (z.type !== "paddy") continue;
    for (let zz = z.y + 18; zz < z.y + z.h - 10; zz += 22) for (let x = z.x + 16; x < z.x + z.w - 10; x += 20) {
      if (Math.abs(x - (z.x + z.w / 3)) < 12 || Math.abs(x - (z.x + 2 * z.w / 3)) < 12 || Math.abs(zz - (z.y + z.h / 2)) < 12) continue;
      riceSpots.push([x, zz]);
    }
  }
  if (riceSpots.length) {
    // rice plants in patches of the map, each drawn only when you're near (the paddy floor shows from afar)
    const riceGeo = new THREE.BufferGeometry(); { const P = [], U = [], N = [], I = []; for (let k = 0; k < 2; k++) { const a = k * 1.5, x = Math.cos(a) * 14, z = Math.sin(a) * 14, o = k * 4; P.push(-x, -1, -z, x, -1, z, x, 25, z, -x, 25, -z); U.push(0, 0.01, 1, 0.01, 1, 0.98, 0, 0.98); for (let j = 0; j < 4; j++) N.push(0, 1, 0); I.push(o, o + 1, o + 2, o, o + 2, o + 3); } riceGeo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); riceGeo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); riceGeo.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); riceGeo.setIndex(I); riceGeo.userData.shared = true; }
    const riceMat = leafMat("tuft", { sway: 2.2, color: "#eaffb4" });
    const SQ = 2000, buckets = new Map(), keep = isTouch ? 0.45 : 1;
    seed = 5;
    for (const sp of riceSpots) { if (srand() > keep) continue; const k = Math.floor(sp[0] / SQ) * 10000 + Math.floor(sp[1] / SQ); let b = buckets.get(k); if (!b) buckets.set(k, (b = [])); b.push(sp); }
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
    for (const list of buckets.values()) {
      const rice = new THREE.InstancedMesh(riceGeo, riceMat, list.length);
      let cx = 0, cz = 0;
      list.forEach(([x, z], i) => { e.set((srand() - 0.5) * 0.3, srand() * 3, (srand() - 0.5) * 0.3); q.setFromEuler(e); const s = (0.8 + srand() * 0.5) * (isTouch ? 1.25 : 1); sc.set(s, s, s); pos.set(x + srand() * 6, SK.heightAt(map, x, z), z + srand() * 6); mtx.compose(pos, q, sc); rice.setMatrixAt(i, mtx); cx += x; cz += z; });
      rice.computeBoundingSphere(); rice.userData.keep = true; add(rice);
      lateChunks.push({ mesh: rice, x: cx / list.length, z: cz / list.length, r: SQ * 0.75, lim: isTouch ? 1600 : 2800 });
    }
  }

  // solid objects
  const plaster = surface(new THREE.MeshLambertMaterial({ map: canvasTex(plasterCv) }), "plaster", { size: 120, k: 0.7, stain: 1 });
  const tileMat = surface(new THREE.MeshLambertMaterial({ flatShading: true }), "rooftile", { size: 96, mode: "rep", n: 1.3 });
  const wood = lambert("#6b4426");
  const H = { house: 120, laterite: 62, shop: 105, bench: 22, auto: 48, rail: 30, boat: 80, hedge: 42, crate: 40, stone: 52, rock: 90, temple: 70, lighthouse: 260, gopuram: 300 };
  for (const b of map.rects) {
    const h = map.adventure ? ({ laterite: 135, shop: 160, house: 150, stone: 130, temple: 140, cwall: 44 }[b.kind] || H[b.kind] || 60) : (H[b.kind] || 60);
    let mesh;
    if (b.kind === "ledpole") continue; // built with its LED board below
    if (b.kind === "tsr") continue;   // invisible solid: drawn by the Thrissur Round builder
    if (b.kind === "fwall") { const fw = buildFortWall(b, { laterite: sharedMat.laterite, tileMat }); add(fw.group); solids.push(fw.solid); continue; }
    if (b.kind === "kwall") { const tw = buildTempleWall(b, { laterite: sharedMat.laterite, tileMat }); add(tw.group); solids.push(tw.solid); continue; }
    if (b.kind === "bldg" || b.kind === "home") {
      const sb = buildStreetBuilding(b, { renderer, signs: map.signs || [], tileMat, laterite: sharedMat.laterite });
      add(sb.group); for (const m of sb.solids) solids.push(m);
      continue;
    }
    if (b.kind === "cwall") {
      // compound wall round a house plot: laterite with a white coping
      const wl = add(shadow(new THREE.Mesh(tiledBox(b.w, h, b.h, Math.max(b.w, b.h) / 64, 1), sharedMat.laterite))); wl.position.set(b.x + b.w / 2, h / 2, b.y + b.h / 2);
      const cap = add(new THREE.Mesh(new THREE.BoxGeometry(b.w + 4, 6, b.h + 4), lambert("#f1ead8"))); cap.position.set(b.x + b.w / 2, h + 3, b.y + b.h / 2);
      solids.push(wl);
      continue;
    }
    if (b.kind === "kinar") { const wl = add(buildWell()); wl.position.set(b.x + b.w / 2, 0, b.y + b.h / 2); continue; }
    if (b.kind === "house" && b.w >= 80 && b.h >= 80 && map.adventure) {
      // a whole house (not a wall piece): build it as a proper Kerala home
      const sb = buildStreetBuilding({ ...b, kind: "home", fl: 1, face: 1, col: "#f3e3b5" }, { renderer, signs: map.signs || [], tileMat, laterite: sharedMat.laterite });
      add(sb.group); for (const m of sb.solids) solids.push(m);
      continue;
    }
    if (b.kind === "house") {
      mesh = new THREE.Mesh(tiledBox(b.w, h, b.h, Math.max(1, Math.round(Math.max(b.w, b.h) / 60)), 1), sharedMat.plaster);
    } else if (b.kind === "laterite") {
      mesh = new THREE.Mesh(tiledBox(b.w, h, b.h, Math.max(b.w, b.h) / 64, h / 64), sharedMat.laterite);
    } else if (b.kind === "shop") {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), plaster);
      const roof = add(shadow(new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(b.w, b.h) / 2 + 30, 70, 4, 1), tileMat)));
      roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, b.h / b.w); roof.position.set(b.x + b.w / 2, h + 35, b.y + b.h / 2);
      if (b.sign) {
        const sign = makeTex(512, 160, (g, w, hh) => {
          g.fillStyle = "#fbf3df"; g.fillRect(0, 0, w, hh); g.strokeStyle = "#c9962b"; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, hh - 12);
          g.fillStyle = "#2b1d12"; g.textAlign = "center"; g.font = "700 60px 'Baloo Chettan 2', sans-serif"; g.fillText(b.sign[0], w / 2, 84, w - 36);
          g.font = "600 32px 'Baloo Chettan 2', sans-serif"; g.fillText(b.sign[1], w / 2, 132, w - 36);
        });
        const signMat = new THREE.MeshBasicMaterial({ map: canvasTex(sign) });
        for (const side of [1, -1]) {
          const s = add(new THREE.Mesh(new THREE.PlaneGeometry(Math.min(170, b.w - 20), 53), signMat));
          s.position.set(b.x + b.w / 2, h - 28, b.y + b.h / 2 + side * (b.h / 2 + 1)); if (side < 0) s.rotation.y = Math.PI;
        }
      }
    } else if (b.kind === "auto") { mesh = buildAuto(b); }
    else if (b.kind === "boat") { mesh = buildBoat(b); }
    else if (b.kind === "hedge") {
      const zt = SK.zoneAt(map, b.x + b.w / 2, b.y + b.h / 2); mesh = hedge(b, h, zt && zt.type === "tea");
    }
    else if (b.kind === "stone" && (map.props || []).some((q) => q.kind === "falls" && Math.abs(q.x - b.x - b.w / 2) < 300 && Math.abs(q.y - b.y) < 300)) continue;      // the cliff itself stands here
    else if (b.kind === "stone") { mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), lambert("#8b8f8a")); }
    else if (b.kind === "rock") { mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), lambert("#7b746b", { flatShading: true })); mesh.scale.set(b.w * 0.62, h * 0.7, b.h * 0.62); }
    else if (b.kind === "lighthouse") { mesh = buildLighthouse(b); }
    else if (b.kind === "gopuram") { mesh = buildGopuram(b); }
    else if (b.kind === "temple") {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), plaster);
      const roof = add(shadow(new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(b.w, b.h) / 2 + 20, 60, 4, 1), tileMat)));
      roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, b.h / b.w); roof.position.set(b.x + b.w / 2, h + 30, b.y + b.h / 2);
    }
    else if (b.kind === "crate") { mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), lambert("#9a6b3c")); }
    else { mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.h), wood); }
    if (b.kind === "lighthouse" || b.kind === "gopuram") mesh.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
    else if (b.kind !== "auto" && b.kind !== "boat") mesh.position.set(b.x + b.w / 2, h / 2, b.y + b.h / 2);
    shadow(mesh);
    add(mesh); solids.push(mesh);
  }
  const zooBeasts = [];
  if (map.sites) buildSites(map.sites, add, { renderer, tileMat, laterite: sharedMat.laterite, lite: isTouch, solids, beasts: zooBeasts });
  if (map.thrissur) buildThrissur(map.thrissur, add, { renderer, signs: map.signs || [], tileMat, laterite: sharedMat.laterite, lite: isTouch, shrines: map.shrines, solids, beasts: zooBeasts });
  // decorative props
  world.npcs = []; world.beasts = zooBeasts; world.fallsFx = []; world.seaWave = null; world.birds = [];
  for (const m of critterMeshes.values()) scene.remove(m); critterMeshes.clear();
  if (map.zoo) {
    for (const a of map.zoo.animals || []) {
      const m = buildZooAnimal(a.kind);
      m.position.set(a.x, 0, a.y); m.rotation.y = Math.random() * Math.PI * 2; m.userData.keep = true; m.traverse((o) => { o.userData.keep = true; });
      m.scale.setScalar(SK.PEOPLE); add(m); world.beasts.push(m);
    }
  }
  if (map.adventure) {
    for (let i = 0; i < 18; i++) {
      const b = buildBird("crow");
      b.userData.keep = true;
      add(b);
      world.birds.push({ mesh: b, ox: (Math.random() - 0.5) * 2600, oz: (Math.random() - 0.5) * 2600, h: 220 + Math.random() * 280, sp: 0.4 + Math.random() * 0.5, ph: Math.random() * 6.28 });
    }
  }
  for (const p of map.props || []) {
    if (p.kind === "pillar") { const m = add(shadow(new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 110, 10), wood))); m.position.set(p.x, 55, p.y); }
    if (p.kind === "thulasi") { const m = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(26, 30, 26), lambert("#c8a24a")))); m.position.set(p.x, 15, p.y); const l = add(new THREE.Mesh(new THREE.IcosahedronGeometry(10, 0), lambert("#3f9443"))); l.position.set(p.x, 38, p.y); }
    if (p.kind === "kuda") { const k = buildKuda(p.c); k.position.set(p.x, 0, p.y); add(k); }
    if (p.kind === "aana") { const e = buildAana(); e.position.set(p.x, 0, p.y); e.rotation.y = p.x < 1300 ? 0 : Math.PI; e.traverse((o) => { o.userData.keep = true; }); add(e); world.beasts.push(e); }
    if (p.kind === "flag") {
      const pole = add(new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 170, 8), lambert("#444"))); pole.position.set(p.x, 85, p.y);
      const fl = add(new THREE.Mesh(new THREE.PlaneGeometry(60, 36), lambert("#e07b2e", { side: THREE.DoubleSide }))); fl.position.set(p.x + 30, 150, p.y);
    }
    if (p.kind === "falls") {
      // Athirappilly: a wide, dark rock face with several white streams pouring into a pool, mist and forest on top
      const W = 760, HH = 640, FY0 = map.falls ? -70 : 0;       // twenty metres and more of water
      { const c = add(cliff(W, HH)); c.position.set(p.x, FY0, p.y); c.userData.keep = c.userData.fixY = true; }
      for (let k = 0; k < 9; k++) { if (map.falls) break; const t = add(buildMango({ x: p.x - W / 2 + (k / 8) * W + (srand() - 0.5) * 40, y: p.y - 150 - srand() * 60 }, 900 + k)); t.position.y = HH - 4; t.position.z = p.y - 130 - (k % 3) * 40; }
      if (!world.fallTex) {
        const c = makeTex(256, 512, (g, w, h) => {
          // long soft threads of water, thicker in the middle, wrapping top to bottom
          g.clearRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const u = (Math.random() + Math.random()) / 2, x = u * w, L = 60 + Math.random() * 260, y = Math.random() * h, a = (0.05 + Math.random() * 0.22) * (1 - Math.pow(Math.abs(u * 2 - 1), 3)); for (const o of [0, -h]) { const q = g.createLinearGradient(0, y + o, 0, y + o + L), v = 215 + Math.random() * 40; q.addColorStop(0, `rgba(${v},${v + 4},255,0)`); q.addColorStop(0.4, `rgba(${v},${v + 4},255,${a})`); q.addColorStop(1, `rgba(${v},${v + 4},255,0)`); g.fillStyle = q; g.fillRect(x, y + o, 0.8 + Math.random() * 3, L); } }
        });
        world.fallTex = canvasTex(c); world.fallTex.wrapS = world.fallTex.wrapT = THREE.RepeatWrapping;
      }
      const streams = [];
      for (const [ox, sw] of [[-W * 0.32, W * 0.2], [-W * 0.05, W * 0.26], [W * 0.27, W * 0.18]]) {
        const geo = stream(ox, sw, W, HH);
        const mtl = new THREE.MeshBasicMaterial({ map: world.fallTex.clone(), transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
        mtl.map.needsUpdate = true; mtl.map.repeat.set(1, 2.2);
        const st = add(new THREE.Mesh(geo, mtl)); st.position.set(p.x, FY0, p.y); st.userData.keep = st.userData.fixY = true; streams.push(st);
      }
      {
        const pool = add(new THREE.Mesh(new THREE.CircleGeometry(W * 0.55, 32), waterMaterial("#2b7a8c", { opacity: 0.9, rx: 6, ry: 6, flow: [0.05, 0.03] })));
        pool.rotation.x = -Math.PI / 2; pool.scale.set(1, 0.45, 1); pool.position.set(p.x, 3, p.y + 70); pool.visible = !map.falls;
      }
      const foam = add(mist(W)); foam.position.set(p.x, FY0 + 6, p.y + 14); foam.traverse((o) => { o.userData.keep = true; }); foam.userData.keep = foam.userData.fixY = true;
      world.fallsFx.push({ stream: streams[0], streams, foam, x: p.x, y: p.y });
    }
    if (p.kind === "cheenavala") add(buildNet(p));
    if (p.kind === "npc") {
      const n = add(buildPerson(p.o, p.c, false));
      n.position.set(p.x, 0, p.y); n.rotation.y = -p.a; if (map.adventure) n.scale.setScalar(SK.PEOPLE);
      if (p.role) { n.userData.keep = true; world.npcs.push({ mesh: n, role: p.role, x: p.x, y: p.y, a: p.a }); }
    }
    if (p.kind === "steps") for (let i = 0; i < 4; i++) { const st = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(p.w - i * 14, 6, 12), latMat))); st.position.set(p.x, 3 + (3 - i) * 4, p.y - 12 + i * 11); }
  }
  // Walk-in 3D Chayakkadas: roof on pillars, tea counter, samovar kettle, snack jars, hanging bananas
  for (const c of map.chayakkadas || []) {
    const cx = c.x + c.w / 2, cz = c.y + c.h / 2;
    const roof = add(shadow(new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(c.w, c.h) / 2 + 28, 64, 4, 1), tileMat)));
    roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, c.h / c.w); roof.position.set(cx, 128, cz);
    for (const [px, pz] of [[c.x + 8, c.y + 8], [c.x + c.w - 8, c.y + 8]]) {
      const p = add(new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 100, 8), wood)); p.position.set(px, 50, pz);
    }
    const counter = add(new THREE.Mesh(new THREE.BoxGeometry(c.w - 40, 32, 22), wood)); counter.position.set(cx, 16, c.y + c.h - 46);
    const samovar = add(new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 24, 12), lambert("#c88a32"))); samovar.position.set(cx - 26, 44, c.y + c.h - 46);
    const jar1 = add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 16, 10), lambert("#f2b632"))); jar1.position.set(cx + 16, 40, c.y + c.h - 46);
    const jar2 = add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 14, 10), lambert("#d97b28"))); jar2.position.set(cx + 30, 39, c.y + c.h - 46);
    const bananas = add(new THREE.Mesh(new THREE.ConeGeometry(7, 22, 6), lambert("#e8c838"))); bananas.position.set(c.x + 26, 78, c.y + 12);
    const sg = makeTex(512, 160, (g, w, hh) => {
      g.fillStyle = "#fbf3df"; g.fillRect(0, 0, w, hh); g.strokeStyle = "#c9962b"; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, hh - 12);
      g.fillStyle = "#2b1d12"; g.textAlign = "center"; g.font = "700 58px 'Baloo Chettan 2', sans-serif"; g.fillText("Chayakkada", w / 2, 82);
      g.font = "600 34px 'Baloo Chettan 2', sans-serif"; g.fillText("ചായക്കട · Tea & Snacks", w / 2, 130);
    });
    const sign = add(new THREE.Mesh(new THREE.PlaneGeometry(110, 35), new THREE.MeshBasicMaterial({ map: canvasTex(sg) })));
    sign.position.set(cx, 98, c.y + 2); sign.rotation.y = Math.PI;
  }
  // the airports, full size, with airliners coming and going
  world.airports = (map.airports || []).map((ap) => buildAirport(ap, add, { dyn: (m) => { m.userData.keep = true; return add(m); }, car: (c) => buildVehicle("car", c, true), palm: () => buildCoconut({ x: 0, y: 0, r: 12 }, 5, false) }));
  // adventure: job signs, airport banners and the giant LED leaderboards
  for (const j of map.jobs || []) { const sg = add(buildJobSign(j)); if (map.adventure) sg.scale.setScalar(0.74); sg.position.set(j.x, 0, j.y - 34); }
  for (const pm of map.pumps || []) {
    const roof = add(shadow(new THREE.Mesh(new THREE.BoxGeometry(110, 12, 80), lambert("#d62839")))); roof.position.set(pm.x, 76, pm.y);
    const band = add(new THREE.Mesh(new THREE.BoxGeometry(112, 5, 82), lambert("#f2c12e"))); band.position.set(pm.x, 72, pm.y);
    for (const [ox, oz] of [[-42, -30], [42, -30], [-42, 30], [42, 30]]) { const p = add(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 72, 8), lambert("#eee"))); p.position.set(pm.x + ox, 36, pm.y + oz); }
    for (const ox of [-20, 20]) { const d = add(new THREE.Mesh(new THREE.BoxGeometry(14, 34, 14), lambert("#2a4fa8"))); d.position.set(pm.x + ox, 17, pm.y); }
  }
  world.rail = null; world.rivers = null; world.landed = false; world.stations = world.metro = null; map.floorAt = map.adventure ? (p) => SK.floorAt(map, p) : null;
  if (map.railway && map.railway.length > 1) {
    // the track: gravel bed, two steel rails and sleepers. Built straight into a few merged meshes
    // (one per ~20 segments) so the 600-odd segments cost a handful of draw calls and stay cullable.
    const bedM = lambert("#6b5d4f"), railM = lambert("#b8c2c8"), sleeperM = lambert("#4a3a2c");
    const tmp = new THREE.Object3D(), geoAt = (geo, x, y, z, ry) => { tmp.position.set(x, y, z); tmp.rotation.set(0, ry, 0); tmp.updateMatrix(); return geo.applyMatrix4(tmp.matrix); };
    let parts = { bed: [], rail: [], sl: [] };
    const flush = () => {
      for (const [k, m] of [["bed", bedM], ["rail", railM], ["sl", sleeperM]]) {
        if (!parts[k].length) continue;
        const merged = mergeGeometries(parts[k].map((g) => (g.index ? g.toNonIndexed() : g)), false);
        parts[k].forEach((g) => g.dispose());
        const mesh = new THREE.Mesh(merged, m); mesh.receiveShadow = true; mesh.userData.keep = true; mesh.matrixAutoUpdate = false; add(mesh);
      }
      parts = { bed: [], rail: [], sl: [] };
    };
    for (let i = 0; i < map.railway.length - 1; i++) {
      const [x0, y0] = map.railway[i], [x1, y1] = map.railway[i + 1];
      const L = Math.hypot(x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, ang = -Math.atan2(y1 - y0, x1 - x0);
      const nx = -(y1 - y0) / L, ny = (x1 - x0) / L, gy = SK.heightAt(map, mx, my), TR = SK.RAIL.TR;
      parts.bed.push(geoAt(new THREE.BoxGeometry(L + 6, 6, 206), mx, gy + 2, my, ang));
      for (const t of [-TR, TR]) for (const off of [-23, 23]) parts.rail.push(geoAt(new THREE.BoxGeometry(L + 4, 5, 3.4), mx + nx * (t + off), gy + 9, my + ny * (t + off), ang));
      for (const t of [-TR, TR]) for (let k = 0; k < (isTouch ? 4 : 7); k++) { const u = (k + 0.5) / (isTouch ? 4 : 7); parts.sl.push(geoAt(new THREE.BoxGeometry(9, 3, 78), x0 + (x1 - x0) * u + nx * t, gy + 5.6, y0 + (y1 - y0) * u + ny * t, ang)); }
      if (i % 20 === 19) flush();
    }
    flush();
    const dyn = (m) => { m.userData.keep = true; return add(m); };
    world.stations = (map.stations || []).map((st, k) => buildStation(st, k, { add, dyn, SK, tileMat, gy: SK.heightAt(map, st.x, st.y), rake: (q) => buildRailTrain(q, true), vehicle: (v, q) => buildVehicle(v, ["#e8c21c", "#1f7a45", "#e8c21c", "#e8c21c", "#d9dde0"][q % 5], true) }));
    world.metro = map.metro ? buildMetro(map, { add, dyn, SK }) : null;
    world.rail = createTrains(map, SK, worldGroup);
    world.rivers = map.rivers ? buildRivers(map, { add: (m) => { m.userData.fixY = true; return add(m); }, dyn: (m) => { m.userData.fixY = true; return dyn(m); }, SK }) : null; world.woods = new Map();
    world.gates = map.crossings ? buildGates(map, { add: (m) => { m.userData.fixY = true; return add(m); }, dyn: (m) => { m.userData.fixY = true; return dyn(m); } }) : null;
    if (map.flyovers) buildFlyovers(map, { add: (m) => { m.userData.fixY = true; return add(m); }, SK, ribbons: (p, g) => buildRoadRibbons(p, g, renderer) });
  }
  world.welcome = null;
  if (map.welcome) { const wb = buildWelcome(map.welcome, { laterite: sharedMat.laterite, tileMat, gy: SK.heightAt(map, map.welcome.x, map.welcome.y) }); wb.group.traverse((o) => { o.userData.keep = true; }); add(wb.group); world.welcome = wb; }
  for (const G of map.grounds || []) add(buildGround(G, { tileMat, gy: SK.heightAt(map, G.x, G.y) }));
  for (const c of map.chairs || []) add(buildChair(c, SK.heightAt(map, c.x, c.y)));
  world.plotBoards = new Map();
  for (const pl of map.plots || []) {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const bd = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(64, 32), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    face.position.y = 62; bd.add(face);
    for (const sx of [-26, 26]) { const post = new THREE.Mesh(new THREE.BoxGeometry(3, 60, 3), lambert("#4a3a2c")); post.position.set(sx, 30, 0); bd.add(post); }
    const [gx, gz] = pl.gate, out = pl.gs === "N" ? [0, -1] : pl.gs === "S" ? [0, 1] : pl.gs === "W" ? [-1, 0] : [1, 0];
    bd.position.set(gx + out[0] * 26 + (out[1] ? 52 : 0), SK.heightAt(map, gx, gz), gz + out[1] * 26 + (out[0] ? 52 : 0));
    bd.rotation.y = out[0] ? Math.PI / 2 : 0;
    bd.traverse((o) => { o.userData.keep = true; }); add(bd);
    world.plotBoards.set(pl.id, { cv, tex, g: bd });
  }
  if (map.plots) setTimeout(() => { for (const pl of map.plots) drawPlotBoard(pl.id); loadPlots(); }, 0);
  world.gunshops = [];
  for (const gs of map.gunshops || []) {
    const b = buildGunShop({ ...gs, rackGuns: ["pistol", "smg", "shotgun", "rifle", "sniper"] }, { gy: SK.heightAt(map, gs.x, gs.y) });
    b.group.traverse((o) => { o.userData.keep = true; }); add(b.group);
    world.gunshops.push({ ...gs, st: b.state });
  }
  if (!world.gpsBeam) {
    const gb = new THREE.Group();
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 1400, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#00e5ff", transparent: true, opacity: 0.35, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    bm.position.y = 700; gb.add(bm); gb.visible = false; scene.add(gb); world.gpsBeam = gb;
  }
  for (const pt of map.portals || []) {
    const ring = add(new THREE.Mesh(new THREE.RingGeometry(pt.r - 12, pt.r, 40), new THREE.MeshBasicMaterial({ color: pt.color, side: THREE.DoubleSide })));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pt.x, 2.5, pt.y);
    const disc = add(new THREE.Mesh(new THREE.CircleGeometry(pt.r - 12, 40), new THREE.MeshBasicMaterial({ color: pt.color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })));
    disc.rotation.x = -Math.PI / 2; disc.position.set(pt.x, 2, pt.y);
    const sp = add(textSprite([[`${pt.emoji} ${pt.name}`, 30, "#ffffff"], [`${pt.ml} · Press E to Join`, 22, "#ffe066"]], 440, 104));
    sp.scale.set(250, 60, 1); sp.position.set(pt.x, 125, pt.y);
  }
  if (map.jail && map.jail.hq) buildPoliceStation(map.jail, add, { lite: isTouch, y: SK.heightAt(map, map.jail.gate[0] + 300, map.jail.gate[1]) });
  world.leds = [];
  for (const l of map.leds || []) { const t = add(buildLedTower()); t.position.set(l.x, 0, l.y); world.leds.push(t); }
  // hide & seek: the real objects hiders blend in with
  if (decoys) for (const d of map.decoys || []) { const o = buildProp(d.kind); o.position.set(d.x, 0, d.y); o.rotation.y = d.a; add(o); }
  if (map.police) polFx = buildPoliceFx(map, add);
  // trees
  map.trees.forEach((t, i) => add(t.kind === "mango" ? buildMango(t, i) : t.kind === "jack" ? buildJack(t, i) : t.kind === "palm" ? buildPalm(t, i) : t.kind === "euca" ? buildEuca(t, i) : buildCoconut(t, i)));
  // scenery outside the walls
  seed = 99;
  const outside = map.id === "munnar" ? buildEuca : buildCoconut;
  for (let i = 0; i < (map.adventure ? 0 : 70); i++) {
    const side = i % 4, t = srand();
    const x = side < 2 ? t * WORLD.w : side === 2 ? -80 - srand() * 400 : WORLD.w + 80 + srand() * 400;
    const z = side >= 2 ? t * WORLD.h : side === 0 ? -80 - srand() * 400 : WORLD.h + 80 + srand() * 400;
    add(outside({ x, y: z, r: 15 }, i + 100, false));
  }
  ground.userData.keep = true; outer.userData.keep = true; ground.userData.big = true;
  // sit everything on the hills
  if (map.hills) for (const c of worldGroup.children) {
    if (c === ground || c === outer || c.isInstancedMesh || world.waters.includes(c) || c.userData.road || c.userData.fixY) continue;
    c.position.y += SK.heightAt(map, c.position.x, c.position.z);
  }
  bakeStatic(worldGroup, map.adventure ? 1800 : CHUNK);
  world.chunks.push(...lateChunks);
  if (map.groves && map.groves.length) buildGroves(map, add);
  if (map.flyovers) medians(map, SK, getFoliage(), add, world.chunks);
  if (map.adventure && map.paths && map.paths[0]) buildPoles(map.paths[0], add);
  // big map on a phone: render at native-ish resolution to keep the frame rate up
  perf.level = 0; perf.see = perf.res = 1; perf.t0 = perf.was = perf.lock = 0; renderer.setPixelRatio(baseRatio());
  renderer.shadowMap.enabled = !isTouch;
  // nothing beyond the fog needs drawing (adventure draws further for the LED boards; far chunks are hidden by distance)
  camera.far = map.adventure ? 16000 : map.theme.fog[1] + 300; camera.updateProjectionMatrix();
  world.cullAt = 0; world.sweepAt = 0; world.texs = null; world.cells = null; world.loose = []; if (map.adventure) settleWorld();
}

// Thousands of extra coconut palms, drawn as instanced meshes in 3000-unit squares
// (2 draw calls per square) and hidden past a distance (closer on phones).
function buildGroves(map, add) {
  const F = getFoliage();
  if (!F.groveCrown) {
    const parts = [];
    for (let k = 0; k < (isTouch ? 10 : 14); k++) {
      const g = F.frond.clone(); const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, (k / (isTouch ? 10 : 14)) * Math.PI * 2 + (k % 2) * 0.2, k % 3 === 0 ? 0.35 : k % 3 === 1 ? 0.05 : -0.25, "YXZ"));
      g.applyMatrix4(m); parts.push(g);
    }
    F.groveCrown = mergeGeometries(parts, false); F.groveCrown.userData.shared = true;
    const t = new THREE.CylinderGeometry(6.5, 11, 1, 7, 1, true); t.translate(0, 0.5, 0); t.userData.shared = true; F.groveTrunk = t;
  }
  const SQ = 3000, buckets = new Map();
  for (const p of map.groves) { const k = Math.floor(p[0] / SQ) * 1000 + Math.floor(p[1] / SQ); let b = buckets.get(k); if (!b) buckets.set(k, (b = [])); b.push(p); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), top = new THREE.Vector3(), col = new THREE.Color();
  const lim = isTouch ? 3800 : 6800;
  for (const list of buckets.values()) {
    const trunks = new THREE.InstancedMesh(F.groveTrunk, F.ring, list.length);
    const crowns = new THREE.InstancedMesh(F.groveCrown, F.frondMat, list.length);
    let cx = 0, cz = 0;
    list.forEach(([x, z], i) => {
      seed = (x * 7 + z * 13) % 99991;
      const h = 220 + srand() * 90, lean = (srand() - 0.5) * 0.22, ld = srand() * Math.PI * 2, gy = world.groundY ? world.groundY(x, z) : 0;
      e.set(Math.cos(ld) * lean, srand() * Math.PI * 2, Math.sin(ld) * lean); q.setFromEuler(e);
      pos.set(x, gy, z); sc.set(1, h, 1); m4.compose(pos, q, sc); trunks.setMatrixAt(i, m4);
      top.set(0, h, 0).applyQuaternion(q).add(pos);
      const s2 = 0.85 + srand() * 0.3; sc.set(s2, s2, s2); m4.compose(top, q, sc); crowns.setMatrixAt(i, m4);
      col.setHSL(0.27 + srand() * 0.05, 0.35 + srand() * 0.25, 0.42 + srand() * 0.16); col.setHSL(0.2 + srand() * 0.08, 0.25 * srand(), 0.78 + srand() * 0.2); crowns.setColorAt(i, col);
      cx += x; cz += z;
    });
    cx /= list.length; cz /= list.length;
    for (const im of [trunks, crowns]) {
      im.castShadow = !isTouch; im.receiveShadow = true;
      im.computeBoundingSphere(); add(im);
      world.chunks.push({ mesh: im, x: cx, z: cz, r: SQ * 0.75, lim });
    }
    crowns.customDepthMaterial = F.frondMat.userData.depthMat || (F.frondMat.userData.depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: F.frondMat.map, alphaTest: F.frondMat.alphaTest }));
  }
}

const lampHeadGeo = (() => { const g = new THREE.BoxGeometry(18, 5, 9); g.userData.shared = true; return g; })();
const lampPoolGeo = (() => { const g = new THREE.CircleGeometry(70, 20); g.rotateX(-Math.PI / 2); g.userData.shared = true; return g; })();
const lampMats = {
  head: new THREE.MeshBasicMaterial({ color: "#8f8b82" }),
  pool: new THREE.MeshBasicMaterial({ color: "#ffcf7a", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }),
};
lampMats.head.userData.shared = lampMats.pool.userData.shared = true;
let lampGlow = 0;
function setLampGlow(v) {
  lampGlow = v;
  lampMats.head.color.set("#8f8b82").lerp(new THREE.Color("#fff1c4"), v);
  lampMats.pool.opacity = v * 0.32;
  setTownNight(v);
}
// KSEB electric posts with sagging wires along the highway (instanced posts, merged wires per area)
function buildPoles(path, add) {
  const P = path.pts, SPAN = 380, side = 1, off = path.w / 2 + 12;
  const posts = [];
  let acc = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[i + 1], L = Math.hypot(x2 - x1, y2 - y1);
    while (acc <= L) {
      const t = acc / L, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t, nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
      posts.push([x + nx * off * side, y + ny * off * side, Math.atan2(y2 - y1, x2 - x1)]);
      acc += SPAN;
    }
    acc -= L;
  }
  const postGeo = new THREE.BoxGeometry(7, 270, 9); postGeo.translate(0, 135, 0);
  const armGeo = new THREE.BoxGeometry(5, 5, 60); armGeo.translate(0, 250, 0);
  const geo = mergeGeometries([postGeo, armGeo], false); geo.userData.shared = true;
  const SQ = 3000, buckets = new Map();
  posts.forEach((p, i) => { const k = Math.floor(p[0] / SQ) * 1000 + Math.floor(p[1] / SQ); let b = buckets.get(k); if (!b) buckets.set(k, (b = [])); b.push(i); });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  const wireMat = new THREE.LineBasicMaterial({ color: "#222222" });
  const gy = (x, z) => (world.groundY ? world.groundY(x, z) : 0);
  for (const idx of buckets.values()) {
    const im = new THREE.InstancedMesh(geo, lambert("#b7b2a6"), idx.length);
    const lp = [];
    let cx = 0, cz = 0;
    idx.forEach((pi, n) => {
      const [x, z, a] = posts[pi];
      e.set(0, -a, 0); q.setFromEuler(e); pos.set(x, gy(x, z), z); m4.compose(pos, q, one); im.setMatrixAt(n, m4);
      cx += x; cz += z;
      const nxt = posts[pi + 1]; if (!nxt) return;
      // three wires, each sagging in the middle of the span
      for (const wz of [-26, 0, 26]) {
        const ax = x + Math.sin(a) * -wz, az = z + Math.cos(a) * wz, bx = nxt[0] + Math.sin(nxt[2]) * -wz, bz = nxt[1] + Math.cos(nxt[2]) * wz;
        const ya = gy(x, z) + 250, yb = gy(nxt[0], nxt[1]) + 250;
        let px = ax, py = ya, pz = az;
        for (let k = 1; k <= 4; k++) { const t = k / 4, qx = ax + (bx - ax) * t, qz = az + (bz - az) * t, qy = ya + (yb - ya) * t - Math.sin(t * Math.PI) * 22; lp.push(px, py, pz, qx, qy, qz); px = qx; py = qy; pz = qz; }
      }
    });
    cx /= idx.length; cz /= idx.length;
    im.castShadow = !isTouch; im.computeBoundingSphere(); add(im);
    // street lamp on every post: a lamp head that glows at night and a pool of light on the road
    {
      const heads = new THREE.InstancedMesh(lampHeadGeo, lampMats.head, idx.length), pools = new THREE.InstancedMesh(lampPoolGeo, lampMats.pool, idx.length);
      idx.forEach((pi, n) => {
        const [x, z, a] = posts[pi], nx = -Math.sin(-a), nz = Math.cos(-a);
        // the arm points across the road (towards -side); lamp at its end
        const lx = x - Math.cos(a + Math.PI / 2) * 28, lz = z - Math.sin(a + Math.PI / 2) * 28;
        e.set(0, -a, 0); q.setFromEuler(e); pos.set(lx, gy(lx, lz) + 246, lz); m4.compose(pos, q, one); heads.setMatrixAt(n, m4);
        const px = x - Math.cos(a + Math.PI / 2) * 50, pz = z - Math.sin(a + Math.PI / 2) * 50;
        pos.set(px, gy(px, pz) + 2.2, pz); m4.compose(pos, q, one); pools.setMatrixAt(n, m4);
        void nx; void nz;
      });
      heads.computeBoundingSphere(); pools.computeBoundingSphere(); pools.renderOrder = 2;
      add(heads); add(pools);
      const lim2 = isTouch ? 2600 : 4500;
      world.chunks.push({ mesh: heads, x: posts[idx[0]][0], z: posts[idx[0]][1], r: SQ, lim: lim2 }, { mesh: pools, x: posts[idx[0]][0], z: posts[idx[0]][1], r: SQ, lim: lim2 });
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3)); lg.computeBoundingSphere();
    const wires = new THREE.LineSegments(lg, wireMat); add(wires);
    const lim = isTouch ? 2600 : 4500;
    world.chunks.push({ mesh: im, x: cx, z: cz, r: SQ * 0.75, lim }, { mesh: wires, x: cx, z: cz, r: SQ * 0.75, lim });
  }
}

// Merge all static scenery into a few big meshes per area (chunk) and material.
// Thousands of small draw calls become a few dozen, and far chunks get culled.
const CHUNK = 1000;
const vcMats = new Map();
function vcMaterial(m) {
  const k = `${m.flatShading ? 1 : 0}|${m.side}`;
  if (!vcMats.has(k)) vcMats.set(k, surface(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: m.flatShading, side: m.side }), "plaster", { size: 130, k: 0.6, n: 0.6, stain: 1 }));
  return vcMats.get(k);
}
function bakeStatic(group, size = CHUNK) {
  group.updateMatrixWorld(true);
  world.chunks = [];
  const buckets = new Map(), remove = [];
  const pos = new THREE.Vector3();
  // anything inside a group marked "keep" (moving things like trains) stays live too
  group.traverse((o) => { if (o.userData.keep && !o.isMesh) o.traverse((c) => { c.userData.keep = true; }); });
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep) return;
    const m = o.material;
    if (Array.isArray(m) || m.transparent || m.wireframe) return;
    o.getWorldPosition(pos);
    // plain coloured Lambert surfaces share one vertex-coloured material, so a chunk needs only a few draw calls
    const plain = m.isMeshLambertMaterial && !m.map && !m.userData.surf && !m.vertexColors && !m.emissiveMap && m.emissive.getHex() === 0;
    const cell = `${Math.floor(pos.x / size)},${Math.floor(pos.z / size)}`;
    if (!plain && m.isMeshLambertMaterial && m.map && !m.alphaTest && !m.userData.surf) surface(m, "plaster", { size: 130, k: 0.45, n: 0.5, stain: 1 });
    const key = plain ? `${cell}|vc${m.flatShading ? "f" : ""}${m.side}|${o.castShadow ? 1 : 0}` : `${cell}|${m.uuid}|${o.castShadow ? 1 : 0}`;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k) && !(k === "color" && m.vertexColors)) g.deleteAttribute(k);
    if (m.vertexColors && !g.attributes.color) g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (plain) {
      const n = g.attributes.position.count, col = new Float32Array(n * 3), c = m.color;
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    }
    g.applyMatrix4(o.matrixWorld);
    if (!buckets.has(key)) buckets.set(key, { mat: plain ? vcMaterial(m) : m, cast: o.castShadow, geos: [] });
    buckets.get(key).geos.push(g);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    // cut-out leaves cast leaf-shaped shadows, not rectangles
    if (b.mat.alphaTest && b.mat.map) mesh.customDepthMaterial = b.mat.userData.depthMat || (b.mat.userData.depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: b.mat.map, alphaTest: b.mat.alphaTest }));
    group.add(mesh);
    world.chunks.push({ mesh, x: merged.boundingSphere.center.x, z: merged.boundingSphere.center.z, r: merged.boundingSphere.radius });
  }
}

// solids near the player, for the camera and aim rays (refreshed a few times a second)
let nearSolids = [], nearAt = 0;
function solidsNear(x, y) {
  const now = performance.now();
  if (now - nearAt > 300) {
    nearAt = now;
    const p = new THREE.Vector3();
    nearSolids = solids.filter((m) => {
      if (m.userData.noRay) return false;
      if (m.userData.big) return true;
      p.setFromMatrixPosition(m.matrixWorld); // removed from the scene after merging, so read the saved matrix
      return Math.abs(p.x - x) < 1300 && Math.abs(p.z - y) < 1300;
    });
  }
  return nearSolids;
}

function buildLighthouse(b) {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const seg = shadow(new THREE.Mesh(new THREE.CylinderGeometry(b.w / 2 - i * 1.6, b.w / 2 - i * 1.6 + 1.6, 38, 16), lambert(i % 2 ? "#f4f1e6" : "#c8372d")));
    seg.position.y = 19 + i * 38; g.add(seg);
  }
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(b.w / 2 + 4, b.w / 2, 6, 16), lambert("#333")); deck.position.y = 232; g.add(deck);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 18, 12), new THREE.MeshBasicMaterial({ color: "#fff3a0" })); lamp.position.y = 245; g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(14, 16, 12), lambert("#c8372d")); cap.position.y = 262; g.add(cap);
  return g;
}
function buildGopuram(b) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const k = 1 - i * 0.1, h = i === 0 ? 70 : 34;
    const t = shadow(new THREE.Mesh(new THREE.BoxGeometry(b.w * k, h, b.h * k), lambert(i % 2 ? "#e3d3ad" : "#d2bf92")));
    t.position.y = i === 0 ? 35 : 70 + (i - 1) * 34 + 17; g.add(t);
    if (i > 0) { const ledge = new THREE.Mesh(new THREE.BoxGeometry(b.w * k + 8, 4, b.h * k + 8), lambert("#b89c62")); ledge.position.y = 70 + (i - 1) * 34; g.add(ledge); }
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(b.w * 0.18, b.w * 0.3, 20, 4, 1), lambert("#c9962b")); top.position.y = 284; top.rotation.y = Math.PI / 4; g.add(top);
  for (let i = -2; i <= 2; i++) { const kal = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), lambert("#e0b23a")); kal.position.set(i * 14, 300, 0); g.add(kal); }
  const door = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.3, 50, b.h + 2), lambert("#3a2414")); door.position.y = 25; g.add(door);
  return g;
}
const kudaCols = ["#e63946", "#f4c430", "#2a9d8f", "#8338ec", "#ff006e"];
function buildKuda(c) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 100, 6), lambert("#5b3420")); pole.position.y = 50; g.add(pole);
  const top = shadow(new THREE.Mesh(new THREE.ConeGeometry(26, 26, 16), lambert(kudaCols[c % 5]))); top.position.y = 108; g.add(top);
  const fr = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 8, 16, 1, true), lambert("#e0b23a", { side: THREE.DoubleSide })); fr.position.y = 92; g.add(fr);
  return g;
}
function buildAana() {
  // festival elephant in full Pooram dress
  const e = compactModel(buildElephant({ dressed: true }));
  e.scale.setScalar(0.8);
  return e;
}
function buildAanaOld() {
  // festival elephant statue with a golden nettipattam
  const g = new THREE.Group(), grey = lambert("#5d5a57");
  const body = shadow(new THREE.Mesh(new THREE.SphereGeometry(30, 14, 10), grey)); body.scale.set(1.5, 1, 1); body.position.y = 62; g.add(body);
  for (const [x, z] of [[-26, -14], [-26, 14], [24, -14], [24, 14]]) { const l = shadow(new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 46, 8), grey)); l.position.set(x, 23, z); g.add(l); }
  const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(20, 12, 10), grey)); head.position.set(48, 76, 0); g.add(head);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 50, 8), grey); trunk.position.set(62, 50, 0); trunk.rotation.z = 0.25; g.add(trunk);
  for (const z of [-18, 18]) { const ear = new THREE.Mesh(new THREE.CircleGeometry(16, 12), lambert("#6b6763", { side: THREE.DoubleSide })); ear.position.set(42, 78, z); ear.rotation.y = Math.PI / 2; g.add(ear); }
  const nett = new THREE.Mesh(new THREE.PlaneGeometry(26, 34), lambert("#e0b23a", { side: THREE.DoubleSide })); nett.position.set(66, 80, 0); nett.rotation.y = Math.PI / 2; g.add(nett);
  const kuda = buildKuda(0); kuda.position.set(0, 80, 0); kuda.scale.setScalar(0.8); g.add(kuda);
  return g;
}
function buildNet(p) {
  // cheenavala (Chinese fishing net): a teak cantilever on a shore platform, the square net hanging
  // from four spars over the water, and stones on ropes at the back as the counterweight
  const g = new THREE.Group(), wood = lambert("#6b4a2a"), dark = lambert("#4a3220"), rope = new THREE.LineBasicMaterial({ color: "#d9c9a0" });
  const deck = shadow(new THREE.Mesh(new THREE.BoxGeometry(70, 10, 60), dark)); deck.position.set(30, 18, 0); g.add(deck);
  for (const [x, z] of [[0, -26], [0, 26], [60, -26], [60, 26]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 24, 6), dark); leg.position.set(x, 8, z); g.add(leg); }
  // the main boom: two long poles from the pivot reaching out and up over the water (-x)
  const pivot = new THREE.Group(); pivot.position.set(10, 28, 0); pivot.rotation.z = -0.42; g.add(pivot);
  for (const z of [-10, 10]) { const pole = shadow(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 230, 8), wood)); pole.rotation.z = Math.PI / 2; pole.position.set(-90, 0, z); pivot.add(pole); }
  const tip = new THREE.Group(); tip.position.set(-200, 0, 0); pivot.add(tip);
  // four spars spreading from the tip, the net hanging below them
  const S = 80;
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const len = Math.hypot(S, S) * 0.75;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, len, 6), wood);
    sp.position.set(dx * S * 0.35, -26, dz * S * 0.35); sp.rotation.set(dz * 0.95, 0, dx * -0.95); tip.add(sp);
  }
  const netGeo = new THREE.PlaneGeometry(S * 1.4, S * 1.4, 10, 10); netGeo.rotateX(-Math.PI / 2);
  { const ps = netGeo.attributes.position; for (let i = 0; i < ps.count; i++) { const r = Math.hypot(ps.getX(i), ps.getZ(i)) / (S * 0.99); ps.setY(i, -Math.max(0, 1 - r * r) * 26); } }
  const net = new THREE.Mesh(netGeo, new THREE.MeshBasicMaterial({ color: "#efe6cf", wireframe: true, transparent: true, opacity: 0.8 })); net.position.set(0, -52, 0); tip.add(net);
  // ropes from the tip back to the counterweight stones
  const lp = [];
  for (const z of [-14, 0, 14]) lp.push(-200, 0, z, 60, -10, z);
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3)); pivot.add(new THREE.LineSegments(lg, rope));
  for (let k = 0; k < 6; k++) { const st = shadow(new THREE.Mesh(new THREE.DodecahedronGeometry(6 + (k % 3) * 2, 0), lambert("#7b746b"))); st.position.set(60 + (k % 2) * 6, -14 - k * 7, (k % 3 - 1) * 10); pivot.add(st); }
  g.position.set(p.x, 0, p.y);
  return g;
}
let palmFan = null;
function buildPalm(t, i) {
  // karimpana (palmyra): tall straight trunk, round crown of stiff leaves
  const g = new THREE.Group();
  seed = 900 + i;
  const h = 280 + srand() * 60;
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(7, 10, h, 10), getFoliage().bark)); trunk.position.y = h / 2; g.add(trunk);
  // stiff pleated fans standing out all round the head, the old ones hanging dry below
  if (!palmFan) { const P = [0, 0, 0], I = [], n = 24; for (let q = 0; q <= n; q++) { const a = -2.35 + (q / n) * 4.7, r = q % 2 ? 40 : 33; P.push(14 + Math.cos(a) * r, (q % 2 ? 2.6 : 0) - Math.abs(a) * 1.5, Math.sin(a) * r); if (q) I.push(0, q + 1, q); } palmFan = new THREE.BufferGeometry(); palmFan.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); palmFan.setIndex(I); palmFan = palmFan.toNonIndexed(); palmFan.computeVertexNormals(); palmFan.userData.shared = true; }
  for (let k = 0; k < 26; k++) { const el = 1.35 - (k / 25) * 2.1, f = shadow(new THREE.Mesh(palmFan, lambert(k > 21 ? "#8a7446" : k % 3 ? "#3f6a2c" : "#54803a", { side: THREE.DoubleSide })), true, false); f.rotation.order = "YZX"; f.rotation.set((srand() - 0.5) * 0.8, k * 2.4, el); f.position.set(0, h - 4 + (k < 8 ? 8 : 0), 0); g.add(f); }
  g.position.set(t.x, 0, t.y);
  solids.push(trunk);
  return g;
}
function buildJack(t, i) {
  const g = buildMango(t, i);
  seed = 1300 + i;
  for (let k = 0; k < 6; k++) {
    const a = srand() * Math.PI * 2;
    const j = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 1), lambert("#8fae3a")); j.scale.set(1, 1.4, 1);
    j.position.set(Math.cos(a) * 24, 50 + srand() * 50, Math.sin(a) * 24); g.add(j);
  }
  return g;
}

function buildBoat(b) {
  // kettuvallam: long wooden hull with a curved thatched roof
  const g = new THREE.Group();
  const hull = shadow(new THREE.Mesh(new THREE.CylinderGeometry(b.h / 2, b.h / 2.4, b.w, 16, 1, false, 0, Math.PI), lambert("#5a3a1c")));
  hull.rotation.z = Math.PI / 2; hull.rotation.y = 0; hull.scale.set(1, 1, 0.6);
  hull.position.y = 18;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.92, 4, b.h * 0.9), lambert("#7a5230")); deck.position.y = 20;
  const roof = shadow(new THREE.Mesh(new THREE.CylinderGeometry(b.h * 0.45, b.h * 0.45, b.w * 0.62, 14, 1, true, 0, Math.PI), lambert("#c9a86a", { side: THREE.DoubleSide })));
  roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.order = "ZYX"; roof.rotation.x = -Math.PI / 2; roof.position.y = 30;
  const roof2 = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.62, 50, b.h * 0.86), lambert("#d8bd84")); roof2.position.y = 46;
  g.add(hull, deck, roof2);
  g.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
  return g;
}

// ---- foliage: leafy textures and lumpy, smooth canopy shapes instead of flat-shaded balls ----
function leafCanvas(base, dark, light, n, seedN) {
  return makeTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    seed = seedN;
    for (let i = 0; i < n; i++) {
      const x = srand() * w, y = srand() * h, r = 4 + srand() * 7, a = srand() * Math.PI;
      g.fillStyle = srand() < 0.35 ? dark : srand() < 0.5 ? light : base;
      g.beginPath(); g.ellipse(x, y, r, r * 0.45, a, 0, Math.PI * 2); g.fill();
      if (x < 12 || y < 12 || x > w - 12 || y > h - 12) { g.beginPath(); g.ellipse((x + w / 2) % w, (y + h / 2) % h, r, r * 0.45, a, 0, Math.PI * 2); g.fill(); }
    }
  });
}
let foliage = null;
const _tmpV = new THREE.Vector3();
function getFoliage() {
  if (foliage) return foliage;
  const mk = (cv, rep) => { const m = new THREE.MeshLambertMaterial({ map: canvasTex(cv, rep) }); m.userData.shared = true; return m; };
  // a clump of foliage: leafy sprays standing every way round a ball, shaded as one round mass
  const blobs = [];
  for (let v = 0; v < 4; v++) {
    seed = 77 + v * 13; const P = [], U = [], N = [], I = [], n = isTouch ? 15 : 26, a = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      const y = 1 - (2 * (k + 0.5)) / n, r = Math.sqrt(1 - y * y), an = k * 2.39996 + v; a.set(Math.cos(an) * r, y, Math.sin(an) * r);
      const nn = a.clone().add(new THREE.Vector3(srand() - 0.5, srand() - 0.2, srand() - 0.5).multiplyScalar(1.1)).normalize();
      t.set(srand() - 0.5, srand() - 0.5, srand() - 0.5).cross(nn).normalize(); b.crossVectors(nn, t); const sz = 0.62 + srand() * 0.22, o = P.length / 3; c.copy(a).multiplyScalar(0.62); c.y *= 0.86;
      for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = c.clone().addScaledVector(t, q * sz).addScaledVector(b, w * sz); P.push(p.x, p.y, p.z); U.push((q + 1) / 2, (w + 1) / 2); const d = p.clone().normalize().add(new THREE.Vector3(0, 0.35, 0)).normalize(); N.push(d.x, d.y, d.z); }
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.userData.shared = true; blobs.push(g);
  }
  // a coconut frond: a long leaf arching down, its two halves folded into a shallow V
  const frond = new THREE.PlaneGeometry(150, 47, isTouch ? 5 : 8, 2); frond.translate(75, 0, 0); frond.rotateX(-Math.PI / 2);
  { const p = frond.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = x / 150; p.setY(i, 14 * Math.sin(t * 2.2) - t * t * 72 - Math.abs(p.getZ(i)) * (0.15 + 0.55 * t)); p.setX(i, x * (1 - 0.10 * t * t)); } frond.computeVertexNormals();
    const n = frond.attributes.normal; for (let i = 0; i < n.count; i++) { _tmpV.set(n.getX(i), Math.abs(n.getY(i)) + 0.6, n.getZ(i)).normalize(); n.setXYZ(i, _tmpV.x, _tmpV.y, _tmpV.z); } }
  frond.userData.shared = true;
  const frondMat = leafMat("frond", { sway: 5, tip: 1, cut: 0.3 });
  const leaf = (n, c) => leafMat(n, { sway: 1.6, all: 1, color: c });
  const ringCv = makeTex(32, 128, (g, w, h) => { g.fillStyle = "#7d6446"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 9) { g.fillStyle = "rgba(40,28,16,0.45)"; g.fillRect(0, y, w, 2); g.fillStyle = "rgba(255,240,210,0.12)"; g.fillRect(0, y + 3, w, 2); } });
  foliage = {
    blobs, frond, frondMat,
    ring: mk(ringCv, [2, 6]),
    mango: [leaf("leafm", "#ffffff"), leaf("leafm", "#dfe8c8")],
    euca: [leaf("leafe", "#ffffff"), leaf("leafe", "#e8f0d8")],
    bark: mk(makeTex(64, 128, (g, w, h) => { g.fillStyle = "#4e3520"; g.fillRect(0, 0, w, h); seed = 8; for (let i = 0; i < 160; i++) { g.fillStyle = srand() < 0.5 ? "rgba(0,0,0,0.25)" : "rgba(255,220,180,0.1)"; g.fillRect(srand() * w, srand() * h, 2, 6 + srand() * 14); } }), [2, 2]),
  };
  surface(foliage.bark, "bark", { size: 70, mode: "rep" }); surface(foliage.ring, "bark", { size: 60, k: 0.7 });
  return foliage;
}
const eucaMat = surface(new THREE.MeshLambertMaterial({ color: "#cfc3ac" }), "bark", { size: 80, k: 0.75 }); eucaMat.userData.shared = true;
function buildEuca(t, i, solid = true) {
  const g = new THREE.Group();
  seed = 700 + i;
  const h = 300 + srand() * 80;
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(5, 9, h, 7), eucaMat));
  trunk.position.y = h / 2; g.add(trunk);
  const F = getFoliage();
  for (let k = 0; k < 5; k++) {
    const r = 24 + srand() * 16;
    const s = shadow(new THREE.Mesh(F.blobs[(i + k) % 4], F.euca[k % 2]), true, false);
    s.scale.set(r, r * 1.5, r); s.rotation.y = srand() * 6;
    s.position.set((srand() - 0.5) * 50, h - 60 + srand() * 90, (srand() - 0.5) * 50); g.add(s);
  }
  g.position.set(t.x, 0, t.y);
  if (solid) solids.push(trunk);
  return g;
}

function buildAuto(b) {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(b.w, 30, b.h), lambert(b.color)));
  body.position.y = 22;
  const top = shadow(new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.62, 26, b.h - 4), lambert("#1c1c1c")));
  top.position.set(b.w * 0.12, 50, 0);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(3, 20, b.h - 12), lambert("#cfe8ff"));
  glass.position.set(-b.w * 0.2, 48, 0);
  const wheelGeo = new THREE.CylinderGeometry(8, 8, 6, 12); wheelGeo.rotateX(Math.PI / 2);
  for (const [x, z] of [[-b.w / 2 + 12, 0], [b.w / 2 - 12, -b.h / 2 + 4], [b.w / 2 - 12, b.h / 2 - 4]]) { const w = new THREE.Mesh(wheelGeo, lambert("#222")); w.position.set(x, 8, z); g.add(w); }
  g.add(body, top, glass);
  g.position.set(b.x + b.w / 2, 0, b.y + b.h / 2);
  return g;
}

const frondGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(60, 16, 125, 0); s.quadraticCurveTo(60, -16, 0, 0);
  const g = new THREE.ShapeGeometry(s, 6); g.rotateX(-Math.PI / 2);
  return g;
})();
const frondMats = [lambert("#2f7a34", { side: THREE.DoubleSide }), lambert("#3f9443", { side: THREE.DoubleSide })];
const trunkMat = lambert("#7a5a3a");
// coconut palms: a few shared trunk shapes that curve the way real ones do (unit height, scaled)
const palmTrunks = [0, 1, 2, 3].map((k) => {
  const g = new THREE.CylinderGeometry(6.5, 12.5, 1, 7, 6, true); g.translate(0, 0.5, 0);
  const pos = g.attributes.position, bend = [0.0, 0.10, 0.17, 0.24][k];
  for (let i = 0; i < pos.count; i++) { const t = pos.getY(i); const swell = 1 + 0.12 * Math.max(0, 1 - t * 6); pos.setX(i, pos.getX(i) * swell + bend * t * t * 260 / 1); pos.setZ(i, pos.getZ(i) * swell); }
  g.computeVertexNormals(); g.userData.shared = true; return { g, bend };
});
// a bunch of coconuts under the fronds: green tender ones, some yellowing, a few brown
const nutGeo = (() => { const g = new THREE.SphereGeometry(6.5, 6, 4); g.scale(1, 1.18, 1); g.userData.shared = true; return g; })();
const nutMats = ["#4f7d26", "#6b9a2e", "#a8a136", "#7a5520"].map((c) => { const m = new THREE.MeshPhongMaterial({ color: c, shininess: 40, specular: "#333" }); m.userData.shared = true; return m; });
function buildCoconut(t, i, solid = true) {
  const g = new THREE.Group();
  seed = 300 + i;
  const h = 240 + srand() * 70, lean = (srand() - 0.5) * 0.18, leanDir = srand() * Math.PI * 2;
  const F = getFoliage();
  const TV = palmTrunks[Math.floor(srand() * palmTrunks.length)];
  const trunk = shadow(new THREE.Mesh(TV.g, F.ring));
  trunk.scale.set(1, h, 1);
  const crown = new THREE.Group();
  crown.position.set(TV.bend * 260, h, 0);
  for (let k = 0; k < 16; k++) {
    const f = shadow(new THREE.Mesh(F.frond, F.frondMat), true, false);
    // fronds fan out all round; upper ones point up, lower ones droop
    f.rotation.set(0, (k / 16) * Math.PI * 2 * 3 + srand() * 0.3, (k % 3 === 0 ? 0.35 : k % 3 === 1 ? 0.05 : -0.25) + (srand() - 0.5) * 0.2, "YXZ");
    crown.add(f);
  }
  const nuts = 4 + Math.floor(srand() * 4);
  for (let k = 0; k < nuts; k++) {
    const a = (k / nuts) * Math.PI * 2 + srand() * 0.4, r = 7 + srand() * 5;
    const c = new THREE.Mesh(nutGeo, nutMats[srand() < 0.55 ? 0 : srand() < 0.6 ? 1 : srand() < 0.6 ? 2 : 3]);
    c.position.set(Math.cos(a) * r, -6 - srand() * 9, Math.sin(a) * r); c.rotation.set(srand() * 0.6, 0, srand() * 0.6); crown.add(c);
  }
  const tree = new THREE.Group(); tree.add(trunk, crown);
  tree.rotation.set(Math.cos(leanDir) * lean, 0, Math.sin(leanDir) * lean);
  g.add(tree);
  g.position.set(t.x, 0, t.y);
  if (solid) solids.push(trunk);
  return g;
}
const mangoGeo = (() => { const g = new THREE.SphereGeometry(5.5, 6, 4); g.scale(0.85, 1.35, 0.75); g.translate(0, 0, 1.2); g.userData.shared = true; return g; })();
const stalkGeo = (() => { const g = new THREE.CylinderGeometry(0.5, 0.5, 9, 3); g.userData.shared = true; return g; })();
const mangoMats = ["#5c8f2a", "#8fae34", "#d9b334", "#e8902b", "#d1562b"].map((c) => { const m = new THREE.MeshPhongMaterial({ color: c, shininess: 60, specular: "#444" }); m.userData.shared = true; return m; });
function buildMango(t, i) {
  const g = new THREE.Group();
  seed = 500 + i;
  const F = getFoliage();
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(13, 22, 120, 10), F.bark));
  trunk.position.y = 60;
  g.add(trunk);
  // three thick branches spreading out under the crown
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + srand();
    const br = shadow(new THREE.Mesh(new THREE.CylinderGeometry(6, 10, 80, 7), F.bark));
    br.position.set(Math.cos(a) * 20, 140, Math.sin(a) * 20); br.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(br);
  }
  for (let k = 0; k < 8; k++) {
    const a = srand() * Math.PI * 2, d = srand() * 62, r = 48 + srand() * 26;
    const s = shadow(new THREE.Mesh(F.blobs[(i + k) % 4], F.mango[k % 2]));
    s.scale.set(r, r, r); s.rotation.y = srand() * 6;
    s.position.set(Math.cos(a) * d, 158 + srand() * 58, Math.sin(a) * d); g.add(s);
  }
  // mangoes hang on short stalks at the edge of the canopy: green, blushing yellow and orange-red when ripe
  for (let k = 0; k < 8; k++) {
    const a = srand() * Math.PI * 2, d = 46 + srand() * 46, y = 132 + srand() * 46;
    const m = new THREE.Mesh(mangoGeo, mangoMats[Math.floor(srand() * mangoMats.length)]); m.scale.setScalar(0.62);
    m.position.set(Math.cos(a) * d, y, Math.sin(a) * d); m.rotation.set(0.25, a, 0.2); g.add(m);
    const st = new THREE.Mesh(stalkGeo, F.bark); st.position.set(Math.cos(a) * d, y + 11, Math.sin(a) * d); g.add(st);
  }
  g.position.set(t.x, 0, t.y);
  solids.push(trunk);
  return g;
}
const world = {};

// ---------------- avatars ----------------
// ---------------- adventure builders ----------------
function buildWell() {
  const g = new THREE.Group();
  const ring = shadow(new THREE.Mesh(new THREE.CylinderGeometry(30, 32, 36, 18), lambert("#a6533a"))); ring.position.y = 18; g.add(ring);
  const water = new THREE.Mesh(new THREE.CircleGeometry(25, 18), lambert("#1f4b5c")); water.rotation.x = -Math.PI / 2; water.position.y = 36.5; g.add(water);
  for (const x of [-29, 29]) { const post = shadow(new THREE.Mesh(new THREE.BoxGeometry(6, 76, 6), lambert("#5b3420"))); post.position.set(x, 70, 0); g.add(post); }
  const beam = shadow(new THREE.Mesh(new THREE.BoxGeometry(66, 6, 6), lambert("#5b3420"))); beam.position.y = 108; g.add(beam);
  const pulley = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 4, 12), lambert("#3a3a3a")); pulley.rotation.x = Math.PI / 2; pulley.position.y = 100; g.add(pulley);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 50, 4), lambert("#c9a86a")); rope.position.set(7, 74, 0); g.add(rope);
  const bucket = shadow(new THREE.Mesh(new THREE.CylinderGeometry(7, 5.5, 10, 10), lambert("#9ea3aa"))); bucket.position.set(7, 45, 0); g.add(bucket);
  return g;
}
function buildJobSign(j) {
  const J = SK.JOBS[j.kind];
  const g = new THREE.Group();
  const post = shadow(new THREE.Mesh(new THREE.BoxGeometry(6, 96, 6), lambert("#5b3420"))); post.position.y = 48; g.add(post);
  const tex = canvasTex(makeTex(256, 128, (c, w, h) => {
    c.fillStyle = "#1f3d2b"; c.fillRect(0, 0, w, h); c.strokeStyle = "#e6bf5a"; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
    c.textAlign = "center"; c.font = "44px serif"; c.fillText(J.emoji, 40, 76);
    c.fillStyle = "#fbf3df"; c.textAlign = "left"; c.font = "700 30px 'Baloo Chettan 2', sans-serif"; c.fillText(J.name, 74, 54);
    c.fillStyle = "#e6bf5a"; c.font = "800 30px 'Baloo Chettan 2', sans-serif"; c.fillText(`JOB · ${J.pay} 🪙`, 74, 98);
  }));
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  for (const side of [1, -1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(104, 52), mat); b.position.set(0, 104, side * 3.5); if (side < 0) b.rotation.y = Math.PI; g.add(b); }
  return g;
}
// giant LED leaderboard: a screen on all four sides, drawn without fog so it shows from far away
const ledCv = document.createElement("canvas"); ledCv.width = 1024; ledCv.height = 600;
const ledTex = canvasTex(ledCv);
const ledMat = new THREE.MeshBasicMaterial({ map: ledTex, fog: false, toneMapped: false });
const ledFrameMat = new THREE.MeshBasicMaterial({ color: "#16161b", fog: false });
function buildLedTower() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(20, 28, 520, 12), new THREE.MeshLambertMaterial({ color: "#6f747c", fog: false }));
  pole.position.y = 260; pole.userData.keep = true; g.add(pole);
  const W = 780, Hh = 456, y = 520 + Hh / 2;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 20, Hh + 20, W + 20), ledFrameMat); frame.position.y = y; frame.userData.keep = true; g.add(frame);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, sc = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), ledMat);
    sc.position.set(Math.sin(a) * (W / 2 + 11), y, Math.cos(a) * (W / 2 + 11)); sc.rotation.y = a; sc.userData.keep = true; g.add(sc);
  }
  return g;
}
let ledKey = "", ledAt = 0;
function drawLed(force) {
  if (!latest || (!force && performance.now() - ledAt < 900)) return;
  ledAt = performance.now();
  const top = [...latest.players].sort((a, b) => b.pt - a.pt).slice(0, 6);
  const key = top.map((p) => p.n + p.pt).join("|");
  if (key === ledKey && !force) return;
  ledKey = key;
  const g = ledCv.getContext("2d"), w = 1024, h = 600;
  g.fillStyle = "#050506"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#ff8a1f"; g.font = "800 54px 'Baloo Chettan 2', sans-serif"; g.textAlign = "center";
  g.fillText("🏆 KALIMUTTAM · LIVE POINTS", w / 2, 70);
  g.fillStyle = "#ff8a1f"; g.fillRect(40, 92, w - 80, 4);
  top.forEach((p, i) => {
    const y = 160 + i * 74;
    g.fillStyle = i === 0 ? "#ffd84a" : p.id === myId ? "#5cf0ff" : i < 3 ? "#ffb347" : "#f4efe4";
    g.textAlign = "left"; g.font = "800 50px 'Baloo Chettan 2', sans-serif";
    g.fillText(i === 0 ? "👑" : `${i + 1}`, 52, y);
    g.fillText(p.n.slice(0, 14), 130, y);
    g.font = "600 30px 'Baloo Chettan 2', sans-serif"; g.globalAlpha = 0.75; g.fillText(p.d.slice(0, 18), 520, y - 4); g.globalAlpha = 1;
    g.textAlign = "right"; g.font = "800 50px 'Baloo Chettan 2', sans-serif"; g.fillText(p.pt.toLocaleString("en-IN"), w - 52, y);
  });
  // LED dot look
  g.fillStyle = "rgba(0,0,0,0.42)";
  for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 2, h);
  for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
  ledTex.needsUpdate = true;
}
// marker for where the current job step is
const jobBeam = new THREE.Group();
{
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 900, 18, 1, true), new THREE.MeshBasicMaterial({ color: "#ffd34a", transparent: true, opacity: 0.32, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  beam.position.y = 450; jobBeam.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(40, 54, 32), new THREE.MeshBasicMaterial({ color: "#ffd34a", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 3; jobBeam.add(ring);
  jobBeam.visible = false; scene.add(jobBeam);
}
// hide scenery chunks beyond the fog (the adventure camera reaches far for the LED boards)
// The big world is thousands of merged pieces. Only those near the camera hang in the scene; the rest
// are taken out of it, because three.js walks through every object it holds on every frame.
const CELL = 3600;
function settleWorld() {
  const chunk = new Set(world.chunks.map((c) => c.mesh));
  // groups that were emptied by the baking
  const prune = (o) => { for (let i = o.children.length - 1; i >= 0; i--) { const c = o.children[i]; if (c.isMesh || c.isSprite || c.isPoints || c.isLine || c.isLight) continue; prune(c); if (!c.children.length && !c.userData.keep) o.remove(c); } }; prune(worldGroup);
  worldGroup.updateMatrixWorld(true); worldGroup.matrixAutoUpdate = false;
  // living things and other loose groups: taken out when far, wherever they are at the moment
  world.loose = []; const box = new THREE.Box3(), c0 = new THREE.Vector3();
  for (const o of worldGroup.children) { if (chunk.has(o) || o.userData.big || o.isLight || o.isInstancedMesh) continue; box.setFromObject(o); if (box.isEmpty()) continue; box.getCenter(c0); const r = Math.max(150, Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2); if (r > 2600) continue; world.loose.push({ o, dx: c0.x - o.position.x, dz: c0.z - o.position.z, r, on: true }); }
  const cells = new Map(); for (const c of world.chunks) { c.on = c.mesh.parent === worldGroup; if (c.mesh.matrixAutoUpdate) { c.mesh.updateMatrix(); c.mesh.matrixAutoUpdate = false; } const k = Math.floor(c.x / CELL) + "," + Math.floor(c.z / CELL); let q = cells.get(k); if (!q) cells.set(k, (q = { x: (Math.floor(c.x / CELL) + 0.5) * CELL, z: (Math.floor(c.z / CELL) + 0.5) * CELL, r: 0, live: true, L: [] })); q.r = Math.max(q.r, c.r); q.L.push(c); }
  world.cells = [...cells.values()]; world.cullFrom = null;
}
// pictures (signs, boards, walls) of places left behind leave the graphics memory too; they are sent again when needed
const TEX = ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap", "alphaMap", "bumpMap", "lightMap"];
const texOf = (o, add) => { for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) for (const k of TEX) if (m[k]) add(m[k]); };
function sweepTextures() {
  if (!world.texs) { world.texs = new Set(); const add = (t) => world.texs.add(t); for (const c of world.chunks) texOf(c.mesh, add); for (const c of world.loose) c.o.traverse((o) => texOf(o, add)); }
  const used = new Set(), add = (t) => used.add(t); scene.traverse((o) => texOf(o, add));
  for (const t of world.texs) if (!used.has(t) && !t.isRenderTargetTexture && renderer.properties.has(t)) t.dispose();
}
function unsettleWorld() { for (const c of world.chunks || []) if (!c.mesh.parent) worldGroup.add(c.mesh); for (const c of world.loose || []) if (!c.on) worldGroup.add(c.o); world.loose = []; world.cells = null; }
function cullChunks() {
  const now = performance.now(); if (!MAP.adventure || !world.cells || now - world.cullAt < (isTouch ? 260 : 200)) return; world.cullAt = now;
  const lim = Math.min(scene.fog.far, camera.far) - 300, cx = camera.position.x, cz = camera.position.z, jump = !world.cullFrom || Math.hypot(cx - world.cullFrom[0], cz - world.cullFrom[1]) > 900; world.cullFrom = [cx, cz];
  let room = jump ? 1e9 : isTouch ? 14 : 60; const want = [];
  const off = (c, d) => { c.on = false; worldGroup.remove(c.mesh); if (!c.mesh.isInstancedMesh && d > lim) c.mesh.geometry.dispose(); };
  for (const q of world.cells) {
    const dq = Math.hypot(q.x - cx, q.z - cz) - q.r - CELL * 0.72; if (dq > lim + 500) { if (q.live) { q.live = false; for (const c of q.L) if (c.on) off(c, 1e9); } continue; } q.live = true;
    for (const c of q.L) { const d = Math.hypot(c.x - cx, c.z - cz) - c.r, L = Math.min(lim, c.lim || lim); if (c.on) { if (d > L + 260) off(c, d); } else if (d < L) want.push([d, c]); }
  }
  if (want.length > room) want.sort((a, b) => a[0] - b[0]); for (const [, c] of want) { if (room-- <= 0) break; c.on = true; c.mesh.visible = true; worldGroup.add(c.mesh); }
  if (now - (world.sweepAt || 0) > 20000) { if (world.sweepAt) sweepTextures(); world.sweepAt = now; }
  for (const c of world.loose) { const d = Math.hypot(c.o.position.x + c.dx - cx, c.o.position.z + c.dz - cz) - c.r, on = d < (c.r < 300 ? Math.min(lim, isTouch ? 2600 : 4600) : lim) + (c.on ? 300 : 0); if (on !== c.on) { c.on = on; if (on) worldGroup.add(c.o); else worldGroup.remove(c.o); } }
}

const SKIN = "#8d5a3b";
const avatars = new Map();
const matCache = new Map();
const cachedMat = (c) => { if (!matCache.has(c)) matCache.set(c, lambert(c)); return matCache.get(c); };

const PS = () => (MAP && MAP.adventure ? SK.PEOPLE : 1);     // how big people are drawn on this map
class Avatar {
  constructor(p) {
    this.id = p.id;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.outfit = p.o || "mundu"; this.gl = p.gl || 0; this.oc = p.oc || "";
    const O = SK.OUTFITS[this.outfit] || SK.OUTFITS.mundu, [ct, cb] = this.oc.split(",");
    const person = buildPerson(this.oc ? { ...O, top: ct || O.top, bottom: cb || O.bottom } : this.outfit, p.c, p.gl, { hi: p.id === myId });
    this.body.add(person);
    this.person = person;
    this.band = person.userData.band;
    this.gunId = p.w || "pistol";
    this.gun = buildGun(this.gunId, GUN_Y);
    this.body.add(this.gun);
    // spawn shield bubble
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(48, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffd75a", transparent: true, opacity: 0.18, depthWrite: false }));
    this.shield.position.y = 45; this.shield.visible = false;
    this.root.add(this.shield);
    // label
    this.labelCv = document.createElement("canvas"); this.labelCv.width = 256; this.labelCv.height = 112;
    this.labelTex = canvasTex(this.labelCv);
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.labelTex, depthWrite: false, transparent: true }));
    this.label.scale.set(105, 46, 1); this.label.position.y = 122;
    this.label.renderOrder = 10;
    this.root.add(this.label);
    this.labelKey = "";
    this.walk = 0; this.lastX = p.x; this.lastY = p.y;
    scene.add(this.root);
  }
  drawLabel(p, leader) {
    const hpb = Math.round(p.hp / 5);
    const key = `${p.n}|${p.d}|${leader}|${hpb}|${p.r || ""}|${p.tm || ""}|${p.stn || 0}|${p.jl || 0}|${p.bg || ""}|${myRole}`;
    if (key === this.labelKey) return;
    this.labelKey = key;
    const g = this.labelCv.getContext("2d"), w = 256;
    g.clearRect(0, 0, w, 112);
    g.textAlign = "center"; g.lineJoin = "round";
    if (leader) { g.font = "30px serif"; g.fillText("👑", w / 2, 30); }
    g.font = "800 30px 'Baloo Chettan 2', sans-serif"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,0.7)";
    const pol = curMode === "police";
    const nm = pol ? (p.jl ? "🔒 " : p.r === "p" ? "👮 " : "🦹 ") + p.n + (p.bg ? " " + p.bg : "") : p.stn ? "😵 " + p.n : p.r === "s" ? "👀 " + p.n : p.r === "h" ? "🙈 " + p.n : p.tm ? TEAM_EM[p.tm] + " " + p.n : p.n;
    g.strokeText(nm, w / 2, 62); g.fillStyle = pol ? (p.r === myRole ? "#a8f0b4" : "#ff9a8a") : p.tm ? (p.tm === myTeam ? "#a8f0b4" : "#ff9a8a") : "#fff"; g.fillText(nm, w / 2, 62);
    g.font = "700 20px 'Baloo Chettan 2', sans-serif"; g.lineWidth = 4;
    g.strokeText(p.d, w / 2, 84); g.fillStyle = "#f3d27a"; g.fillText(p.d, w / 2, 84);
    if (p.hp < C.MAX_HP) {
      g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(w / 2 - 52, 94, 104, 12);
      g.fillStyle = p.hp > 35 ? "#6fd36a" : "#ff6a4a"; g.fillRect(w / 2 - 50, 96, 100 * Math.max(0, p.hp) / C.MAX_HP, 8);
    }
    this.labelTex.needsUpdate = true;
  }
  // a speech bubble over the head for a few seconds
  say(text) {
    if (!this.bubble) {
      this.bubbleCv = document.createElement("canvas"); this.bubbleCv.width = 512; this.bubbleCv.height = 150;
      this.bubbleTex = canvasTex(this.bubbleCv);
      this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.bubbleTex, depthWrite: false, transparent: true }));
      this.bubble.scale.set(170, 50, 1); this.bubble.position.y = 168; this.bubble.renderOrder = 11; this.root.add(this.bubble);
    }
    const g = this.bubbleCv.getContext("2d"), W = 512, H = 150;
    g.clearRect(0, 0, W, H);
    g.font = "700 34px 'Baloo Chettan 2', sans-serif";
    const words = text.split(" "), lines = [""];
    for (const w of words) { const t = (lines[lines.length - 1] + " " + w).trim(); if (g.measureText(t).width > W - 50 && lines[lines.length - 1]) { if (lines.length === 2) { lines[1] += "…"; break; } lines.push(w); } else lines[lines.length - 1] = t; }
    const bw = Math.min(W - 10, Math.max(...lines.map((l) => g.measureText(l).width)) + 40), bh = lines.length * 42 + 22, x0 = (W - bw) / 2;
    g.fillStyle = "rgba(255,253,244,0.96)"; g.strokeStyle = "#2b1d12"; g.lineWidth = 4;
    g.beginPath(); g.roundRect(x0, 4, bw, bh, 18); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(W / 2 - 12, bh + 2); g.lineTo(W / 2, bh + 22); g.lineTo(W / 2 + 12, bh + 2); g.fill();
    g.fillStyle = "#2b1d12"; g.textAlign = "center";
    lines.forEach((l, i) => g.fillText(l, W / 2, 46 + i * 42));
    this.bubbleTex.needsUpdate = true;
    this.bubbleUntil = performance.now() + 6000;
  }

  // a blow, a flinch, or bending down for the chappal
  strikeFace(a) { this.face = a; this.aimT = 0.3; }
  strike(k, a) { this.person.userData.strike = k; if (a != null) { this.face = a; this.aimT = 2.2; } }
  // hit by a train: through the air, down on the back, and up again if still alive
  tumble(dt) {
    const T = this.thrown; T.t += dt; const u = Math.min(1, T.t / 0.75), up = T.t > 1.75 ? Math.min(1, (T.t - 1.75) / 0.5) : 0, x = T.x + (T.tx - T.x) * u, y = T.y + (T.ty - T.y) * u, ps = PS();
    this.root.visible = true; this.label.visible = false; this.shield.visible = false; this.gun.visible = false; this.root.scale.setScalar(ps); this.root.position.set(x, SK.heightAt(MAP, x, y) + (Math.sin(u * Math.PI) * (50 + 70 * T.f) + 7 * (1 - up)) * ps, y);
    this.root.rotation.y = -Math.atan2(T.y - T.ty, T.x - T.tx); this.body.position.y = 0; this.body.rotation.z = (Math.PI / 2 + (u < 1 ? (1 - u) * -Math.PI * 2 * (T.f > 0.5 ? 1 : 0) : 0)) * (1 - up) * Math.min(1, u * 5);
    animatePerson(this.person, this.walk, false, false, dt); if (T.t > 2.25) { this.thrown = null; this.body.rotation.z = 0; this.lastX = T.tx; this.lastY = T.ty; }
  }
  update(p, dt, isMe, leader, nowP) {
    if (this.thrown) { this.tumble(dt); return; }
    this.root.visible = !!p.al && p.tn == null;
    if (this.bubble) this.bubble.visible = performance.now() < this.bubbleUntil;
    if (!p.al) return;
    const swim = !(p.lv >= 1000) && SK.inWater(MAP, p.x, p.y), hs = p.hs && house ? house.seat(p) : null;
    const ps = PS(); if (this.ps !== ps) { this.ps = ps; this.root.scale.setScalar(ps); this.label.scale.set(105 / Math.sqrt(ps), 46 / Math.sqrt(ps), 1); }
    this.root.position.set(p.x, swim ? SK.heightAt(MAP, p.x, p.y) - 46 * ps : (MAP.floorAt ? MAP.floorAt(p) : SK.heightAt(MAP, p.x, p.y)) + (isMe ? jumpY(performance.now() - myJumpAt) : p.jp != null ? jumpY(p.jp + (Date.now() - latest.recv) - INTERP_DELAY) : 0), p.y);
    const dxm = p.x - this.lastX, dym = p.y - this.lastY, moved = Math.hypot(dxm, dym);
    // with free hands the body turns the way it walks; in a fight or with a weapon it faces the aim
    if (curMode === "adventure" && p.w === "kai" && !p.pr) {
      this.aimT = Math.max(0, (this.aimT || 0) - dt); if (this.face == null) this.face = p.a; let want = this.face; if (this.aimT > 0) want = isMe || moved < 0.2 ? this.face : p.a; else if (moved > dt * 25 && moved < 60) want = Math.atan2(dym, dxm);
      if (this.aimT > 0 || moved > dt * 25) this.want = want; let da = ((this.want ?? this.face) - this.body3 + Math.PI * 3) % (Math.PI * 2) - Math.PI; if (!Number.isFinite(da)) { this.body3 = this.face; da = 0; } if (da < -Math.PI) da += Math.PI * 2; this.body3 += da * Math.min(1, dt * (this.aimT > 0 ? 22 : 11)); this.root.rotation.y = -this.body3;
    } else { this.root.rotation.y = -p.a; this.face = this.body3 = this.want = p.a; }
    this.person.userData.chapIn = !!p.ch;
    this.lastX = p.x; this.lastY = p.y;
    if (isMe && curMode === "adventure") footstep(moved, dt, swim);
    this.walk += moved * 0.085 / ps;
    const walking = moved > 0.3 && moved < 60;
    // a gentle up-down twice per stride, plus the legs and arms of the walk cycle
    this.body.position.y = walking ? Math.abs(Math.sin(this.walk)) * 1.6 : 0;
    if (this.prop) this.prop.position.y = walking ? Math.abs(Math.sin(this.walk * 0.6)) * 4 : 0;
    this.body.rotation.x = 0;
    animatePerson(this.person, this.walk, walking && !p.pr, this.gun.visible && !p.pr, dt, p.ph && !walking ? "phone" : undefined);
    if (p.pr) prayPose(this.person);
    if (poo && !!p.ml !== !!this.drumOn && this.person.userData.human) { this.drumOn = !!p.ml; poo.drummer(this.person.userData.human, this.drumOn); }
    if (p.el != null && MAP.thrissur) { const e = MAP.thrissur.elephants[p.el]; this.root.position.set(e.x - Math.cos(e.a) * 3, SK.heightAt(MAP, e.x, e.y) + 83, e.y - Math.sin(e.a) * 3); this.root.rotation.y = -e.a; }
    const sit = !!p.si || p.el != null || !!(hs && !hs.lie); if (sit !== !!this.sitting) {
      // swap to a seated body (legs bent at the knee) or back to the standing one
      this.sitting = sit;
      this.body.remove(this.person);
      const O = SK.OUTFITS[this.outfit] || SK.OUTFITS.mundu, [ct, cb] = (this.oc || "").split(",");
      const np = buildPerson(this.oc ? { ...O, top: ct || O.top, bottom: cb || O.bottom } : this.outfit, p.c, p.gl, this.sitting ? { seat: true } : { hi: p.id === myId });
      if (this.sitting) { seatPerson(np, p.el != null ? { up: true, wheel: null } : hs && !hs.hands ? { wheel: null } : {}); np.position.y = -22; }
      this.body.add(np); this.person = np;
    }
    if (hs) { this.root.rotation.y = -hs.a; this.face = this.body3 = this.want = hs.a; if (hs.lie) { this.root.position.set(hs.x + Math.cos(hs.a) * 26, hs.h + 5, hs.y + Math.sin(hs.a) * 26); this.body.position.y = 0; this.body.rotation.z = Math.PI / 2; } else { this.root.position.set(hs.x, hs.up || 0, hs.y); this.body.position.y = 0; this.person.position.y = (hs.h + 3.5) / ps - 40; } this.lay = hs.lie; }
    else if (this.lay) { this.lay = 0; this.body.rotation.z = 0; }
    this.shield.visible = !!p.sh;
    if (p.sh) this.shield.material.opacity = 0.12 + Math.sin(nowP / 90) * 0.08;
    const seekerView = curMode === "hide" && myRole === "s" && p.r === "h";
    this.label.visible = !isMe && !seekerView;
    if (this.label.visible) this.drawLabel(p, leader);
    this.band.visible = p.r === "s";
    // hide & seek: hiders become an object
    const dg = curMode === "hide" && p.r === "h" ? p.dg || null : null;
    if (dg !== this.dgKind) {
      if (this.prop) { this.root.remove(this.prop); this.prop = null; }
      this.dgKind = dg;
      if (dg) { this.prop = buildProp(dg); this.root.add(this.prop); }
      this.body.visible = !dg;
    }
    if ((p.w || "pistol") !== this.gunId) { this.body.remove(this.gun); this.gunId = p.w || "pistol"; this.gun = buildGun(this.gunId, GUN_Y); this.body.add(this.gun); }
    this.gun.visible = curMode !== "hide" && curMode !== "police" && !p.pr && p.w !== "kai" && p.el == null && !p.ml;
    // a loot sack on a thief's back
    if (curMode === "police" && !!p.bg !== !!this.sack) {
      if (this.sack) { this.body.remove(this.sack); this.sack = null; }
      else { this.sack = new THREE.Mesh(new THREE.SphereGeometry(13, 10, 8), lambert("#8a6a3a")); this.sack.scale.set(0.8, 1.1, 1); this.sack.position.set(-16, 62, 0); this.body.add(this.sack); }
    }
  }
  dispose() { this.root.removeFromParent(); this.labelTex.dispose(); this.label.material.dispose(); this.shield.material.dispose(); }
}

// ---------------- race cars ----------------
const cars = new Map();
class RaceCar {
  constructor(p) {
    this.id = p.id; this.veh = p.v;
    this.root = buildVehicle(p.v, p.c);
    this.labelCv = document.createElement("canvas"); this.labelCv.width = 256; this.labelCv.height = 96;
    this.labelTex = canvasTex(this.labelCv);
    this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.labelTex, depthWrite: false, transparent: true }));
    this.label.scale.set(110, 41, 1); this.label.position.y = p.v === "bus" ? 115 : 95; this.label.renderOrder = 10;
    this.root.add(this.label);
    this.key = "";
    scene.add(this.root);
  }
  update(p, dt, isMe) {
    this.root.position.set(p.x, SK.inWater(MAP, p.x, p.y) ? -10 : 0, p.y);
    this.root.rotation.y = -p.a;
    for (const w of this.root.userData.wheels) w.rotation.z -= (p.s || 0) * dt / 10;
    // lean bikes into corners
    if (this.veh === "bike" || this.veh === "scooty") {
      const turn = this.prevA == null ? 0 : (p.a - this.prevA) / Math.max(dt, 0.001);
      this.root.rotation.x = Math.max(-0.35, Math.min(0.35, -turn * 0.12));
    }
    this.prevA = p.a;
    this.label.visible = !isMe;
    if (!isMe) {
      const key = `${p.n}|${p.d}|${p.pl}`;
      if (key !== this.key) {
        this.key = key;
        const g = this.labelCv.getContext("2d"), w = 256;
        g.clearRect(0, 0, w, 96); g.textAlign = "center"; g.lineJoin = "round";
        g.font = "800 30px 'Baloo Chettan 2', sans-serif"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,0.7)";
        const t = `${ordinal(p.pl)}  ${p.n}`;
        g.strokeText(t, w / 2, 40); g.fillStyle = p.pl === 1 ? "#ffe08a" : "#fff"; g.fillText(t, w / 2, 40);
        g.font = "700 20px 'Baloo Chettan 2', sans-serif"; g.lineWidth = 4;
        g.strokeText(p.d, w / 2, 64); g.fillStyle = "#f3d27a"; g.fillText(p.d, w / 2, 64);
        this.labelTex.needsUpdate = true;
      }
    }
  }
  dispose() { scene.remove(this.root); this.labelTex.dispose(); this.label.material.dispose(); }
}

// ---------------- bullets, pickups, effects ----------------
const bulletGeo = new THREE.BoxGeometry(34, 2.2, 2.2);
const bulletMat = new THREE.MeshBasicMaterial({ color: "#fff2a8" });
const bulletPool = [];
const specialPool = {};
function bulletMesh(i) { if (!bulletPool[i]) { bulletPool[i] = new THREE.Mesh(bulletGeo, bulletMat); scene.add(bulletPool[i]); } return bulletPool[i]; }

const mangoMeshes = new Map();
const pickGeo = {};
function pickupMesh(kind) {
  if (kind) {
    if (!pickGeo.coin) {
      pickGeo.coin = new THREE.CylinderGeometry(10, 10, 3, 16); pickGeo.coin.rotateX(Math.PI / 2);
      pickGeo.manga = new THREE.SphereGeometry(8, 10, 8); pickGeo.manga.scale(1, 1.35, 1);
      pickGeo.chakka = new THREE.IcosahedronGeometry(11, 1); pickGeo.chakka.scale(1, 1.4, 1);
      pickGeo.thenga = new THREE.SphereGeometry(9, 10, 8);
      pickGeo.mats = { coin: new THREE.MeshLambertMaterial({ color: "#f2c230", emissive: "#6b4a00" }), manga: lambert("#f2b632"), chakka: lambert("#8fae3a", { flatShading: true }), thenga: lambert("#6b4a1f") };
    }
    const k = pickGeo[kind] ? kind : "manga";
    const m = new THREE.Mesh(pickGeo[k], pickGeo.mats[k]);
    m.userData.sharedGeo = true;
    scene.add(m);
    return m;
  }
  if (!kind || kind === "manga") return mangoMesh();
  const g = new THREE.Group();
  if (kind === "coin") {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 3, 20), new THREE.MeshLambertMaterial({ color: "#f2c230", emissive: "#6b4a00" }));
    c.rotation.x = Math.PI / 2; g.add(c);
    const r = new THREE.Mesh(new THREE.TorusGeometry(10, 1.4, 6, 20), lambert("#c9962b")); g.add(r);
  } else if (kind === "chakka") {
    const j = new THREE.Mesh(new THREE.IcosahedronGeometry(11, 1), lambert("#8fae3a", { flatShading: true })); j.scale.set(1, 1.4, 1); g.add(j);
  } else if (kind === "thenga") {
    const c = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 10), lambert("#6b4a1f")); c.scale.set(1, 1.15, 1); g.add(c);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(14, 17, 24), new THREE.MeshBasicMaterial({ color: "#ffe28a", transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -15; g.add(ring);
  scene.add(g);
  return g;
}
function mangoMesh() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 10), lambert("#f2b632")); m.scale.set(1, 1.35, 1);
  const blush = new THREE.Mesh(new THREE.SphereGeometry(5, 10, 8), lambert("#e0662a")); blush.position.set(3.5, -2, 3);
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(3, 12, 4), lambert("#3f9443")); leaf.position.set(0, 12, 0); leaf.rotation.z = 0.7;
  g.add(m, blush, leaf);
  const ring = new THREE.Mesh(new THREE.RingGeometry(14, 17, 24), new THREE.MeshBasicMaterial({ color: "#ffe28a", transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -15; g.add(ring);
  scene.add(g);
  return g;
}

const fx = [];
const flashMat = new THREE.SpriteMaterial({ color: "#ffd27a", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const puffMat = new THREE.MeshLambertMaterial({ color: "#f0ebe0", transparent: true });
function fxFlash(x, y) { const s = new THREE.Sprite(flashMat.clone()); s.position.set(x, GUN_Y + 2, y); s.scale.set(26, 26, 1); scene.add(s); fx.push({ o: s, t: performance.now(), life: 70, k: "flash" }); }
function fxSpark(x, y) { const s = new THREE.Sprite(flashMat.clone()); s.material.color.set("#fff6d0"); s.position.set(x, GUN_Y, y); s.scale.set(12, 12, 1); scene.add(s); fx.push({ o: s, t: performance.now(), life: 150, k: "spark" }); }
function fxRing(x, y) { const m = new THREE.Mesh(new THREE.SphereGeometry(50, 14, 10), new THREE.MeshBasicMaterial({ color: "#ffd75a", transparent: true, opacity: 0.5, depthWrite: false })); m.position.set(x, 45, y); scene.add(m); fx.push({ o: m, t: performance.now(), life: 250, k: "ring" }); }
function fxPuff(x, y) {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(12, 8, 6), puffMat.clone()); s.userData.dir = new THREE.Vector3(Math.cos(i * 0.8), 0.4 + (i % 3) * 0.3, Math.sin(i * 0.8)); s.position.y = 40; g.add(s); }
  g.position.set(x, 0, y); scene.add(g); fx.push({ o: g, t: performance.now(), life: 650, k: "puff" });
}
function fxBoom(x, y, r) {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0.85, depthWrite: false }));
  ball.position.set(x, 30, y); ball.userData.r = r; scene.add(ball);
  fx.push({ o: ball, t: performance.now(), life: 450, k: "boom" });
  fxPuff(x, y);
  const d = Math.hypot(x - me.x, y - me.y);
  if (d < 600) shake = Math.max(shake, 14 * (1 - d / 600));
}
let shake = 0;
function updateFx(nowP) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], k = (nowP - f.t) / f.life;
    if (k >= 1) { scene.remove(f.o); f.o.traverse((o) => { if (o.material) o.material.dispose(); if (o.geometry && f.k !== "flash" && f.k !== "spark") o.geometry.dispose(); }); fx.splice(i, 1); continue; }
    if (f.k === "flash" || f.k === "spark") f.o.material.opacity = 1 - k;
    else if (f.k === "boom") { f.o.scale.setScalar(f.o.userData.r * (0.3 + k * 0.9)); f.o.material.opacity = 0.85 * (1 - k); f.o.material.color.setHSL(0.08 - k * 0.06, 1, 0.6 - k * 0.3); }
    else if (f.k === "ring") { f.o.material.opacity = 0.5 * (1 - k); f.o.scale.setScalar(1 + k * 0.3); }
    else if (f.k === "puff") f.o.children.forEach((s) => { s.position.set(s.userData.dir.x * k * 45, 40 + s.userData.dir.y * k * 45, s.userData.dir.z * k * 45); s.material.opacity = 1 - k; s.scale.setScalar(1 - k * 0.4); });
  }
}

const dmgLayer = $("#dmgLayer");
const tmpV = new THREE.Vector3();
function dmgText(x, y, txt, cls) {
  tmpV.set(x, 95, y).project(camera);
  if (tmpV.z > 1) return;
  const el = document.createElement("div");
  el.className = "dmg " + (cls || "");
  el.textContent = txt;
  el.style.left = ((tmpV.x + 1) / 2) * innerWidth + (Math.random() * 30 - 15) + "px";
  el.style.top = ((1 - tmpV.y) / 2) * innerHeight + "px";
  dmgLayer.appendChild(el);
  setTimeout(() => el.remove(), 760);
}
// fighting words over the head, comic-book style
const HITS = ["പടേ!", "ഠേ!", "ഡിഷ്യും!", "പ്ടക്ക്!", "ഠപ്പേ!"];
function comic(x, y, txt) {
  tmpV.set(x, SK.heightAt(MAP, x, y) + 78, y).project(camera); if (tmpV.z > 1) return; const el = document.createElement("div"); el.className = "dmg comic"; el.textContent = txt; el.lang = "ml";
  el.style.left = ((tmpV.x + 1) / 2) * innerWidth + (Math.random() * 50 - 25) + "px"; el.style.top = ((1 - tmpV.y) / 2) * innerHeight + "px"; el.style.rotate = `${Math.random() * 24 - 12}deg`; dmgLayer.appendChild(el); setTimeout(() => el.remove(), 760);
}
// ---------------- walking, running and free-hand fighting (Adventure) ----------------
const gait = { run: 0, lock: false, step: 0, on: false }, fist = { at: 0, n: 0, last: 0, press: false, chapAt: 0, slap: false };
function footstep(moved, dt, swim) { gait.step += moved; const v = moved / Math.max(dt, 0.001), L = v > 120 ? 34 : 23; if (gait.step > L) { gait.step = 0; if (!swim && v > 25 && performance.now() - myJumpAt > 600) sfx("step", null, null, v > 120 ? 1 : 0.45); } }
const chapOn = () => { const m = latest && latest.players.find((p) => p.id === myId); return !!(m && m.ch); };
const freeHands = () => { const m = latest && inGame && curMode === "adventure" && latest.phase === "playing" && latest.players.find((p) => p.id === myId); return m && m.al && !m.cr && m.tn == null && !m.fl && m.w === "kai" && !m.pr && m.el == null && !m.ml ? m : null; };
function strikeNow(k) {
  const m = freeHands(), now = performance.now(), S = SK.STRIKES[k]; if (!m || now < fist.at || now < (me.downTill || 0) || SK.inWater(MAP, me.x, me.y)) return; fist.at = now + S.cd; const T = k === "throw", R = T ? S.r : S.r + 26;
  // aim help: the nearest person in front of the camera takes the blow
  let a = view.yaw, ped = street ? street.aim(me.x, me.y, a, R) : null, bd = ped ? Math.hypot(ped.x - me.x, ped.z - me.y) : R, tx = ped && ped.x, ty = ped && ped.z;
  for (const q of latest.players) { if (q.id === myId || !q.al || q.cr || q.tn != null) continue; const dx = q.x - me.x, dy = q.y - me.y, d = Math.hypot(dx, dy); if (d < bd && dx * Math.cos(a) + dy * Math.sin(a) > d * 0.35) { bd = d; tx = q.x; ty = q.y; ped = null; } }
  for (const q of latest.th || []) { if (q[4] <= 0) continue; const dx = q[1] - me.x, dy = q[2] - me.y, d = Math.hypot(dx, dy); if (d < bd && dx * Math.cos(a) + dy * Math.sin(a) > d * 0.2) { bd = d; tx = q[1]; ty = q[2]; ped = null; } }
  if (tx != null) a = Math.atan2(ty - me.y, tx - me.x); socket.emit("strike", k, +a.toFixed(3)); const av = avatars.get(myId); if (av) av.strike(k, a); sfx("swish");
  setTimeout(() => {
    if (!inGame || !street) return; const land = () => { const h = !ped ? null : T ? ped.live && street.strike(ped.x - Math.cos(a) * 30, ped.z - Math.sin(a) * 30, a, 60, 1.5, true) : street.strike(me.x, me.y, a, R, S.dmg / 9, k === "chap"); if (!h) return; sfx(k === "slap" || k === "chap" || T ? "slap" : "punch", h.x, h.z); comic(h.x, h.z, HITS[Math.floor(Math.random() * HITS.length)]); shake = Math.max(shake, h.down ? 6 : 3); hitMarker(); if (navigator.vibrate && isTouch) navigator.vibrate(h.down ? 45 : 18); if (h.down) socket.emit("civ_down"); };
    if (T && ped) setTimeout(land, Math.hypot(ped.x - me.x, ped.z - me.y) / 650 * 1000); else land();
  }, S.at);
}
function chapToggle() { const now = performance.now(); if (now < fist.chapAt || !freeHands()) return; fist.chapAt = now + 700; socket.emit("chappal", (r) => { if (r && r.why === "gone") pushFeed(`🩴 Your chappal comes back in ${r.s}s`, "info"); else if (r && r.ok) fist.at = Math.max(fist.at, performance.now() + 650); }); }
function second() { strikeNow(chapOn() ? "throw" : "slap"); }
// the main button: right, left, slap, kick. With a chappal in the hand it is always the chappal
function fightInput(down) { if (down && freeHands()) { const now = performance.now(); if (now >= fist.at) { if (now - fist.last > 1500) fist.n = 0; fist.last = now; strikeNow(chapOn() ? "chap" : ["punchR", "punchL", "slap", "kick"][fist.n++ % 4]); } } }
let handKey = "";
function handButtons(m) {
  const f = !!freeHands(), c = !!(m && m.ch), key = `${f}${c}${curMode}`; if (key === handKey) return; handKey = key; document.body.classList.toggle("free-hands", f && !c); if (curMode !== "adventure") return; $("#chapBtn").classList.toggle("hidden", !f); $("#throwBtn").classList.toggle("hidden", !f); $("#chapBtn").classList.toggle("sel", c); $("#throwBtn").textContent = c ? "🎯" : "🖐️"; $("#throwBtn").setAttribute("aria-label", c ? "Throw the chappal" : "Slap"); $("#fireBtn").textContent = f ? (c ? "🩴" : "👊") : "FIRE"; $("#fireBtn").classList.toggle("hand", f); $("#reloadBtn").classList.toggle("hidden", f);
}
// your own layout of the screen
const hud = createHud({ isTouch, store, onToggle: (on) => { if (on && document.pointerLockElement) document.exitPointerLock(); keys.clear(); mouseDown = false; stopStick(); touchIn.fire = false; } });
const editHud = () => hud.edit();
let chTimer = 0;
function kickCrosshair() { const c = $("#crosshair"); c.classList.add("fire"); clearTimeout(chTimer); chTimer = setTimeout(() => c.classList.remove("fire"), 90); }
let hmTimer = 0;
function hitMarker() { const c = $("#crosshair"); c.classList.add("hit"); clearTimeout(hmTimer); hmTimer = setTimeout(() => c.classList.remove("hit"), 160); }
function hurtFlash() { pad.rumble(0.6, 180); const d = $("#hurt"); d.classList.remove("on"); void d.offsetWidth; d.classList.add("on"); }

// ---------------- input ----------------
const keys = new Set();
let mouseDown = false, wantReload = false, wantSwap = false, wantJump = false, myJumpAt = -9999, wantE = false;
let myDg = null;
// Xbox and PlayStation controllers (gamepad.js)
const pad = createPad({
  inGame: () => inGame, mode: () => curMode, board: () => !!BOARD[curMode], chat: () => chatOpen, closeChat, sfx, second: () => { audioInit(); second(); }, hands: () => !!freeHands(), mission: () => !!(latest && latest.mission),
  jailed: () => { const m = latest && latest.players && latest.players.find((p) => p.id === myId); return !!(m && m.jl > 0); }, photo: (x, y) => phone && phone.look(x, y),
  look: (x, y) => { if (story && story.talking) return; view.yaw += x; view.pitch = Math.max(-0.35, Math.min(0.75, view.pitch + y)); },
  disguise: (s) => { if (myRole !== "h") return; const L = SK.DISGUISES, i = L.findIndex((q) => q.id === myDg); setDisguise(L[(Math.max(i, s < 0 ? 0 : -1) + s + L.length) % L.length].id); },
});
function setDisguise(id) { myDg = id; renderDgBar(); sfx("coin"); }
function renderDgBar() {
  $("#dgBar").innerHTML = SK.DISGUISES.map((d) => `<button class="dg ${d.id === myDg ? "on" : ""}" data-dg="${d.id}" title="${d.name} (${d.key})"><span>${d.emoji}</span><small>${isTouch ? d.name : d.key}</small></button>`).join("");
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-dg]"); if (b) setDisguise(b.dataset.dg); });
const myDrive = { x: 0, y: 0, h: 0, vx: 0, vy: 0, s: 0, veh: "auto", id: 0, ready: false };
function doJump() {
  const now = performance.now();
  if (now - myJumpAt < 750 || !inGame) return;
  myJumpAt = now; wantJump = true;
}
const JUMP_MS = 600, JUMP_H = 60;
const jumpY = (ms) => (ms >= 0 && ms < JUMP_MS ? 4 * JUMP_H * (ms / JUMP_MS) * (1 - ms / JUMP_MS) : 0);
const touchIn = { mx: 0, my: 0, fire: false, lookId: null, lx: 0, ly: 0 };
const SENS = 0.0024, TOUCH_SENS = 0.0065;

addEventListener("keydown", (e) => {
  if (!inGame) return;
  if (chatOpen) return;
  if (curMode === "adventure" && !hud.open && house && !e.repeat && !(phone && phone.open) && $("#storeUi").classList.contains("hidden") && house.key(e.code)) { e.preventDefault(); return; }
  if (curMode === "adventure" && !hud.open && phone && !e.repeat && !(story && story.talking) && phone.key(e.code)) { e.preventDefault(); return; }
  if (curMode === "adventure" && !hud.open && story && !(e.repeat) && story.key(e.code)) { e.preventDefault(); audioInit(); return; }
  if (story && story.talking) { e.preventDefault(); return; }
  if (curMode === "adventure" && !hud.open && $("#storeUi").classList.contains("hidden") && !e.repeat && poo && poo.key(e.code)) { e.preventDefault(); audioInit(); return; }
  if (curMode === "adventure" && (e.code === "Enter" || e.code === "KeyT") && $("#storeUi").classList.contains("hidden")) { e.preventDefault(); openChat(); return; }
  if (BOARD[curMode]) {
    if (e.repeat) return; // holding a key down doesn't count as many taps
    const bg = BOARD[curMode];
    if (e.code === "Space" || e.code === "Enter" || e.code === "KeyR") { e.preventDefault(); audioInit(); bg.roll(); }
    if (bg.key) bg.key(e.code, true);
    if (/^Arrow/.test(e.code)) e.preventDefault();
    if (e.code === "KeyH" || e.code === "F1") { e.preventDefault(); toggleHelp(); }
    if (e.code === "KeyN") { muted = !muted; store.set("muted", muted); }
    return;
  }
  keys.add(e.code);
  if (e.code === "KeyR") wantReload = true;
  if (e.code === "KeyQ") { if (curMode === "police") wantAbility = true; else wantSwap = true; }
  if (e.code === "KeyE") pressE();
  if (e.code === "KeyC" && curMode === "adventure" && !e.repeat) { audioInit(); chapToggle(); }
  if (e.code === "KeyZ" && curMode === "adventure") strikeNow(chapOn() ? "chap" : "kick");
  if (e.code === "KeyV" && rideView.on) rideView.out = !rideView.out;
  if (e.code === "KeyX" && curMode === "adventure") { audioInit(); sfx("horn"); }
  if (e.code === "KeyB" && curMode === "adventure") socket.emit("taxi", (r) => { if (r && r.ok && r.cancelled) pushFeed("🚕 Taxi ride cancelled", "info"); });
  if (e.code === "KeyK" && curMode === "adventure") socket.emit("fish", (r) => { if (r && !r.ok && r.why === "water") pushFeed("🎣 Go near the sea, lake, or a boat to fish!", "info"); });
  if (e.code === "KeyP" && curMode === "adventure") toggleLowGfx();
  if (e.code === "KeyU" && curMode === "adventure") { audioInit(); toggleRadio(); }
  if (e.code === "KeyG" && (curMode === "shoot" || curMode === "zombie" || curMode === "adventure")) { e.preventDefault(); toggleGtaWheel(); return; }
  if (curMode !== "hide" && /^Digit[1-9]$/.test(e.code) && (curMode === "shoot" || curMode === "zombie" || curMode === "adventure")) {
    const ownedW = store.get("owned-w", ["pistol"]);
    const wId = ownedW[+e.code.slice(5) - 1];
    if (wId && WEAPONS[wId]) equipGun(wId);
  }
  if (e.code === "KeyF" && curMode === "adventure" && latest) { const m = latest.players.find((p) => p.id === myId); if (m && m.jl > 0) socket.emit("jail", "fine", (r) => { if (r && !r.ok && r.why === "coins") pushFeed("Need ₹100 coins to pay the fine!", "info"); }); }
  if (e.code === "Escape" && !$("#storeUi").classList.contains("hidden")) closeStore();
  if (curMode === "hide" && myRole === "h" && /^Digit[1-7]$/.test(e.code)) setDisguise(SK.DISGUISES[+e.code.slice(5) - 1].id);
  if (e.code === "Space" && curMode !== "race") { e.preventDefault(); doJump(); }
  if (e.code === "KeyH" || e.code === "F1") { e.preventDefault(); toggleHelp(); }
  if (e.code === "Tab") { e.preventDefault(); openSb(true); }
  if (e.code === "KeyN") { muted = !muted; store.set("muted", muted); }
  if (e.code === "KeyM") toggleMap();
});
addEventListener("keyup", (e) => { keys.delete(e.code); if (e.code === "Tab") openSb(false); const bg = inGame && BOARD[curMode]; if (bg && bg.key) bg.key(e.code, false); });
addEventListener("blur", () => { keys.clear(); mouseDown = false; });

cv.addEventListener("mousedown", (e) => {
  if (!inGame || isTouch) return;
  audioInit();
  if (curMode === "race" || BOARD[curMode]) return;
  if (document.pointerLockElement !== cv) { cv.requestPointerLock?.(); return; }
  if (story && story.talking) { story.click(); return; }
  if (e.button === 0) { mouseDown = true; if (poo) poo.tap(); }
  if (e.button === 2 && curMode === "adventure") second();
});
addEventListener("mouseup", () => (mouseDown = false));
cv.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("pointerlockchange", () => {
  const locked = document.pointerLockElement === cv;
  $("#lockHint").classList.toggle("hidden", locked || !inGame || isTouch || curMode === "race");
  if (!locked) mouseDown = false;
});
addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== cv) return;
  view.yaw += e.movementX * SENS;
  view.pitch = Math.max(-0.35, Math.min(0.75, view.pitch + e.movementY * SENS));
});

// touch: left stick to move, right side to look, FIRE buttons
const stickL = $("#stickL");
let stickId = null;
function stickVec(t) {
  const r = stickL.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2;
  let dx = t.clientX - cx, dy = t.clientY - cy; const d = Math.hypot(dx, dy);
  if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
  stickL.firstElementChild.style.transform = `translate(${dx}px, ${dy}px)`;
  touchIn.mx = dx / max; touchIn.my = dy / max;
  if (curMode === "adventure") { gait.lock = t.clientY - cy < -max * 1.75 && Math.abs(t.clientX - cx) < max * 1.2; stickL.classList.toggle("lock", gait.lock); stickL.classList.toggle("run", Math.hypot(touchIn.mx, touchIn.my) > 0.84); }
}
function stopStick() { stickId = null; gait.lock = false; touchIn.mx = touchIn.my = 0; stickL.classList.remove("lock", "run"); stickL.firstElementChild.style.transform = ""; }
// the stick can be moved anywhere: it owns the left side of the screen, or just the space around it when it sits elsewhere
function onStick(t) { const r = stickL.getBoundingClientRect(); if (!r.width) return t.clientX < innerWidth * 0.42; if (r.left + r.width / 2 < innerWidth * 0.42) return t.clientX < innerWidth * 0.42; return Math.hypot(t.clientX - r.left - r.width / 2, t.clientY - r.top - r.height / 2) < r.width * 0.8; }
addEventListener("touchstart", (e) => {
  if (!inGame || hud.open || phone && phone.cam) return;
  audioInit();
  for (const t of e.changedTouches) {
    if (t.target.closest && t.target.closest("button, #phone, .ph-come, #phRing, #hmDeco, #hmList")) continue;
    const on = onStick(t);
    if (on && stickId == null) { stickId = t.identifier; stickVec(t); }
    else if (!on && touchIn.lookId == null) { touchIn.lookId = t.identifier; touchIn.lx = t.clientX; touchIn.ly = t.clientY; }
  }
}, { passive: true });
addEventListener("touchmove", (e) => {
  if (!inGame) return;
  for (const t of e.changedTouches) {
    if (t.identifier === stickId) stickVec(t);
    else if (t.identifier === touchIn.lookId) {
      view.yaw += (t.clientX - touchIn.lx) * TOUCH_SENS;
      view.pitch = Math.max(-0.35, Math.min(0.75, view.pitch + (t.clientY - touchIn.ly) * TOUCH_SENS));
      touchIn.lx = t.clientX; touchIn.ly = t.clientY;
    }
  }
}, { passive: true });
const endTouch = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === stickId) { if (gait.lock) { stickId = null; touchIn.mx = 0; touchIn.my = -1; } else stopStick(); }
    if (t.identifier === touchIn.lookId) touchIn.lookId = null;
  }
};
addEventListener("touchend", endTouch);
addEventListener("touchcancel", endTouch);
for (const id of ["#fireBtn", "#fireBtnL"]) {
  const b = $(id);
  // fire button also works as a look pad while held
  b.addEventListener("touchstart", (e) => { e.preventDefault(); touchIn.fire = true; b.classList.add("on"); const t = e.changedTouches[0]; b._t = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: false });
  b.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) if (b._t && t.identifier === b._t.id) {
      view.yaw += (t.clientX - b._t.x) * TOUCH_SENS; view.pitch = Math.max(-0.35, Math.min(0.75, view.pitch + (t.clientY - b._t.y) * TOUCH_SENS));
      b._t.x = t.clientX; b._t.y = t.clientY;
    }
  }, { passive: true });
  const up = () => { touchIn.fire = false; b.classList.remove("on"); b._t = null; };
  b.addEventListener("touchend", up); b.addEventListener("touchcancel", up);
}
$("#reloadBtn").onclick = () => (wantReload = true);
$("#chapBtn").addEventListener("touchstart", (e) => { e.preventDefault(); audioInit(); chapToggle(); }, { passive: false }); $("#throwBtn").addEventListener("touchstart", (e) => { e.preventDefault(); audioInit(); second(); }, { passive: false });
$("#chapBtn").onclick = () => chapToggle(); $("#throwBtn").onclick = () => second();
$("#swapBtn").onclick = () => (wantSwap = true);
$("#carBtn").onclick = () => pressE();
$("#rideCam").onclick = () => { rideView.out = !rideView.out; };
let wantAbility = false, lastFireDown = false;
// blocked at a gate: say why, not more than once every few seconds
let gateAt = 0;
function gateStop(w) { const n = performance.now(); if (n - gateAt < 3500) return; gateAt = n; sfx("bell", null, null, 0.12); pushFeed({ rail: "🎫 Ticket holders only. Buy a ticket at the counter in the hall", metro: "Ⓜ️ Buy a ticket at the kiosk beside the gates first", tte: "🧑‍✈️ Show your ticket to the examiner (TTE) first", air: "✈️ Passengers only. Buy a ticket at the counter" }[w] || "", "info"); }
// tickets, platforms, trains and flights: what the button does where you stand
function ticketPrompt(m, k) {
  const tip = (html, btn, act) => { actKind = act || "none"; $("#carTip").classList.remove("hidden"); $("#carTip").classList.add("travel"); $("#carTip").innerHTML = html; $("#carBtn").classList.toggle("hidden", !btn); if (btn) $("#carBtn").textContent = btn; return true; };
  const sec = world.rail ? world.rail.sec : Date.now() / 1000, mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`, nm = (s) => `<b>${esc(s.name)}</b> <span lang="ml">${esc(s.ml)}</span>`;
  $("#rideCam").classList.toggle("hidden", !(m.tn != null || m.fl));
  if (m.fl) { const q = SK.flightPose(MAP.airports[m.fl[0]], m.fl[1], sec), to = MAP.airports[m.fk ? m.fk[1] : 0]; return tip(`✈️ ${q.phase === "boarding" ? "Boarding. The door closes soon" : q.phase === "takeoff" ? "Take-off!" : "Taxiing to the runway"} · to <b>${esc(to.name)}</b>`, "⏩ Skip to landing", "flyskip"); }
  if (m.tn != null) {
    const metro = !!m.mtr, q = metro ? SK.metroPose(MAP.metro, m.tn, sec) : SK.railPose(MAP, m.tn, sec), S = metro ? MAP.metro.stations : MAP.stations, t = metro ? m.mt : m.tk, dest = t && S[t[1]];
    if (q.at >= 0) { const mine = t && t[1] === q.at; return tip(`${metro ? "🚇" : "🚆"} ${nm(S[q.at])} · ${mine ? "<b>your station!</b> " : ""}${k("E")} to get off (${Math.ceil(q.left)}s)`, mine ? "🚶 Get off here" : "🚶 Get off", "trainoff"); }
    if (q.turn) return tip(`${metro ? "🚇" : "🚆"} The train is turning round for its way back`, "", "none");
    return tip(`${metro ? "🚇 Next" : "🚆 Next stop"}: ${nm(S[Math.max(0, q.next)])} · ${mmss(q.left)}${dest ? ` · 🎫 ${esc(dest.name)}` : ""}`, "", "none");
  }
  const side = (S, dir, here, t, metro) => {      // standing on a platform
    if (!t) return tip("🎫 You need a ticket to travel", "", "none"); const want = Math.sign(t[1] - here); if (!want) return metro ? tip("🚇 Take the escalator or the stairs down to the street", "", "none") : null;
    if (want !== dir) return tip(metro ? `↔️ Trains to ${nm(S[t[1]])} leave from the platform opposite. Go down and come up on the other side` : `↔️ Trains to ${nm(S[t[1]])} leave from <b>platform ${want > 0 ? 1 : 2}</b>. Cross by the foot bridge`, "", "none");
    const e = metro ? SK.metroEta(MAP.metro, here, dir, sec) : SK.railEta(MAP, here, dir, sec);
    return e <= 0 ? tip(`${metro ? "🚇 The metro" : "🚆 The Kerala Express"} is here! ${k("E")} to get in · to ${nm(S[t[1]])}`, "🚪 Get in", "board") : tip(`⏳ ${metro ? "Metro" : "Kerala Express"} to ${nm(S[t[1]])} in <b>${mmss(e)}</b>. Wait on the platform`, "", "none"); };
  if (me.lv > 0 && me.lv < 100) { const h = (me.lv - 1) >> 1, dir = (me.lv - 1) & 1 ? -1 : 1, S = MAP.metro.stations[h], [u, v] = SK.mLoc(S, me.x, me.y); if (Math.abs(v) > 165) return tip(`Ⓜ️ ${nm(S)} · ${u > 0 ? "escalator" : "stairs"} ${dir > 0 ? "to platform 1" : "to platform 2"}`, "", "none"); return side(MAP.metro.stations, dir, h, m.mt, true); }
  if (me.lv >= 300) return false;
  if (me.lv > 100) return tip("🌉 Foot bridge", "", "none");
  const s = SK.yardAt(MAP, me.x, me.y);
  if (s >= 0) { const S = MAP.stations[s], u = me.x - S.x, v = me.y - S.y; if (SK.inYard(S, u, v)) {
    if (m.ro) return tip("✅ Ticket checked. You can go out", "", "none");
    if (Math.hypot(u - 300, v - 60) < 110 && !(m.tk && m.tk[0] === s && !m.tk[2] && u < 0)) return tip(`🧑‍✈️ TTE at the exit · ${k("E")} to show your ticket${m.tk ? "" : " (you have none)"}`, "🎫 Show ticket", "tte");
    if (m.tk && m.tk[2] && m.tk[1] === s) return tip(`📍 You have arrived at ${nm(S)}. Show your ticket to the TTE at the exit${u < 0 ? " (cross the foot bridge)" : ""}`, "", "none");
    return side(MAP.stations, u > 0 ? 1 : -1, s, m.tk, false) || false; } }
  if (m.fk) { const A = MAP.airports[m.fk[0]]; if (A && me.x > A.tx && me.x < A.tx + 135 && me.y > A.ty && me.y < A.ty + A.th) {
    let best = null; for (const slot of [0, 1]) { const q = SK.flightPose(A, slot, sec), g = slot ? 2 : 0; for (let t = 0; t < 230; t += 2) { const z = t ? SK.flightPose(A, slot, sec + t) : q; if (z.phase === "boarding" && z.dock > 0.95) { if (!best || t < best.t) best = { t, g, slot, y: A.y + A.stands[g] - 170 }; break; } } }
    if (best) { const near = Math.abs(me.y - best.y) < 260; return best.t < 1 ? near ? tip(`🛫 Gate ${best.g + 1} · boarding to <b>${esc(MAP.airports[m.fk[1]].name)}</b> · ${k("E")} to board`, "🛫 Board", "flyboard") : tip(`🛫 Boarding now at <b>Gate ${best.g + 1}</b>. Walk ${best.y < me.y ? "north" : "south"} along the glass`, "", "none") : tip(`⏳ Flight to <b>${esc(MAP.airports[m.fk[1]].name)}</b> boards at Gate ${best.g + 1} in <b>${mmss(best.t)}</b>`, "", "none"); } } }
  return false;
}
function pressE() {
  if (curMode === "adventure" && (actKind === "pooram" || actKind === "story" || actKind === "house-in") && actStore) { audioInit(); actStore(); return; }
  if (curMode === "adventure" && latest && latest.portal) { socket.emit("portal_join", false, () => {}); return; }
  if (curMode === "adventure" && actKind === "garage" && actStore) {
    socket.emit("garage", vehicle || "jeep", (r) => { if (r && r.ok) pushFeed(`🚙 Spawned ${r.veh} at your home!`, "me"); });
    return;
  }
  if (curMode === "adventure" && actKind === "house" && actStore) {
    wallet = store.get("wallet", 0);
    if (wallet < actStore.price) { pushFeed(`Need ${actStore.price} 🪙 to buy ${actStore.name}!`, "info"); return; }
    socket.emit("buy_house", actStore.id, (r) => { if (r && r.ok) { store.set("wallet", wallet - actStore.price); } });
    return;
  }
  if (curMode === "adventure" && actKind === "store" && actStore) { openStore(actStore); return; }
  if (curMode === "adventure" && actKind === "sit" && actStore) { socket.emit("sit", MAP.chairs.indexOf(actStore)); return; }
  if (curMode === "adventure" && actKind === "plotbuy" && actStore) {
    if (!account.get()) { pushFeed("👤 Log in (on the home screen) to buy a house. It stays in your name.", "info"); return; }
    const plot = actStore; account.push(true);
    setTimeout(() => socket.emit("plot_buy", plot.id, (r) => {
      if (r && r.ok) { store.set("wallet", r.wallet); wallet = r.wallet; sfx("coin"); queueAnnounce(`🏡 ${plot.name} is yours!`, "Your name is on the gate. Walk to the front door to go inside 🚪"); }
      else pushFeed(r && r.why === "money" ? `Need ${plot.price} 🪙 (you have ${store.get("wallet", 0)})` : r && r.why === "sold" ? "Someone just bought it" : r && r.why === "max" ? "You can own up to 3 houses" : r && r.why === "far" ? "Stand at the gate" : "Can't buy that now", "info");
    }), 300);
    return;
  }
  if (curMode === "adventure" && actKind === "plotgarage" && actStore) {
    socket.emit("home_garage", actStore.id, vehicle && VEHICLES[vehicle] && !VEHICLES[vehicle].air ? vehicle : "jeep", (r) => { if (r && r.ok) pushFeed(`🚙 Your ${r.veh} is at the gate · energy topped up`, "me"); });
    return;
  }
  if (curMode === "adventure" && actKind === "pickgun" && actStore) {
    const id = takeGun(actStore.st);
    if (id) { const ow = store.get("owned-w", ["pistol"]); if (!ow.includes(id)) { ow.push(id); store.set("owned-w", ow); } equipGun(id); sfx("coin"); pushFeed(`${WEAPONS[id].emoji} You picked up the ${esc(WEAPONS[id].name)}`, "me"); lastGtaKey = ""; }
    return;
  }
  if (curMode === "adventure" && actKind === "none") return;
  if (curMode === "adventure" && actKind === "board") {
    socket.emit("train_board", (r) => { if (r && r.ok) { sfx("bell", null, null, 0.2); rideView.out = false; pushFeed(r.line === "metro" ? `🚇 On the metro to ${esc(r.to)}` : `🚆 On the Kerala Express to ${esc(r.to)}. Get off when it stops there!`, "me"); } else pushFeed({ none: "The train has just left. Wait for the next one", dir: "This platform is for the other direction. Take the stairs across", ticket: "Buy a ticket first 🎫" }[r && r.why] || "Go closer to the train", "info"); });
    return;
  }
  if (curMode === "adventure" && actKind === "tte") {
    socket.emit("show_ticket", (r) => {
      if (!r || !r.ok) { pushFeed("Go to the examiner at the exit gate", "info"); return; }
      const pay = (n) => { wallet = Math.max(0, store.get("wallet", 0) - n); store.set("wallet", wallet); };
      if (r.res === "good") { sfx("coin"); queueAnnounce("🎫 Ticket checked", "നന്ദി! പുറത്തേക്ക് പോകാം"); speakMl("ടിക്കറ്റ് ശരിയാണ്. നന്ദി"); }
      else if (r.res === "back") pushFeed("🎫 The examiner took back your unused ticket. You may leave", "me");
      else { pay(r.fine); speakMl("ടിക്കറ്റ് എവിടെ? ഫൈൻ അടയ്ക്കണം"); pushFeed(r.res === "none" ? `🧑‍✈️ TTE: "ടിക്കറ്റ് എവിടെ?" Fine ${r.fine} 🪙. You may leave` : `🧑‍✈️ This isn't the station on your ticket. Excess fare ${r.fine} 🪙. You may leave`, "info"); }
    }); return;
  }
  if (curMode === "adventure" && actKind === "flyboard") { socket.emit("fly_board", (r) => { if (r && r.ok) { rideView.out = false; sfx("bell", null, null, 0.2); queueAnnounce("✈️ Welcome aboard", "സീറ്റ് ബെൽറ്റ് ധരിക്കുക"); } else pushFeed("The doors have closed. Wait for the next flight", "info"); }); return; }
  if (curMode === "adventure" && actKind === "flyskip") { socket.emit("fly_skip"); return; }
  if (curMode === "adventure" && actKind === "pray" && actStore) {
    const shr = actStore;
    view.yaw = shr.a;                                   // turn to face the sreekovil
    audioInit(); sfx("bell", "temple", null, 0.22);
    socket.emit("pray", (r) => {
      if (!r || !r.ok) return;
      pushFeed(r.again ? `🙏 ${r.name} · <span lang="ml">${r.ml}</span>` : `🙏 <span lang="ml">${r.ml} അനുഗ്രഹിക്കട്ടെ</span> · +30 ⚡ · +25 points`, "me");
      setTimeout(() => sfx("bell", "temple", null, 0.18), 900);
    });
    return;
  }
  wantE = true;
}
$("#jumpBtn").addEventListener("touchstart", (e) => { e.preventDefault(); doJump(); }, { passive: false });
$("#jumpBtn").onclick = doJump;
const raceBtn = { L: false, R: false, gas: false, brake: false, reset: false };
for (const [id, k] of [["#steerL", "L"], ["#steerR", "R"], ["#gasBtn", "gas"], ["#brakeBtn", "brake"]]) {
  const b = $(id);
  const on = (e) => { e.preventDefault(); raceBtn[k] = true; b.classList.add("on"); };
  const off = () => { raceBtn[k] = false; b.classList.remove("on"); };
  b.addEventListener("touchstart", on, { passive: false }); b.addEventListener("touchend", off); b.addEventListener("touchcancel", off);
  b.addEventListener("mousedown", on); b.addEventListener("mouseup", off); b.addEventListener("mouseleave", off);
}
$("#resetBtn").onclick = () => (raceBtn.reset = true);
function readRaceInput() {
  let th = 0, st = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp") || raceBtn.gas) th += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown") || keys.has("Space") || raceBtn.brake) th -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft") || raceBtn.L) st -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight") || raceBtn.R) st += 1;
  const reset = wantReload || raceBtn.reset;
  wantReload = false; raceBtn.reset = false;
  th = Math.max(-1, Math.min(1, th + pad.th)); st = Math.max(-1, Math.min(1, st + pad.st));
  return { th, st, reset };
}
$("#scoreBtn").onclick = () => openSb(!sbOpen);
// on phones the leaderboard itself opens the full scoreboard (the 🏆 button is hidden there)
$("#board").addEventListener("click", () => { if (isTouch) openSb(!sbOpen); });

const raycaster = new THREE.Raycaster();
const camDir = new THREE.Vector3();
function readInput() {
  let f = 0, s = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) s -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) s += 1;
  if (touchIn.mx || touchIn.my) { f = -touchIn.my; s = touchIn.mx; }
  const padded = !!(pad.mx || pad.my); if (padded) { f = -pad.my; s = pad.mx; }
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
  let mx = f * cy - s * sy, my = f * sy + s * cy;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  // Adventure: a normal push walks. Shift, or the stick pushed right out, runs
  if (curMode === "adventure" && len > 0) {
    const touch = padded || !!(touchIn.mx || touchIn.my), q = Math.min(1, len), run = touch ? gait.lock || pad.run || q > 0.84 : keys.has("ShiftLeft") || keys.has("ShiftRight"), want = performance.now() < (me.downTill || 0) || touch && q < 0.12 ? 0 : run ? 1 : touch ? SK.WALK * Math.min(1, 0.45 + q * 0.75) : SK.WALK;
    gait.on = run && want > 0; gait.k = want ? want : 0; mx = mx / q * gait.k; my = my / q * gait.k;
  } else gait.on = false;
  // aim: where the crosshair ray hits, seen from the gun
  let a = view.yaw;
  camera.getWorldDirection(camDir);
  raycaster.set(camera.position, camDir);
  raycaster.far = 2500;
  const hit = raycaster.intersectObjects(aimTargets(), false)[0];
  const target = hit ? hit.point : camera.position.clone().addScaledVector(camDir, 2000);
  if (Math.hypot(target.x - me.x, target.z - me.y) > 40) a = Math.atan2(target.z - me.y, target.x - me.x);
  if (story && story.talking || phone && phone.cam) return { mx: 0, my: 0, a, fire: false };
  const fire = pad.fire || (isTouch ? touchIn.fire : mouseDown && document.pointerLockElement === cv);
  return { mx, my, a, fire };
}
function aimTargets() {
  const list = solidsNear(me.x, me.y).slice();
  for (const av of avatars.values()) if (av.id !== myId && av.root.visible) list.push(...av.body.children);
  return list;
}

// ---------------- camera ----------------
const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3(), camRay = new THREE.Raycaster();
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), lookDir = new THREE.Vector3();
const meFloor = () => (MAP.floorAt ? MAP.floorAt({ x: me.x, y: me.y, lv: me.lv }) : null);
function updateCamera(dt) {
  if (story && story.talking && curMode === "adventure" && story.camera(camera, dt)) { placeSun(me.x, me.y); return; }
  if (phone && phone.cam && curMode === "adventure" && phone.camera(camera)) { placeSun(me.x, me.y); return; }
  if (curMode === "adventure" && rideCamera(latest && latest.players.find((p) => p.id === myId))) return;
  const swim = SK.inWater(MAP, me.x, me.y);
  const cyw = Math.cos(view.yaw), syw = Math.sin(view.yaw);
  fwd.set(cyw, 0, syw); right.set(-syw, 0, cyw);
  const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
  lookDir.set(cyw * cp, -sp, syw * cp);
  const vx = me.x + visOff.x, vy = me.y + visOff.y;
  const mnE = curMode === "adventure" && poo && poo.playing && latest ? latest.players.find((p) => p.id === myId) : null, onE = !!(mnE && mnE.el != null);
  const ps = PS(), base = (MAP.floorAt && meFloor() != null ? meFloor() : SK.heightAt(MAP, vx, vy)) + (onE ? 96 : 0);
  camTarget.set(vx, (swim ? 44 : 90) * ps + base + jumpY(performance.now() - myJumpAt) * 0.5 + (gait.run > 0.05 ? Math.sin(performance.now() / 88) * 1.1 * ps * gait.run : 0), vy).addScaledVector(right, 34 * ps);
  let dist = (onE ? (mnE.el < 7 ? 105 : 170) : 205) * ps;
  camRay.set(camTarget, lookDir.clone().negate());
  camRay.far = dist;
  const hit = camRay.intersectObjects(solidsNear(me.x, me.y), false)[0];
  if (hit && !onE) dist = Math.max(30 * ps, hit.distance - 10 * ps);
  camPos.copy(camTarget).addScaledVector(lookDir, -dist);
  // not inside an elephant
  if (MAP.thrissur && !onE && Math.hypot(vx - MAP.thrissur.cx, vy - MAP.thrissur.cy - 930) < 700) for (let n = 0; n < 7 && MAP.thrissur.elephants.some((e) => Math.abs(camPos.x - e.x) < 34 && Math.abs(camPos.z - e.y) < 82); n++) { dist *= 0.76; camPos.copy(camTarget).addScaledVector(lookDir, -dist); }
  const groundY = SK.heightAt(MAP, camPos.x, camPos.z);
  if (camPos.y < groundY + 14 * ps) camPos.y = groundY + 14 * ps;
  camera.position.lerp(camPos, Math.min(1, dt * 18));
  if (shake > 0.2) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake *= 0.85; }
  camera.lookAt(camTarget.clone().addScaledVector(lookDir, 300));
  // keep the sun's shadow box centred on us
  placeSun(me.x, me.y);
}

// ---------------- audio ----------------
let actx = null, muted = store.get("muted", false);
function audioInit() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; } } else if (actx.state === "suspended") actx.resume(); }
function sfx(kind, x, y, arg) {
  if (!actx || muted) return;
  let vol = 0.25;
  if (kind === "bell" || kind === "note") {
    const t0 = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = kind === "bell" ? "sine" : "triangle";
    o.frequency.value = kind === "bell" ? 1760 : arg;
    const v = kind === "bell" ? (Number.isFinite(arg) ? arg : 0.2) : 0.12, len = kind === "bell" ? (x === "temple" ? 1.6 : 0.35) : 0.22;
    if (x === "temple") o.frequency.value = 988;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.002, v), t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + len + 0.02);
    return;
  }
  if (x != null) { const d = Math.hypot(x - me.x, y - me.y); vol = 0.22 * Math.max(0, 1 - d / (kind === "whistle" ? 2600 : 1300)); if (vol < 0.01) return; }
  const t = actx.currentTime;
  if (kind === "melam") {
    // chenda: a hard bright crack with a short low body; elathalam cymbals on every second beat
    const [v, i] = arg, n = Math.floor(actx.sampleRate * 0.09), b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); for (let q = 0; q < n; q++) d[q] = (Math.random() * 2 - 1) * Math.pow(1 - q / n, 4);
    for (const [at2, lv] of [[0, 1], [0.018, 0.5]]) { const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = 1250 + (i % 4 ? 250 : 0); f.Q.value = 1.3; g.gain.value = 0.9 * v * lv; s.connect(f).connect(g).connect(actx.destination); s.start(t + at2); }
    const o = actx.createOscillator(), g = actx.createGain(); o.frequency.setValueAtTime(i % 4 ? 210 : 130, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.12); g.gain.setValueAtTime(0.45 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.17);
    if (i % 2 === 0 && v > 0.1) for (const fq of [3100, 4720, 6230]) { const c = actx.createOscillator(), h = actx.createGain(); c.type = "square"; c.frequency.value = fq; h.gain.setValueAtTime(0.018 * v, t); h.gain.exponentialRampToValueAtTime(0.0004, t + 0.32); c.connect(h).connect(actx.destination); c.start(t); c.stop(t + 0.34); }
    return;
  }
  if (kind === "vedi") {
    // a shell in the sky: a deep thump, then crackle
    const n = Math.floor(actx.sampleRate * 1.1), b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { const u = i / n; q = q * 0.93 + (Math.random() * 2 - 1) * 0.07; d[i] = q * 9 * Math.pow(1 - u, 5) + (u > 0.18 && Math.random() < 0.004 ? (Math.random() * 2 - 1) * 0.5 * (1 - u) : 0); }
    const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = b; g.gain.value = 0.75 * arg * arg; s.connect(g).connect(actx.destination); s.start(t); return;
  }
  if (kind === "slap" || kind === "punch" || kind === "swish" || kind === "step") {
    // a slap is a sharp crack, a punch a dull thud, a swish just air, a step a soft pat
    const [len, type, fq, q, g0, pw] = { slap: [0.11, "bandpass", 1500, 0.8, 3.2, 5], punch: [0.13, "lowpass", 420, 0.7, 4, 3], swish: [0.16, "bandpass", 900, 1.4, 0.35, 1], step: [0.06, "lowpass", 480 + Math.random() * 160, 0.7, 0.42 * (arg || 1), 3] }[kind], n = Math.floor(actx.sampleRate * len), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (kind === "swish" ? Math.sin(Math.PI * i / n) : Math.pow(1 - i / n, pw)); const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); s.buffer = buf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(fq, t); if (kind === "swish") f.frequency.linearRampToValueAtTime(2200, t + len); g.gain.value = vol * g0; s.connect(f).connect(g).connect(actx.destination); s.start(t); return;
  }
  if (kind === "shot" || kind === "boom") {
    const len = kind === "boom" ? 0.6 : 0.11, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = actx.createBufferSource(); src.buffer = buf;
    const f = actx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = kind === "boom" ? 500 : 1900;
    const g = actx.createGain(); g.gain.value = kind === "boom" ? vol * 2.5 : vol;
    src.connect(f).connect(g).connect(actx.destination); src.start(t);
    return;
  }
  if (kind === "whistle") {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(1400, t); o.frequency.linearRampToValueAtTime(2100, t + 0.18); o.frequency.linearRampToValueAtTime(1500, t + 0.4);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 0.9, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.5);
    return;
  }
  if (kind === "horn") {
    for (const f of [340, 425]) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = "sawtooth"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.3);
    }
    return;
  }
  if (kind === "drum") {
    // a chenda thump: a falling low tone with a slap of noise
    const t0 = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(55, t0 + 0.16);
    g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
    o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.24);
    const buf = actx.createBuffer(1, actx.sampleRate * 0.05, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const n = actx.createBufferSource(), f = actx.createBiquadFilter(), ng = actx.createGain();
    n.buffer = buf; f.type = "bandpass"; f.frequency.value = 1800; ng.gain.value = 0.25;
    n.connect(f).connect(ng).connect(actx.destination); n.start(t0);
    return;
  }
  if (kind === "thock") {
    // wood on wood: a short knock, louder for the big hit
    const t0 = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(arg ? 520 : 780, t0); o.frequency.exponentialRampToValueAtTime(arg ? 180 : 300, t0 + 0.08);
    g.gain.setValueAtTime(arg ? 0.5 : 0.3, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
    o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.14);
    return;
  }
  if (kind === "groan") {
    const o = actx.createOscillator(), g = actx.createGain(), f = actx.createBiquadFilter();
    o.type = "sawtooth"; o.frequency.setValueAtTime(110 + Math.random() * 40, t); o.frequency.linearRampToValueAtTime(70, t + 0.9);
    f.type = "lowpass"; f.frequency.value = 500;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 0.8, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    o.connect(f).connect(g).connect(actx.destination); o.start(t); o.stop(t + 1.05);
    return;
  }
  if (kind === "dice") {
    // dice rattling on the tray
    for (let i = 0; i < 6; i++) {
      const at = t + i * 0.09 + Math.random() * 0.03, len = 0.03, buf = actx.createBuffer(1, actx.sampleRate * len, actx.sampleRate), d = buf.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 2);
      const src = actx.createBufferSource(); src.buffer = buf;
      const f = actx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 2400 + Math.random() * 900;
      const g = actx.createGain(); g.gain.value = vol * (1.4 - i * 0.18);
      src.connect(f).connect(g).connect(actx.destination); src.start(at);
    }
    return;
  }
  if (kind === "ladder" || kind === "snake") {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = kind === "ladder" ? "triangle" : "sawtooth";
    o.frequency.setValueAtTime(kind === "ladder" ? 330 : 900, t);
    o.frequency.exponentialRampToValueAtTime(kind === "ladder" ? 990 : 140, t + 1.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 1.25);
    return;
  }
  const tones = { hop: [[520, 0.05]], hit: [[320, 0.05]], kill: [[660, 0.08], [990, 0.12]], coin: [[1200, 0.06], [1600, 0.08]], die: [[220, 0.12], [140, 0.2]] }[kind] || [[440, 0.1]];
  if (kind === "hop") vol *= 0.6;
  let at = t;
  for (const [freq, dur] of tones) {
    const o = actx.createOscillator(); o.type = kind === "die" ? "sawtooth" : "square"; o.frequency.value = freq;
    const og = actx.createGain(); og.gain.setValueAtTime(0.0001, at); og.gain.exponentialRampToValueAtTime(vol * 0.5, at + 0.01); og.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(og).connect(actx.destination); o.start(at); o.stop(at + dur + 0.02); at += dur * 0.8;
  }
}

// engine hum for race mode
let engine = null;
function engineStart() {
  if (!actx || muted || engine) return;
  try {
    const o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
    o.type = "sawtooth"; o.frequency.value = 50; f.type = "lowpass"; f.frequency.value = 500; g.gain.value = 0.035;
    o.connect(f).connect(g).connect(actx.destination); o.start();
    engine = { o, g };
  } catch { engine = null; }
}
function engineStop() { if (engine) { try { engine.o.stop(); } catch { /* already stopped */ } engine = null; } }
function engineSet(speed) { if (engine) engine.o.frequency.setTargetAtTime(45 + Math.abs(speed) * 0.2, actx.currentTime, 0.05); }

// ---------------- adventure vehicles ----------------
const advCars = new Map();
function interpCars() {
  const renderT = Date.now() + (clockOffset || 0) - INTERP_DELAY;
  let a = snaps[0], b = snaps[snaps.length - 1];
  for (let i = snaps.length - 1; i > 0; i--) if (snaps[i - 1].t <= renderT) { a = snaps[i - 1]; b = snaps[i]; break; }
  const t = b.t > a.t ? Math.max(0, Math.min(1, (renderT - a.t) / (b.t - a.t))) : 1;
  const prev = new Map((a.cars || []).map((c) => [c[0], c]));
  return (b.cars || []).map((c) => { const p = prev.get(c[0]) || c; return { id: c[0], veh: c[1], x: lerp(p[2], c[2], t), y: lerp(p[3], c[3], t), h: lerpAng(p[4], c[4], t), s: c[5], used: c[6], n: c[8] || 0, team: c[9], alt: lerp(p[10] || 0, c[10] || 0, t) }; });
}
function renderCars(dt, myCarId) {
  const live = new Set();
  const nowP = performance.now();
  for (const c of interpCars()) {
    const mineCar = c.id === myCarId;
    const x = mineCar ? myDrive.x : c.x, y = mineCar ? myDrive.y : c.y, h = mineCar ? myDrive.h : c.h, sp = mineCar ? myDrive.s : c.s;
    const alt = mineCar ? (myDrive.alt || 0) : (c.alt || 0);
    live.add(c.id);
    let o = advCars.get(c.id);
    if (!o || o.used !== !!c.used) {
      if (o) scene.remove(o.mesh);
      const col = c.team === "p" ? "#2a4fa8" : c.team || curMode === "police" ? "#e63946" : ["#a81c22", "#d9dde0", "#24486e", "#6d747a", "#e7e3da", "#1f5f56", "#8a2f1c", "#23262a"][c.id % 8];
      o = { mesh: buildVehicle(c.veh, col, !c.used), used: !!c.used, n: -1 }; o.mesh.scale.setScalar((TOWN_SIZE[c.veh] || 1) * PS());
      scene.add(o.mesh); advCars.set(c.id, o);
    }
    if (o.n !== c.n) { o.n = c.n; seatRiders(o.mesh, c.n, c.team ? Array(7).fill(c.team === "p" ? "#2a4fa8" : "#e63946") : ["#2a9d8f", "#f4a261", "#8338ec", "#e9c46a", "#457b9d", "#ff006e", "#06d6a0"], c.veh); }
    for (const sr of o.mesh.userData.sirens) sr.visible = Math.floor(nowP / 220) % 2 === (sr.userData.siren === "r" ? 0 : 1) || !c.used;
    const bob = c.veh === "boat" ? Math.sin(nowP / 280 + c.id) * 2.2 : 0;
    o.mesh.position.set(x, SK.heightAt(MAP, x, y) + alt + bob, y);
    o.mesh.visible = Math.hypot(x - me.x, y - me.y) < (c.veh === "plane" || c.veh === "heli" ? 3600 : 1700);
    o.mesh.rotation.order = "YZX"; o.mesh.rotation.y = -h; { const f = alt > 1 && MAP.flyovers && !(VEHICLES[c.veh] || {}).air ? SK.flyAt(MAP, x, y) : null, r = f ? 4 * (f.h / f.f.H) * (1 - f.h / f.f.H) : 0; o.mesh.rotation.z = f ? (f.s < f.f.ramp ? 1 : f.s > f.f.L - f.f.ramp ? -1 : 0) * 0.24 * Math.min(1, r) * (Math.cos(h) * f.tx + Math.sin(h) * f.ty) : 0; }
    for (const w of o.mesh.userData.wheels) w.rotation.z -= (sp || 0) * dt / 10;
    const rSpeed = c.used ? (c.veh === "heli" ? 18 : 6 + Math.abs(sp || 0) * 0.025) * dt : 0;
    for (const r of o.mesh.userData.rotors || []) {
      if (r.userData.rotor === "front") r.rotation.x += rSpeed;
      else if (r.userData.rotor === "top") r.rotation.y += rSpeed;
      else if (r.userData.rotor === "tail") r.rotation.z += rSpeed;
    }
  }
  for (const [id, o] of advCars) if (!live.has(id)) { scene.remove(o.mesh); advCars.delete(id); }
}
let actKind = null, actStore = null;
function nearest(list, r, pos) { let best = null, bd = r; for (const o of list || []) { const q = pos ? pos(o) : o, d = Math.hypot(q.x - me.x, q.y - me.y); if (d < bd) { bd = d; best = o; } } return best; }
function carPrompt() {
  { const q = curMode === "adventure" && story && story.prompt(k); if (q) { actKind = q[2] ? "story" : null; actStore = q[2]; $("#carTip").classList.remove("hidden"); $("#carTip").classList.add("travel"); $("#carTip").innerHTML = q[0]; $("#carBtn").classList.remove("hidden"); $("#carBtn").textContent = q[1]; return; } }
  { const q = curMode === "adventure" && poo && poo.prompt(k); if (q) { actKind = "pooram"; actStore = q[2]; $("#carTip").classList.remove("hidden"); $("#carTip").classList.add("travel"); $("#carTip").innerHTML = q[0]; $("#carBtn").classList.remove("hidden"); $("#carBtn").textContent = q[1]; return; } }
  { if (curMode === "adventure" && !house) makeHouse(); const q = curMode === "adventure" && house.prompt(k); if (q) { actKind = "house-in"; actStore = q[2]; $("#carTip").classList.remove("hidden"); $("#carTip").classList.add("travel"); $("#carTip").innerHTML = q[0]; $("#carBtn").classList.remove("hidden"); $("#carBtn").textContent = q[1]; return; } }
  $("#carTip").classList.remove("travel");
  actKind = null; actStore = null;
  if (curMode === "police") { policePrompt(); return; }
  if (MAP.adventure) {
    const shr = nearest(MAP.shrines, 95);
    if (shr) {
      actKind = "pray"; actStore = shr;
      $("#carTip").classList.remove("hidden"); $("#carBtn").classList.remove("hidden");
      $("#carTip").innerHTML = `Press ${k("E")} to pray at ${shr.name} · <span lang="ml">${shr.ml}</span> 🙏`;
      $("#carBtn").textContent = "🙏 Thozhuka";
      return;
    }
    const hs = nearest(MAP.forSale, 160);
    if (hs) {
      const mine = latest && latest.players.find((p) => p.id === myId);
      const ownedHome = mine && mine.hm === hs.id;
      actKind = ownedHome ? "garage" : "house"; actStore = hs;
      $("#carTip").classList.remove("hidden"); $("#carBtn").classList.remove("hidden");
      $("#carTip").innerHTML = ownedHome ? `🏡 Your Home! Press ${k("E")} to spawn a 🚙 Jeep from Garage` : `Press ${k("E")} to buy 🏡 ${hs.name} (${hs.price} 🪙)`;
      $("#carBtn").textContent = ownedHome ? "🚙 Garage" : `🏡 Buy (${hs.price}🪙)`;
      return;
    }
    const mineT = latest && latest.players.find((p) => p.id === myId);
    if (mineT && ticketPrompt(mineT, k)) return;
    if (mineT && mineT.si) { $("#carTip").classList.remove("hidden"); $("#carBtn").classList.add("hidden"); $("#carTip").innerHTML = "🏖️ Relaxing on the beach chair… walk to get up"; return; }
    const chair = nearest(MAP.chairs, 70);
    if (chair) {
      actKind = "sit"; actStore = chair;
      $("#carTip").classList.remove("hidden"); $("#carBtn").classList.remove("hidden");
      $("#carTip").innerHTML = `Press ${k("E")} to sit on the beach chair 🏖️`; $("#carBtn").textContent = "🪑 Sit";
      return;
    }
    const plot = nearest(MAP.plots, 130, (q) => ({ x: q.gate[0], y: q.gate[1] }));
    if (plot) {
      const owner = plotOwners.get(plot.id), acc = account.get(), mine2 = owner && acc && owner.toLowerCase() === acc.name.toLowerCase();
      $("#carTip").classList.remove("hidden");
      if (!owner) {
        actKind = "plotbuy"; actStore = plot; $("#carBtn").classList.remove("hidden");
        $("#carTip").innerHTML = `🏡 <b>${esc(plot.name)}</b> · <span lang="ml">${esc(plot.ml)}</span> · house &amp; land near ${esc(plot.near)} · <b>${plot.price} 🪙</b> · ${k("E")} to buy${acc ? "" : " (log in first)"}`;
        $("#carBtn").textContent = `🏡 Buy ${plot.price}🪙`;
      } else if (mine2) {
        actKind = "plotgarage"; actStore = plot; $("#carBtn").classList.remove("hidden");
        $("#carTip").innerHTML = `🏡 Your home, <b>${esc(plot.name)}</b> · ${k("E")} to take a 🚙 jeep from your garage · 🚪 go in by the front door`;
        $("#carBtn").textContent = "🚙 Garage";
      } else {
        $("#carBtn").classList.add("hidden");
        $("#carTip").innerHTML = `🏡 <b>${esc(owner)}</b>-ന്റെ വീട് · ${esc(plot.name)}`;
      }
      return;
    }
    const gsw = (world.gunshops || []).find((g) => g.st.mode === "waiting" && Math.hypot(g.x - me.x, g.y - 52 - me.y) < 150);
    if (gsw) {
      const w = WEAPONS[gsw.st.item];
      actKind = "pickgun"; actStore = gsw;
      $("#carTip").classList.remove("hidden"); $("#carBtn").classList.remove("hidden");
      $("#carTip").innerHTML = `Chettan put the ${w ? w.emoji + " " + esc(w.name) : "gun"} on the counter · ${k("E")} to pick it up`;
      $("#carBtn").textContent = "🤲 Pick up";
      return;
    }
    const st = nearest(MAP.jobs, 80), sto = !st && nearest(MAP.stores, 130);
    if (st) {
      const J = SK.JOBS[st.kind];
      actKind = "job";
      $("#carTip").classList.remove("hidden"); $("#carBtn").classList.remove("hidden");
      $("#carTip").innerHTML = latest.job ? `You already have a job. Finish it or quit it first` : `Press ${k("E")} to take the job: ${J.emoji} ${J.name} · +${J.pay} 🪙`;
      $("#carBtn").textContent = `${J.emoji} Take job`;
      return;
    }
    if (sto) {
      actKind = "store"; actStore = sto;
      $("#carTip").classList.remove("hidden"); $("#carBtn").classList.remove("hidden");
      const label = sto.kind === "kada" ? "Kada 🛒" : sto.kind === "guns" ? "the Gun Shop 🔫" : sto.kind === "airport" ? `${sto.name} Ticket Counter ✈️` : sto.kind === "station" ? `the ticket counter 🎫 · ${sto.name}` : sto.kind === "metro" ? `the ticket kiosk Ⓜ️ · ${sto.name}` : "Chayakkada ☕";
      $("#carTip").innerHTML = `Press ${k("E")} to open ${label}`;
      $("#carBtn").textContent = sto.kind === "kada" ? "🛒 Kada" : sto.kind === "guns" ? "🔫 Guns" : sto.kind === "airport" ? "✈️ Tickets" : sto.kind === "station" || sto.kind === "metro" ? "🎫 Tickets" : "☕ Chaya";
      return;
    }
  }
  let near = null, nd = 90;
  for (const c of latest.cars) { const V = VEHICLES[c[1]] || {}; if ((c[6] ? 1 : 0) + (c[8] || 0) >= (V.seats || 1)) continue; const d = Math.hypot(c[2] - me.x, c[3] - me.y); if (d < nd) { nd = d; near = c; } }
  const v = near && VEHICLES[near[1]];
  $("#carTip").classList.toggle("hidden", !v);
  if (v) $("#carTip").innerHTML = near[6] ? `Press ${k("E")} to ride in the ${v.emoji} ${v.name} (${1 + (near[8] || 0)}/${v.seats} aboard)` : `Press ${k("E")} to drive the ${v.emoji} ${v.name} · ${v.seats} seat${v.seats > 1 ? "s" : ""}`;
  $("#carBtn").classList.toggle("hidden", !v);
  if (v) $("#carBtn").textContent = near[6] ? `${v.emoji} Ride` : `${v.emoji} Drive`;
}
function driveFrame(nowP, dt, mine) {
  const inp = readRaceInput();
  const car = latest.cars.find((c) => c[0] === mine.cr);
  const riding = mine.cd === 0;
  if (car && riding) {
    // a passenger: the jeep goes where its driver takes it
    const ic = interpCars().find((c) => c.id === mine.cr);
    if (ic) Object.assign(myDrive, { x: ic.x, y: ic.y, h: ic.h, s: ic.s, alt: ic.alt || 0, veh: ic.veh, id: ic.id, ready: false });
    me.x = myDrive.x; me.y = myDrive.y;
  } else if (car) {
    // my own car moves only on my screen (no pulling back to an older server position);
    // the server checks each update is possible and only resets the car if it isn't
    const realDt = Math.min(0.12, (nowP - (myDrive.t || nowP)) / 1000);
    myDrive.t = nowP;
    const far = Math.hypot(car[2] - myDrive.x, car[3] - myDrive.y) > (VEHICLES[car[1]]?.air ? 1800 : 900);
    if (!myDrive.ready || myDrive.id !== car[0] || myDrive.rs !== car[7] || far) {
      Object.assign(myDrive, { x: car[2], y: car[3], h: car[4], s: car[5], alt: car[10] || 0, vx: Math.cos(car[4]) * car[5], vy: Math.sin(car[4]) * car[5], sw: 0, veh: car[1], id: car[0], rs: car[7], ready: true });
    } else {
      const n = Math.max(1, Math.ceil(realDt / (1 / 60)));
      const boost = (keys.has("ShiftLeft") || keys.has("ShiftRight")) && inp.th > 0 ? 1.4 : 1;
      for (let i = 0; i < n; i++) SK.driveStep(MAP, myDrive, inp.th * boost, inp.st, realDt / n);
    }
    me.x = myDrive.x; me.y = myDrive.y;
  }
  if (nowP - lastSend > 30) {
    socket.emit("input", { q: ++inputSeq, mx: 0, my: 0, a: +myDrive.h.toFixed(3), th: riding ? 0 : inp.th, st: riding ? 0 : inp.st, e: wantE, fire: false, cs: myDrive.ready && !riding ? [Math.round(myDrive.x * 10) / 10, Math.round(myDrive.y * 10) / 10, +myDrive.h.toFixed(3), Math.round(myDrive.s), Math.round(myDrive.alt || 0)] : undefined });
    wantE = false; lastSend = nowP;
  }
  if (curMode === "police") updatePoliceHud(mine); else { updateAdvHud(mine); updateWeatherFx(dt); animateNpcs(nowP); renderCritters(nowP); }
  $("#rSpeed").textContent = Math.round(Math.abs(myDrive.s) * 0.2);
  $("#carTip").classList.remove("hidden");
  const V = VEHICLES[myDrive.veh] || VEHICLES.jeep;
  const fuelTxt = car && car[11] != null ? ` · ⛽ ${car[11]}%` : "";
  const boatTip = (myDrive.veh === "boat" || myDrive.veh === "houseboat") ? ` · ${k("K")} fish` : "";
  $("#carTip").innerHTML = mine.ar ? "🚔 Under Arrest! Police are driving you to Central Jail…" : riding ? `Riding in the ${V.emoji} ${V.name} · ${k("E")} to get out` : `Driving ${V.emoji}${fuelTxt} · ${k("Shift")} boost · ${k("B")} taxi · ${k("X")} horn${boatTip} · ${k("E")} exit`;
  $("#carBtn").classList.toggle("hidden", !!mine.ar); $("#carBtn").textContent = "🚶 Get out";
  // other people + all vehicles
  for (const p0 of interpPlayers()) {
    const p = { ...p0 };
    if (p.cr || p.id === myId) p.al = 0;
    let av = avatars.get(p.id);
    if (!av) { av = new Avatar(p); avatars.set(p.id, av); }
    av.update(p, dt, false, latest.leaderId === p.id, nowP);
  }
  renderCars(dt, mine.cr);
  if (polFx) updatePoliceFx(nowP);
  if (curMode === "adventure") updateMission(nowP);
  // pickups near me
  for (const [id, x, y, kind] of latest.pickups) { let m = mangoMeshes.get(id); if (!m) { m = pickupMesh(kind); mangoMeshes.set(id, m); } m.position.set(x, 18 + SK.heightAt(MAP, x, y), y); m.rotation.y = nowP / 600; }
  const liveP = new Set(latest.pickups.map((q) => q[0]));
  for (const [id, m] of mangoMeshes) if (!liveP.has(id)) { scene.remove(m); mangoMeshes.delete(id); }
  // chase camera
  let dy = myDrive.h - race.camYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
  race.camYaw += dy * Math.min(1, dt * 4);
  const big = (myDrive.veh === "bus" ? 1.75 : myDrive.veh === "plane" ? 1.85 : myDrive.veh === "heli" ? 1.6 : myDrive.veh === "houseboat" ? 1.7 : myDrive.veh === "boat" ? 1.25 : 1.12) * (MAP.adventure ? 0.72 : 1), cx = Math.cos(race.camYaw), cz = Math.sin(race.camYaw);
  const gy = SK.heightAt(MAP, myDrive.x, myDrive.y) + (myDrive.alt || 0);
  chasePos.set(myDrive.x - cx * 240 * big, gy + 115 * big, myDrive.y - cz * 240 * big);
  const camGround = SK.heightAt(MAP, chasePos.x, chasePos.z);
  if (chasePos.y < camGround + 30) chasePos.y = camGround + 30;
  camera.position.lerp(chasePos, Math.min(1, dt * 8));
  chaseLook.set(myDrive.x + cx * 160, gy + 30, myDrive.y + cz * 160);
  camera.lookAt(chaseLook);
  view.yaw = myDrive.h;
  placeSun(myDrive.x, myDrive.y);
  updateFx(nowP);
  paintFrame();
  drawMinimap();
}

// ---------------- race frame ----------------
const chasePos = new THREE.Vector3(), chaseLook = new THREE.Vector3();
function raceFrame(nowP, dt) {
  const mine = latest.players.find((p) => p.id === myId);
  const inp = readRaceInput();
  if (mine) {
    meCar.veh = mine.v;
    const racing = latest.phase === "racing" && !mine.fin;
    // where the server's car is *now*: its last position moved forward by the network delay
    const lag = rtt / 2000 + (Date.now() - latest.recv) / 1000;
    const sx = mine.x + Math.cos(mine.a) * mine.s * lag, sy = mine.y + Math.sin(mine.a) * mine.s * lag;
    if (!meCar.ready || !racing) {
      Object.assign(meCar, { x: sx, y: sy, h: mine.a, s: mine.s, vx: Math.cos(mine.a) * mine.s, vy: Math.sin(mine.a) * mine.s, ready: racing });
    } else {
      SK.driveStep(MAP, meCar, inp.th, inp.st, dt);
      // only correct real disagreements (crashes, bumps from other cars); never fight normal driving
      const ex = sx - meCar.x, ey = sy - meCar.y, err = Math.hypot(ex, ey);
      if (err > 220 || inp.reset) meCar.ready = false;
      else if (err > 45) { const k = Math.min(1, dt * 2.5); meCar.x += ex * k; meCar.y += ey * k; }
      let dh = mine.a - meCar.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
      if (Math.abs(dh) > 1.4) meCar.h = mine.a;
    }
    engineSet(meCar.s);
  }
  if (nowP - lastSend > 30) { socket.emit("input", { th: inp.th, st: inp.st, reset: inp.reset }); lastSend = nowP; }

  const players = interpPlayers();
  const seen = new Set();
  for (const p0 of players) {
    const isMe = p0.id === myId;
    const p = isMe ? { ...p0, x: meCar.x, y: meCar.y, a: meCar.h, s: meCar.s } : p0;
    seen.add(p.id);
    let car = cars.get(p.id);
    if (!car || car.veh !== p.v) { if (car) car.dispose(); car = new RaceCar(p); cars.set(p.id, car); }
    car.update(p, dt, isMe);
  }
  for (const [id, c] of cars) if (!seen.has(id)) { c.dispose(); cars.delete(id); }

  // chase camera
  let dy = meCar.h - race.camYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
  race.camYaw += dy * Math.min(1, dt * 4);
  const big = meCar.veh === "bus" ? 1.35 : 1;
  const cx = Math.cos(race.camYaw), cz = Math.sin(race.camYaw);
  chasePos.set(meCar.x - cx * 240 * big, 115 * big, meCar.y - cz * 240 * big);
  camera.position.lerp(chasePos, Math.min(1, dt * 8));
  chaseLook.set(meCar.x + cx * 160, 30, meCar.y + cz * 160);
  camera.lookAt(chaseLook);
  placeSun(meCar.x, meCar.y);
  me.x = meCar.x; me.y = meCar.y;
  view.yaw = meCar.h;

  // HUD bits that change every frame
  if (mine) {
    $("#rSpeed").textContent = Math.round(Math.abs(meCar.s) * 0.2);
    const t = latest.phase === "racing" ? (mine.fin || latest.raceT + (Date.now() - latest.recv)) : 0;
    $("#rTime").textContent = fmtTime(t);
  }
  const cd = $("#countdown");
  if (latest.phase === "countdown") {
    const n = Math.ceil(latest.timeLeft / 1000 - (Date.now() - latest.recv) / 1000);
    cd.textContent = n > 3 ? "Get ready" : Math.max(1, n); cd.classList.remove("hidden", "go");
    cd.style.fontSize = n > 3 ? "3rem" : "";
  } else if (performance.now() < race.goUntil) { cd.textContent = "GO!"; cd.classList.remove("hidden"); cd.classList.add("go"); cd.style.fontSize = ""; }
  else cd.classList.add("hidden");
  updateFx(nowP);
  paintFrame();
  drawMinimap();
}

// ---------------- main loop ----------------
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < innerHeight ? 75 : 62;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();


// ---------- network smoothing (shared by modes) ----------
// clock: offset = smallest (server time - arrival time) seen recently, i.e. the fastest delivery
const clockSamples = [];
function noteClock(serverT, localT) {
  clockSamples.push(serverT - localT);
  if (clockSamples.length > 40) clockSamples.shift();
  clockOffset = Math.min(...clockSamples);
}
const INTERP_DELAY = 110;
// other players: draw them slightly in the past between two snapshots; if a snapshot is late,
// keep them moving along their last direction for a short while instead of freezing
function interpZombies() {
  if (!snaps.length || !latest.zs) return [];
  const renderT = Date.now() + (clockOffset || 0) - INTERP_DELAY;
  let a = snaps[0], b = snaps[snaps.length - 1];
  for (let i = snaps.length - 1; i > 0; i--) if (snaps[i - 1].t <= renderT) { a = snaps[i - 1]; b = snaps[i]; break; }
  const span = b.t - a.t, t = Math.max(0, Math.min(1.5, span > 0 ? (renderT - a.t) / span : 1));
  const prev = new Map((a.zs || []).map((z) => [z[0], z]));
  return (b.zs || []).map((z) => {
    const p = prev.get(z[0]) || z;
    return { id: z[0], x: lerp(p[1], z[1], t), y: lerp(p[2], z[2], t), a: lerpAng(p[3], z[3], Math.min(1, t)), hp: z[4], kind: z[5] };
  });
}
function interpPlayers() {
  if (!snaps.length) return [];
  const renderT = Date.now() + (clockOffset || 0) - INTERP_DELAY;
  let a = snaps[0], b = snaps[snaps.length - 1];
  for (let i = snaps.length - 1; i > 0; i--) if (snaps[i - 1].t <= renderT) { a = snaps[i - 1]; b = snaps[i]; break; }
  const span = b.t - a.t;
  const raw = span > 0 ? (renderT - a.t) / span : 1;
  const t = Math.max(0, Math.min(1 + Math.min(150, Math.max(0, renderT - b.t)) / Math.max(span, 1), raw));
  const prev = new Map(a.players.map((p) => [p.id, p]));
  const next = new Map(b.players.map((p) => [p.id, p]));
  return latest.players.map((p) => {
    const bp = next.get(p.id) || p, ap = prev.get(p.id);
    if (!ap || !ap.al || !bp.al || Math.abs(bp.x - ap.x) + Math.abs(bp.y - ap.y) > 260) return { ...p, x: bp.x, y: bp.y, a: bp.a };
    return { ...p, x: lerp(ap.x, bp.x, t), y: lerp(ap.y, bp.y, t), a: lerpAng(ap.a, bp.a, Math.min(1, t)) };
  });
}
// me: numbered inputs. The server says which input it last used (sq); we compare with where we
// predicted we'd be at that input and only correct the real difference, smoothly.
let inputSeq = 0, inputHist = [], lastAckSnap = null;
const visOff = { x: 0, y: 0 };
function recordInput(q) { inputHist.push({ q, x: me.x, y: me.y }); if (inputHist.length > 120) inputHist.shift(); }
function reconcile(mine) {
  if (latest === lastAckSnap || !mine.sq) return;
  lastAckSnap = latest;
  while (inputHist.length && inputHist[0].q < mine.sq) inputHist.shift();
  const h = inputHist[0];
  if (!h || h.q !== mine.sq) return;
  const ex = mine.x - h.x, ey = mine.y - h.y, err = Math.hypot(ex, ey);
  if (err < 3) return;
  if (err > 160) { me.x += ex; me.y += ey; me.lv = mine.lv || 0; inputHist = []; visOff.x = visOff.y = 0; return; }
  // move the logical position now, but hide the jump by easing the drawn position
  me.x += ex; me.y += ey; visOff.x -= ex; visOff.y -= ey;
  for (const k of inputHist) { k.x += ex; k.y += ey; }
}
function easeVis(dt) { const k = Math.max(0, 1 - dt * 12); visOff.x *= k; visOff.y *= k; }

let lastFrame = performance.now(), lastSend = 0, idleT = 0;
const BG_DEPS = { renderer, sfx, pushFeed: (h, c) => pushFeed(h, c), announce: (a, b) => queueAnnounce(a, b), socket, isTouch };
const BOARD = { snakes: createSnakes(BG_DEPS), ludo: createLudo(BG_DEPS), onam: createOnam({ ...BG_DEPS, serverNow: () => Date.now() + (clockOffset || 0) }), carrom: createCarrom(BG_DEPS), mono: createMono(BG_DEPS), gotti: createGotti(BG_DEPS), vallam: createVallam({ ...BG_DEPS, serverNow: () => Date.now() + (clockOffset || 0) }), kutti: createKutti({ ...BG_DEPS, serverNow: () => Date.now() + (clockOffset || 0) }) };
const boardGame = () => BOARD[curMode] || null;
function frame(nowP) {
  requestAnimationFrame(frame);
  if (nowP - lastFrame < (cool ? 26 : 10.5)) return;      // fast screens (120, 144 Hz) do not need every picture
  const dt = Math.min(0.05, (nowP - lastFrame) / 1000);
  lastFrame = nowP;
  if (world.waters && world.waters[0]) world.waters[0].material.opacity = 0.8 + Math.sin(nowP / 900) * 0.04;

  if (!inGame || !latest) {
    // the home screen is plain HTML: nothing to draw in 3D (saves battery on phones)
    if (inGame && BOARD[curMode]) BOARD[curMode].frame(dt);
    void idleT;
    return;
  }

  if (BOARD[curMode]) { BOARD[curMode].frame(dt); return; }
  if (curMode === "race") { raceFrame(nowP, dt); return; }
  const mine = latest.players.find((p) => p.id === myId);
  if (curMode === "adventure" && mine && mine.lv >= 1000) { houseFrame(nowP, dt, mine); return; } if (inHouse) leaveHouse();
  const driving = !!(mine && mine.cr);
  document.body.classList.toggle("driving", driving);
  document.body.classList.toggle("riding", driving && mine.cd === 0);
  if (driving) { $("#lockHint").classList.add("hidden"); if (gait.lock) stopStick(); driveFrame(nowP, dt, mine); return; }
  myDrive.ready = false;
  const inp = readInput();
  if (mine) {
    const frozen = curMode === "hide" && (latest.phase === "results" || (latest.phase === "hiding" && mine.r === "s") || mine.stn);
    const live = curMode === "hide" ? !frozen : mine.al && latest.phase === "playing";
    const onEl = curMode === "adventure" && mine.el != null && MAP.thrissur ? MAP.thrissur.elephants[mine.el] : null;
    const riding = onEl || curMode === "adventure" && world.rail && ((mine.tn != null && world.rail.ride && world.rail.pose) || mine.fl);
    if (riding) { if (onEl) { me.x = onEl.x; me.y = onEl.y; } else if (mine.fl) { const q = flyNow(mine); me.x = q.x; me.y = q.y; } else { world.rail.centre(camTarget); me.x = camTarget.x; me.y = camTarget.z; } me.lv = 0; inputHist = []; visOff.x = visOff.y = 0; }
    else if (!live) { me.x = mine.x; me.y = mine.y; me.lv = mine.lv || 0; inputHist = []; visOff.x = visOff.y = 0; }
    else {
      if (!lastMyAlive) { me.x = mine.x; me.y = mine.y; me.lv = mine.lv || 0; inputHist = []; visOff.x = visOff.y = 0; }
      reconcile(mine);
      if (curMode === "adventure") {
        // which floor we're on is the server's word; ours may run a moment ahead of it
        if ((mine.lv || 0) !== (me.lv || 0)) { me.lvOff = (me.lvOff || 0) + dt; if (me.lvOff > 0.6) { me.lv = mine.lv || 0; me.lvOff = 0; } } else me.lvOff = 0;
      }
      const pos = curMode === "adventure" ? SK.stepLv(MAP, me, inp.mx, inp.my, dt, SK.tiredSpeed(mine.en) * (chatOpen ? 0 : 1), { m: !!mine.mt, r: !!mine.tk, o: !!mine.ro, f: !!mine.fk }) : curMode === "police" && mine.st != null ? { x: me.x, y: me.y } : SK.step(MAP, me.x, me.y, inp.mx, inp.my, dt, curMode === "hide" && mine.r === "s" ? 1.08 : curMode === "adventure" ? SK.tiredSpeed(mine.en) : curMode === "police" ? policeSpeed(mine) : mine.sl ? 0.6 : 1);
      me.x = pos.x; me.y = pos.y; if (curMode === "adventure") { me.lv = pos.lv || 0; if (pos.stop) gateStop(pos.stop); }
      if (curMode === "police" && mine.jl) { const j = MAP.jail; me.x = Math.max(j.x + 18, Math.min(j.x + j.w - 18, me.x)); me.y = Math.max(j.y + 18, Math.min(j.y + j.h - 18, me.y)); }
    }
    easeVis(dt);
    if ((mine.r || "") !== myRole && curMode === "hide") {
      myRole = mine.r || "";
      $("#lockHint").innerHTML = myRole === "h" ? "Click to look around <small>Keys 1–7 change your object · Esc frees the mouse</small>" : "Click to look around <small>Face a suspicious object and click to catch · Esc frees the mouse</small>";
    }
    myRole = mine.r || "";
    if (curMode !== "hide") updateDeath(mine);
    if (curMode === "adventure") updateAdvHud(mine);
    else if (curMode === "hide") updateHideHud(mine);
    else if (curMode === "police") updatePoliceHud(mine);
  }
  if (nowP - lastSend > 30) {
    const q = ++inputSeq;
    let fire = inp.fire && !sbOpen; if (curMode === "adventure" && mine && mine.w === "kai") { fightInput(fire); fire = false; }
    if (curMode === "police") { const edge = fire && !lastFireDown; lastFireDown = fire; fire = edge || wantAbility; wantAbility = false; }
    socket.emit("input", { q, mx: +inp.mx.toFixed(3), my: +inp.my.toFixed(3), a: +inp.a.toFixed(3), fire, reload: wantReload, sw: wantSwap, jump: wantJump, e: wantE, dg: curMode === "hide" ? myDg : undefined });
    wantJump = false; wantE = false;
    recordInput(q);
    wantReload = false; wantSwap = false; lastSend = nowP;
  }

  // avatars
  const players = interpPlayers();
  const seen = new Set();
  for (const p0 of players) {
    const p = p0.id === myId ? { ...p0, x: me.x + visOff.x, y: me.y + visOff.y, a: inp.a, lv: me.lv } : p0;
    seen.add(p.id);
    let av = avatars.get(p.id);
    if (p.cr || p.tn != null || p.fl || p.lv >= 1000) p.al = 0; // inside a vehicle, a train or a plane
    if (av && (av.outfit !== (p.o || "mundu") || av.gl !== (p.gl || 0) || av.oc !== (p.oc || ""))) { av.dispose(); av = null; }
    if (!av) { av = new Avatar(p); avatars.set(p.id, av); }
    av.update(p, dt, p.id === myId, latest.leaderId === p.id, nowP);
  }
  for (const [id, av] of avatars) if (!seen.has(id)) { av.dispose(); avatars.delete(id); }
  if (curMode === "zombie" && ZB) {
    ZB.update(interpZombies(), dt, me.x, me.y, 2100);
    lantern.position.set(me.x + Math.cos(view.yaw) * 90, SK.heightAt(MAP, me.x, me.y) + 120, me.y + Math.sin(view.yaw) * 90);
  }

  if (latest.cars) { renderCars(dt, 0); carPrompt(); }

  // bullets
  const since = (Date.now() - latest.recv) / 1000;
  let bi = 0;
  const used = {};
  for (const [x, y, a, k] of latest.bullets) {
    const w = WEAPONS[k] || WEAPONS.pistol;
    const px = x + Math.cos(a) * w.speed * since, pz = y + Math.sin(a) * w.speed * since;
    if (!(k in specialPool)) specialPool[k] = projectileMesh(k) ? [] : null;
    if (specialPool[k]) {
      used[k] = used[k] || 0;
      const pool = specialPool[k];
      if (!pool[used[k]]) { pool[used[k]] = projectileMesh(k); scene.add(pool[used[k]]); }
      const m = pool[used[k]++];
      m.visible = true; m.scale.setScalar(PS()); m.position.set(px, curMode === "adventure" ? SK.heightAt(MAP, px, pz) + 66 * PS() : GUN_Y + 6, pz); m.rotation.set(nowP / 80, -a, nowP / 120);
    } else {
      const m = bulletMesh(bi++);
      m.visible = true; m.position.set(px, GUN_Y + 2, pz); m.rotation.y = -a;
    }
  }
  for (let i = bi; i < bulletPool.length; i++) bulletPool[i].visible = false;
  for (const k in specialPool) if (specialPool[k]) for (let i = used[k] || 0; i < specialPool[k].length; i++) specialPool[k][i].visible = false;

  // mangoes
  const live = new Set();
  for (const [id, x, y, kind] of latest.pickups) {
    live.add(id);
    let m = mangoMeshes.get(id);
    if (!m) { m = pickupMesh(kind); mangoMeshes.set(id, m); }
    m.position.set(x, 18 + Math.sin(nowP / 300 + id) * 4 + SK.heightAt(MAP, x, y), y);
    m.rotation.y = nowP / 600;
  }
  for (const [id, m] of mangoMeshes) if (!live.has(id)) { scene.remove(m); mangoMeshes.delete(id); }

  if (polFx) updatePoliceFx(nowP);
  if (curMode === "adventure") { chatNearby(nowP); updateWeatherFx(dt); animateNpcs(nowP); renderCritters(nowP); updateMission(nowP); }
  updateFx(nowP);
  // running widens the view a little
  gait.run += ((gait.on && mine && mine.al ? 1 : 0) - gait.run) * Math.min(1, dt * 5); const fv = (innerWidth < innerHeight ? 75 : 62) + gait.run * 6; if (Math.abs(camera.fov - fv) > 0.04) { camera.fov = fv; camera.updateProjectionMatrix(); }
  handButtons(mine);
  updateCamera(dt);
  paintFrame();
  drawMinimap();
}

// ---------------- HUD ----------------
function updateHud(s) {
  const mine = s.players.find((p) => p.id === myId);
  $("#leaveBtn").textContent = advReturn && curMode !== "adventure" ? (isTouch ? "🗺️ ↩" : "🗺️ Back to Adventure") : isTouch ? "✕" : "Leave";
  $("#backAdvBtn").classList.toggle("hidden", !(advReturn && curMode !== "adventure" && s.phase === "results"));
  if (!mine) return;
  const secs = Math.ceil(s.timeLeft / 1000);
  const live = s.phase === "playing" || s.phase === "seeking" || s.phase === "hiding";
  const hurry = curMode !== "zombie" && curMode !== "adventure" && (s.phase === "playing" || s.phase === "seeking") && secs <= 30;
  $("#timer").classList.toggle("hidden", curMode === "adventure");
  $("#timer").textContent = curMode === "adventure" ? "" : curMode === "zombie" ? (s.phase !== "playing" ? "Night over" : s.ws === "break" ? `Wave ${s.wave + 1} in ${Math.ceil(s.breakLeft / 1000)}` : `🧟 Wave ${s.wave} · ${s.left} left`) : live ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : "0:00";
  $("#timer").classList.toggle("hurry", hurry);
  $("#board").classList.toggle("hurry", hurry);
  const bar = curMode === "adventure" ? Math.round(mine.en ?? 100) : Math.max(0, mine.hp);
  $("#hpFill").style.width = `${bar}%`;
  $("#hpFill").classList.toggle("low", bar <= (curMode === "adventure" ? 20 : 35));
  $("#hpTxt").textContent = curMode === "adventure" ? `⚡ ${bar}` : bar;
  const ammo = $("#ammoTxt");
  const wpn = WEAPONS[mine.w] || WEAPONS.pistol;
  for (const q of ["#ammoTxt", "#gunName"]) $(q).style.display = curMode === "race" ? "none" : "";
  ammo.textContent = mine.w === "kai" ? "" : mine.rl ? "Reloading…" : SK.inWater(MAP, me.x, me.y) ? "Swimming" : wpn.melee ? "Close range" : `${mine.am} / ${wpn.mag}`;
  $("#gunName").textContent = `${wpn.emoji} ${wpn.name}`;
  const nextW = WEAPONS[mine.w2];
  $("#swapBtn").textContent = nextW ? nextW.emoji : "";
  $("#swapBtn").classList.toggle("hidden", !nextW || curMode !== "shoot" && curMode !== "adventure");
  $("#swapHint").textContent = nextW ? `Q: ${nextW.name}` : "";
  ammo.classList.toggle("reload", !!mine.rl);
  $("#coinTxt").textContent = mine.co;
  renderGtaGuns(mine.w);
  const ranked = sortFor(s.players);
  const crowned = (curMode === "shoot" || curMode === "adventure") && !!s.leaderId;
  if (s.teams) {
    const t = s.teams;
    $("#teamScore").innerHTML = `<span class="t ${myTeam === "T" ? "mine" : ""}">🥥 Thenga</span><b>${t.T}</b>–<b>${t.M}</b><span class="m ${myTeam === "M" ? "mine" : ""}">Manga 🥭</span>`;
  }
  $(".board-head").textContent = curMode === "race" ? "Race positions" : curMode === "hide" ? "Olichukali" : "Leaderboard";
  if (curMode === "race") {
    $("#rPos").textContent = mine.pl; $("#rPosSuf").textContent = ordinal(mine.pl).replace(/\d+/, ""); $("#rOf").textContent = "/ " + s.players.length;
    $("#rLap").textContent = mine.lap; $("#rLaps").textContent = s.laps;
    $("#wrongWay").classList.toggle("hidden", !mine.ww || s.phase !== "racing");
    $("#endIn").classList.toggle("hidden", !s.endIn);
    if (s.endIn) $("#endIn").textContent = `Race ends in ${Math.ceil(s.endIn / 1000)}s`;
  }
  const myIdx = ranked.findIndex((p) => p.id === myId);
  const row = (p, i) => {
    const prev = prevPlaces.get(p.id);
    const moved = prev != null && i < prev;
    return `<li class="${i === 0 ? "first" : ""} ${p.id === myId ? "me" : ""} ${moved ? "moved" : ""}">
      <span class="place">${placeLabel(i, crowned)}</span>
      <span class="who">${p.id === myId ? "▶ " : ""}${p.tm ? TEAM_EM[p.tm] + " " : ""}${curMode === "race" ? (VEHICLES[p.v] || {}).emoji + " " : ""}${esc(p.n)}${p.b ? " 🤖" : ""}<small>${esc(p.d)}</small></span>
      <span class="k">${curMode === "race" ? (p.fin ? "🏁 " + fmtTime(p.fin) : "L" + p.lap) : curMode === "hide" ? (p.r === "s" ? "👀 " : "🙈 ") + p.pt : curMode === "adventure" ? "⭐ " + p.pt : curMode === "police" ? (p.r === "p" ? "👮 " : p.jl ? "🔒 " : "🦹 ") + p.pt : p.k}</span></li>`;
  };
  const rows = ranked.slice(0, 5).map(row);
  if (myIdx >= 5) { rows.push('<li class="sep"></li>'); rows.push(row(ranked[myIdx], myIdx)); }
  const html = rows.join("");
  if (html !== lastBoard) { $("#boardList").innerHTML = html; lastBoard = html; }
  prevPlaces = new Map(ranked.map((p, i) => [p.id, i]));
  if (sbOpen) renderSb();
}

function updateDeath(mine) {
  const dead = !mine.al && latest.phase === "playing";
  $("#death").classList.toggle("hidden", !dead);
  $("#crosshair").classList.toggle("hidden", dead);
  if (dead) {
    $("#killedBy").innerHTML = killedByText || "You were taken down";
    const left = Math.max(0, mine.ra - (Date.now() + (clockOffset || 0)));
    $("#respawnCount").textContent = Math.ceil(left / 1000) || 1;
  }
  if (!lastMyAlive && mine.al) killedByText = "";
  lastMyAlive = !!mine.al;
}

let lastRegion = "";
let onCarHitAt = 0;
const streetVel = { x: null, y: null, vx: 0, vy: 0 };
// people's lines spoken aloud in Malayalam when the device has a Malayalam voice
let mlVoice, voiceBuf = null, voiceSrc = null;
// recorded lines first: nearer is louder, and it comes from the side the person stands on
function recorded(text, at) {
  const v = VOICES[text]; if (!v || !actx) return false;
  if (!voiceBuf) { voiceBuf = fetch("/audio/voices.mp3").then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => actx.decodeAudioData(b)).then((b) => (voiceBuf = b)).catch(() => (voiceBuf = false)); }
  if (voiceBuf instanceof Promise) { const t = performance.now(); voiceBuf.then((b) => { if (b && performance.now() - t < 700) recorded(text, at); }); return true; }
  const dx = at ? at.x - me.x : 0, dy = at ? at.y - me.y : 0, d = Math.hypot(dx, dy), vol = Math.max(0, 1 - d / 1100); if (vol < 0.03) return true;
  if (voiceSrc) try { voiceSrc.stop(); } catch { /* already over */ }
  const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = voiceBuf; const her = SCREAMS.has(text), rate = (at && at.female && !her ? 1.2 : at && !at.female && her ? 0.84 : 1) * (0.97 + Math.random() * 0.06); s.playbackRate.value = rate; g.gain.value = 0.9 * vol * vol; s.connect(g);
  if (actx.createStereoPanner) { const p = actx.createStereoPanner(); p.pan.value = d > 20 ? Math.max(-0.8, Math.min(0.8, (-dx * Math.sin(view.yaw) + dy * Math.cos(view.yaw)) / d)) : 0; g.connect(p).connect(actx.destination); } else g.connect(actx.destination);
  s.start(0, v[0], v[1]); voiceSrc = s; return true;
}
const SCREAMS = new Set(["അയ്യോ! വെടി!", "ഓടിക്കോ!", "രക്ഷിക്കണേ!", "പോലീസിനെ വിളിക്ക്!", "അമ്മേ!"]);      // spoken by a woman
function speakMl(text, at) {
  try {
    if (!muted && recorded(text, at) && voiceBuf !== false) return;
    if (muted || !window.speechSynthesis) return;
    if (mlVoice === undefined || !mlVoice) mlVoice = speechSynthesis.getVoices().find((v) => /^ml/i.test(v.lang)) || null;
    if (!mlVoice) return;
    const u = new SpeechSynthesisUtterance(text); u.voice = mlVoice; u.lang = mlVoice.lang; u.rate = 1.12; u.pitch = 0.9 + Math.random() * 0.3; u.volume = 0.9;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* no speech here */ }
}
// ---------------- adventure shops ----------------
let storeAt = null;
function openStore(sto) {
  storeAt = sto;
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear(); mouseDown = false;
  bankCoins();
  $("#stTitle").innerHTML = sto.kind === "guns" ? `Gun Shop <span lang="ml">തോക്ക് കട</span>` : sto.kind === "kada" ? `Kada <span lang="ml">കട</span>` : sto.kind === "airport" ? `${esc(sto.name)} <span lang="ml">വിമാന ടിക്കറ്റ്</span>` : sto.kind === "station" || sto.kind === "metro" ? `${esc(sto.name)} <span lang="ml">ടിക്കറ്റ്</span>` : `Chayakkada <span lang="ml">ചായക്കട</span>`;
  $("#stDressRow").classList.toggle("hidden", sto.kind !== "kada");
  $("#stMsg").textContent = "";
  renderStore();
  $("#storeUi").classList.remove("hidden");
}
function closeStore() { storeAt = null; $("#storeUi").classList.add("hidden"); }
function renderStore() {
  if (!storeAt) return;
  wallet = store.get("wallet", 0);
  const mine = latest && latest.players.find((p) => p.id === myId);
  const en = mine ? mine.en ?? 100 : 100;
  $("#stWallet").textContent = wallet;
  $("#stEn").style.width = `${en}%`; $("#stEnTxt").textContent = Math.round(en);
  const head = $("#storeUi .st-eat"); if (head) head.textContent = storeAt.kind === "station" || storeAt.kind === "metro" || storeAt.kind === "airport" ? "Where to?" : storeAt.kind === "guns" ? "Guns" : "Eat & drink";
  if (storeAt.kind === "station" || storeAt.kind === "metro") {
    const metro = storeAt.kind === "metro", S = metro ? MAP.metro.stations : MAP.stations, here = metro ? storeAt.mk : storeAt.sk, cur = mine && (metro ? mine.mt : mine.tk);
    $("#stFoods").innerHTML = S.map((s, i) => { if (i === here) return ""; const f = SK.fare(metro ? "metro" : "rail", here, i); return `
      <button class="food" data-ticket="${i}" data-line="${metro ? "metro" : "rail"}" data-fare="${f}" ${wallet < f ? "data-poor" : ""}>
        <span class="fem">${metro ? "🚇" : "🚆"}</span><b>${esc(s.name)}</b><span lang="ml">${esc(s.ml)}</span>
        <small>Platform ${i > here ? 1 : 2}</small><em>${f} 🪙</em>
      </button>`; }).join("");
    $("#stMine").innerHTML = `<span class="mine on">${cur ? `🎫 Your ticket: ${esc(S[cur[0]].name)} → ${esc(S[cur[1]].name)}` : metro ? "Ⓜ️ Kochi Metro · buy, go up by escalator, get in" : "🚆 Buy a ticket, go in through the gate, wait on the platform"}</span>`;
    return;
  }
  if (storeAt.kind === "guns") {
    const ow = store.get("owned-w", ["pistol"]);
    $("#stFoods").innerHTML = Object.values(WEAPONS).filter((w) => !w.hidden).sort((a, b) => a.price - b.price).map((w) => `
      <button class="food" data-gun="${w.id}" ${!ow.includes(w.id) && wallet < w.price ? "data-poor" : ""}>
        <span class="fem">${w.emoji}</span><b>${esc(w.name)}</b><span lang="ml">${esc(w.ml)}</span>
        <small>${esc(w.desc)}</small><em>${ow.includes(w.id) ? "Yours · take it" : w.price + " 🪙"}</em>
      </button>`).join("");
    $("#stMine").innerHTML = `<span class="mine on">🔫 Pick a gun. Chettan will bring it to the counter</span>`;
    return;
  }
  if (storeAt.kind === "airport") {
    const TICKET = 80;
    $("#stFoods").innerHTML = (MAP.airports || []).filter((a) => a.id !== storeAt.airportId && !a.navy).map((a) => `
      <button class="food" data-fly="${a.id}" ${wallet < TICKET ? "data-poor" : ""}>
        <span class="fem">✈️</span><b>${esc(a.name)} (${a.code})</b><span lang="ml">${esc(a.ml)}</span>
        <small>Next flight</small><em>${TICKET} 🪙</em>
      </button>`).join("");
    $("#stMine").innerHTML = `<span class="mine on">🎫 Kerala Airlines · ${wallet >= TICKET ? "Buy a ticket, go past security to the gate" : `Need ${TICKET} 🪙 for ticket`}</span>`;
    return;
  }
  const washBtn = storeAt.kind === "chaya" ? `
    <button class="food" data-wash="1">
      <span class="fem">🍽️</span><b>Wash Dishes</b><span lang="ml">പാത്രം കഴുകുക</span>
      <small>No money? Work here!</small><em>+15 🪙</em>
    </button>` : "";
  $("#stFoods").innerHTML = SK.FOODS.filter((f) => f.at.includes(storeAt.kind)).map((f) => `
    <button class="food" data-food="${f.id}" ${wallet < f.price ? "data-poor" : ""}>
      <span class="fem">${f.emoji}</span><b>${f.name}</b><span lang="ml">${f.ml}</span>
      <small>⚡ +${f.en}</small><em>${f.price} 🪙</em>
    </button>`).join("") + washBtn;
  const oo = store.get("owned-o", ["mundu"]), eqO = store.get("eq-o", "mundu"), gl = store.get("owned-g", false), eqG = store.get("eq-g", false);
  $("#stMine").innerHTML = oo.map((id) => { const o = SK.OUTFITS[id]; return o ? `<span class="mine ${id === eqO ? "on" : ""}">${o.emoji || "👕"} ${o.name}${id === eqO ? " · wearing" : ""}</span>` : ""; }).join("") + (gl ? `<span class="mine ${eqG ? "on" : ""}">😎 Cooling glass${eqG ? " · wearing" : ""}</span>` : "");
}
let washing = false;
document.addEventListener("click", (e) => {
  if (!storeAt) return;
  const wBtn = e.target.closest("[data-wash]");
  if (wBtn) {
    if (washing) return;
    washing = true;
    $("#stMsg").textContent = "🫧 പാത്രം കഴുകുന്നു… (Washing dishes…)";
    setTimeout(() => {
      washing = false;
      if (!storeAt) return;
      socket.emit("wash", (res) => {
        if (!res || !res.ok) { $("#stMsg").textContent = res && res.why === "far" ? "Come closer to the Chayakkada." : "Wait a moment before washing again."; return; }
        $("#stMsg").textContent = `🍽️ Dishes clean! Earned +${res.coins} 🪙`;
        sfx("coin");
        setTimeout(() => renderStore(), 150);
      });
    }, 2000);
    return;
  }
  const tBtn = e.target.closest("[data-ticket]");
  if (tBtn) {
    const f = +tBtn.dataset.fare; wallet = store.get("wallet", 0);
    if (wallet < f) { $("#stMsg").textContent = `Need ${f} 🪙 for this ticket`; return; }
    socket.emit("ticket", tBtn.dataset.line, +tBtn.dataset.ticket, (r) => {
      if (!r || !r.ok) { $("#stMsg").textContent = "Come closer to the counter."; return; }
      wallet = store.get("wallet", 0) - f; store.set("wallet", wallet); sfx("coin"); closeStore();
      queueAnnounce(`🎫 ${esc(r.name)}`, tBtn.dataset.line === "metro" ? "ഗേറ്റ് കടന്ന് മുകളിലേക്ക് പോകൂ" : `പ്ലാറ്റ്ഫോം ${r.to > r.from ? 1 : 2}-ൽ കാത്തുനിൽക്കൂ`);
    });
    return;
  }
  const fBtn = e.target.closest("[data-fly]");
  if (fBtn) {
    const TICKET = 80;
    wallet = store.get("wallet", 0);
    if (wallet < TICKET) { $("#stMsg").textContent = `Need ${TICKET} 🪙 for a flight ticket!`; return; }
    socket.emit("fly", fBtn.dataset.fly, (res) => {
      if (!res || !res.ok) { $("#stMsg").textContent = "Come closer to the airport counter."; return; }
      wallet = store.get("wallet", 0) - TICKET; store.set("wallet", wallet); sfx("coin");
      closeStore(); if (res.ticket) queueAnnounce(`✈️ ${esc(res.name)} (${esc(res.code)})`, "സെക്യൂരിറ്റി കടന്ന് ഗേറ്റിലേക്ക് പോകൂ");
    });
    return;
  }
  const gBtn = e.target.closest("[data-gun]");
  if (gBtn) {
    const w = WEAPONS[gBtn.dataset.gun], ow = store.get("owned-w", ["pistol"]);
    wallet = store.get("wallet", 0);
    if (!w) return;
    if (!ow.includes(w.id) && wallet < w.price) { $("#stMsg").textContent = `Need ${w.price} 🪙 for the ${w.name}. Do jobs in town to earn coins.`; return; }
    const shop = (world.gunshops || []).find((g) => g.town === storeAt.town);
    if (!shop || !serveGun(shop.st, w.id)) { $("#stMsg").textContent = "Chettan is busy. One moment…"; return; }
    if (!ow.includes(w.id)) { wallet -= w.price; store.set("wallet", wallet); sfx("coin"); }
    closeStore();
    pushFeed(`🧔 "ഒന്ന് നിൽക്ക്, ഇപ്പോ എടുത്തു തരാം" · Chettan is fetching your ${w.emoji} ${esc(w.name)}`, "me");
    return;
  }
  const b = e.target.closest("[data-food]");
  if (!b) return;
  const f = SK.FOODS.find((x) => x.id === b.dataset.food);
  wallet = store.get("wallet", 0);
  if (wallet < f.price) { $("#stMsg").textContent = storeAt.kind === "chaya" ? `Not enough coins! Click 🍽️ Wash Dishes to earn +15 🪙` : `Not enough coins for ${f.name}. Take a job in town to earn some!`; return; }
  socket.emit("buy", f.id, (res) => {
    if (!res || !res.ok) { $("#stMsg").textContent = res && res.why === "far" ? "Come closer to the shop." : "Can't buy that now."; return; }
    wallet = store.get("wallet", 0) - f.price; store.set("wallet", wallet);
    $("#stMsg").textContent = `${f.emoji} Nice ${f.name.toLowerCase()}! Energy ${res.en}`;
    sfx("coin");
    renderStore();
  });
});
$("#stClose").onclick = closeStore;
$("#stDress").onclick = () => openShop();
$("#storeUi").addEventListener("click", (e) => { if (e.target.id === "storeUi") closeStore(); });
window.addEventListener("loadout-change", () => {
  if (inGame) { const lo = loadout(); socket.emit("loadout", { outfit: lo.outfit, glasses: lo.glasses, oc: lo.oc }); if (curMode === "adventure") renderStore(); }
});
$("#jhQuit").onclick = () => { socket.emit("input", { q: ++inputSeq, mx: 0, my: 0, a: view.yaw, jq: 1 }); };

function updateJobHud(mine) {
  const j = latest.job, sj = !j && latest.story; $("#jobHud").classList.toggle("hidden", !j);
  jobBeam.visible = !!j || !!(sj && sj.k !== "evade" && sj.k !== "fight" && !story?.talking); if (sj) { jobBeam.position.set(sj.x, SK.heightAt(MAP, sj.x, sj.y), sj.y); jobBeam.children[0].material.opacity = 0.22 + Math.sin(performance.now() / 260) * 0.1; }
  if (!j) return;
  const J = SK.JOBS[j.k];
  const d = Math.hypot(j.x - me.x, j.y - me.y);
  $("#jhTitle").textContent = `${J.emoji} ${J.name} · ${J.pay} 🪙`;
  $("#jhStep").textContent = `${j.i + 1}/${j.n} · ${j.lb}`;
  const here = d < j.r;
  $("#jhFill").style.width = `${j.w ? Math.min(100, (j.pr / j.w) * 100) : here ? 100 : 0}%`;
  $("#jhMeta").textContent = here ? (j.w ? (mine.en <= 0 ? "Too tired to work. Have a chaya ☕" : "Stand still to work…") : "") : `${Math.round(d / 10)} m away · follow the yellow light`;
  if (j.end) $("#jhMeta").textContent += ` · ⏱ ${Math.max(0, Math.ceil(j.end / 1000))}s`;
  jobBeam.position.set(j.x, SK.heightAt(MAP, j.x, j.y), j.y);
  jobBeam.children[0].material.opacity = 0.22 + Math.sin(performance.now() / 260) * 0.1;
}

function buildZooAnimal(kind) {
  if (["elephant", "tiger", "lion", "deer", "peacock", "dog", "cow"].includes(kind)) return compactModel(buildAnimal(kind, 0, { dressed: false }));
  return buildAana();
}
function buildBird(kind) {
  const g = birdModel(kind); g.scale.setScalar(SK.PEOPLE * 1.2); g.userData.wings.forEach((w, i) => { w.visible = true; w.userData.wing = i ? -1 : 1; }); return g;
}
const critterMeshes = new Map();
function renderCritters(nowP) {
  const live = new Set();
  for (const [id, kind, x, y, a, scared] of (latest && latest.critters) || []) {
    live.add(id);
    let m = critterMeshes.get(id);
    if (!m) { m = compactModel(buildAnimal(kind, id)); m.scale.setScalar(PS()); m.userData.px = x; m.userData.py = y; m.userData.ph = 0; scene.add(m); critterMeshes.set(id, m); }
    const mv = Math.hypot(x - m.userData.px, y - m.userData.py); m.userData.px = x; m.userData.py = y;
    m.userData.ph += mv / PS() * (m.userData.beast ? m.userData.beast.rate : kind === "dog" ? 0.22 : 0.09);
    animateAnimal(m, m.userData.ph + nowP / 1000 * (mv > 0.2 ? 0 : 1), mv > 0.2, 1);
    m.position.set(x, SK.heightAt(MAP, x, y) + (scared ? Math.abs(Math.sin(nowP / 70)) * 6 : 0), y);
    m.rotation.y = -a;
  }
  for (const [id, m] of critterMeshes) if (!live.has(id)) { scene.remove(m); critterMeshes.delete(id); }
}

function animateNpcs(nowP) {
  for (const b of world.birds || []) {
    const t = nowP / 1000 * b.sp + b.ph;
    const bx = me.x + b.ox + Math.cos(t) * 420, bz = me.y + b.oz + Math.sin(t) * 420;
    b.mesh.position.set(bx, SK.heightAt(MAP, bx, bz) + b.h + Math.sin(t * 2) * 18, bz);
    b.mesh.rotation.y = -t - Math.PI / 2;
    const flap = Math.sin(nowP / 90 + b.ph) * 0.55;
    for (const c of b.mesh.children) if (c.userData.wing) c.rotation.x = flap * c.userData.wing;
  }
  for (const f of world.fallsFx || []) {
    if (Math.hypot(f.x - me.x, f.y - me.y) > 4500) continue;
    const s = 0.85 + Math.sin(nowP / 110) * 0.08;
    for (const st of f.streams || [f.stream]) { if (st.material.map) st.material.map.offset.y = (nowP / 1000) * 1.4; }
    f.foam.scale.set(s, 1 + Math.sin(nowP / 140) * 0.25, s);
  }
  if (MAP.coastX) {
    if (!world.seaWave) {
      const g = new THREE.PlaneGeometry(55, 2400, 1, 24);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.42, depthWrite: false });
      world.seaWave = new THREE.Mesh(g, m);
      world.seaWave.userData.keep = true;
      worldGroup.add(world.seaWave);
    }
    const cy = Math.max(1200, Math.min(MAP.world.h - 1200, me.y));
    const swell = Math.sin(nowP / 520) * 18;
    const pos = world.seaWave.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lz = pos.getZ(i);
      const baseX = i % 2 === 0 ? -24 : 24;
      pos.setX(i, MAP.coastX(cy + lz) + baseX + swell);
    }
    pos.needsUpdate = true;
    world.seaWave.position.set(0, 4.2, cy);
    world.seaWave.material.opacity = 0.28 + Math.max(0, Math.sin(nowP / 520)) * 0.28;
  }
  for (const n of world.npcs || []) {
    if (Math.hypot(n.x - me.x, n.y - me.y) > 2200) continue;
    const baseY = SK.heightAt(MAP, n.x, n.y);
    if (n.role === "chaya") {
      // realistic meter-chaya pouring sway & bob
      const t = nowP / 240 + n.x * 0.01;
      n.mesh.position.y = baseY + Math.abs(Math.sin(t)) * 3.5;
      n.mesh.rotation.z = Math.sin(t * 0.7) * 0.08;
      const d = Math.hypot(me.x - n.x, me.y - n.y);
      n.mesh.rotation.y = d < 260 ? -Math.atan2(me.y - n.y, me.x - n.x) : -n.a + Math.sin(t * 0.5) * 0.18;
    } else if (n.role === "ticket") {
      const d = Math.hypot(me.x - n.x, me.y - n.y);
      n.mesh.rotation.y = d < 280 ? -Math.atan2(me.y - n.y, me.x - n.x) : -n.a;
      n.mesh.position.y = baseY + Math.sin(nowP / 500) * 1.2;
    }
  }
}
let rainPts = null;
function equipGun(id) {
  if (!WEAPONS[id] || !inGame) return;
  socket.emit("loadout", { weapon: id });
  if (!$("#gtaWheel").classList.contains("hidden")) toggleGtaWheel(false);
}
let lastGtaKey = "";
function renderGtaGuns(activeId) {
  const show = inGame && (curMode === "shoot" || curMode === "zombie" || curMode === "adventure");
  $("#gtaGuns").classList.toggle("hidden", !show);
  if (!show) return;
  const ownedW = (curMode === "adventure" ? ["kai"] : []).concat(store.get("owned-w", ["pistol"]));
  const key = ownedW.join(",") + "|" + activeId;
  if (key === lastGtaKey) return;
  lastGtaKey = key;
  $("#gtaGuns").innerHTML = ownedW.map((id, i) => {
    const w = WEAPONS[id]; if (!w) return "";
    return `<button type="button" class="gta-slot ${id === activeId ? "act" : ""}" data-g="${id}" title="${esc(w.name)} (${i < 9 ? i + 1 : "G"})">${i < 9 ? `<b>${i + 1}</b>` : ""}${w.emoji}</button>`;
  }).join("") + `<button type="button" class="gta-slot" id="gtaWheelBtn" title="Weapon Wheel (G)"><b>G</b>🎡</button>`;
}
function toggleGtaWheel(force) {
  const el = $("#gtaWheel");
  const open = force !== undefined ? force : el.classList.contains("hidden");
  el.classList.toggle("hidden", !open);
  if (!open) return;
  if (document.pointerLockElement) document.exitPointerLock();
  const ownedW = (curMode === "adventure" ? ["kai"] : []).concat(store.get("owned-w", ["pistol"]));
  const mine = latest && latest.players.find((p) => p.id === myId);
  const act = (mine && mine.w) || "pistol";
  const R = Math.min(185, Math.max(125, ownedW.length * 14));
  $("#gwSlots").innerHTML = ownedW.map((id, i) => {
    const w = WEAPONS[id]; if (!w) return "";
    const a = (i / ownedW.length) * Math.PI * 2 - Math.PI / 2;
    return `<button type="button" class="gw-item ${id === act ? "act" : ""}" data-g="${id}" style="left:${Math.round(Math.cos(a) * R)}px;top:${Math.round(Math.sin(a) * R)}px"><span>${w.emoji}</span><small>${esc(w.name)}</small></button>`;
  }).join("");
  const aw = WEAPONS[act] || WEAPONS.pistol;
  $("#gwCenter").innerHTML = `${aw.emoji} ${esc(aw.name)}<small>Click gun or press 1–9</small>`;
}
$("#gtaGuns").addEventListener("click", (e) => {
  if (e.target.closest("#gtaWheelBtn")) { toggleGtaWheel(true); return; }
  const b = e.target.closest("[data-g]"); if (b) equipGun(b.dataset.g);
});
$("#gtaWheel").addEventListener("click", (e) => {
  const b = e.target.closest("[data-g]");
  if (b) equipGun(b.dataset.g); else toggleGtaWheel(false);
});
// a flight you bought ends with your plane coming in to land; tap or press a key to skip
let flying = null;
function startFlight(code) { const L = (world.airports || []).find((q) => q.ap.code === code); if (!L || !L.planes.length) return; flying = { L, t: 6 }; setTimeout(() => { const off = () => { if (flying) { flying.L.cine = null; flying = null; } removeEventListener("pointerdown", off); removeEventListener("keydown", off); }; addEventListener("pointerdown", off); addEventListener("keydown", off); }, 600); }
function flightCam(dt) {
  const F = flying; F.t += dt * 1.6; if (F.t > 30) { F.L.cine = null; flying = null; return; }
  F.L.cine = { t: F.t }; const ap = F.L.ap, p = SK.flightPose(ap, 0, 0), q = flightAt(ap, F.t), side = 1 - Math.min(1, F.t / 30); void p;
  camera.position.set(q.x + 620 + 500 * side, q.alt + 190 + 160 * side, q.y + 760 - 420 * side); camera.lookAt(q.x, q.alt + 90, q.y); camera.updateMatrixWorld();
}
const flightAt = (ap, t) => SK.flightPose(ap, 0, t - ap.L * 0.013 - (ap.code.charCodeAt(0) % 7) * 13);
// what trains sound like: a rumble on the rails, the horn, the bell and the announcement
let rumble = null;
function trainSound(what, a, st, mine, p) {
  if (what === "hum") { if (!actx || muted) a = 0; if (!rumble) { if (!actx || a < 0.02) return; const n = actx.sampleRate * 2, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < n; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.02; const t = i / actx.sampleRate, k = (t * 2.0) % 1; d[i] = b * 4 + (Math.exp(-k * 26) + Math.exp(-Math.abs(k - 0.13) * 30)) * (Math.random() - 0.5) * 0.35; } const src = actx.createBufferSource(); src.buffer = buf; src.loop = true; const f = actx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 420; const g = actx.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(actx.destination); src.start(); rumble = { g, src }; } rumble.g.gain.setTargetAtTime(Math.min(0.4, a * 0.42), actx.currentTime, 0.3); rumble.src.playbackRate.setTargetAtTime(0.5 + Math.min(1, a) * 0.9, actx.currentTime, 0.4); return; }
  if (!st) return;
  if (what === "leave") { if (a === "rail" && Math.hypot(p.x - me.x, p.y - me.y) < 1500) sfx("horn"); return; }
  if (mine || Math.hypot(p.x - me.x, p.y - me.y) < 800) { sfx("bell", null, null, 0.2); setTimeout(() => sfx("bell", null, null, 0.14), 350); speakMl(mine ? `അടുത്ത സ്റ്റേഷൻ ${st.ml}` : `യാത്രക്കാരുടെ ശ്രദ്ധയ്ക്ക്, ${a === "metro" ? "മെട്രോ" : "കേരള എക്സ്പ്രസ്"} പ്ലാറ്റ്ഫോമിൽ എത്തിയിരിക്കുന്നു`); }
}
// sitting in a coach or a plane: the camera is your eyes, and turns with the vehicle
let rideView = { on: false, out: false, h: 0 };
const flyNow = (mine) => (mine && mine.fl ? SK.flightPose(MAP.airports[mine.fl[0]], mine.fl[1], world.rail ? world.rail.sec : Date.now() / 1000) : null);
function rideCamera(mine) {
  const fl = flyNow(mine), on = !!(world.rail && (fl || (world.rail.ride && mine && mine.tn != null))); if (!on) { if (rideView.on) { rideView.on = false; world.rail && world.rail.cabinOff(); camera.near = rideView.near; camera.updateProjectionMatrix(); } return false; }
  let h; if (fl) { h = world.rail.cabin(fl, camPos); if (rideView.out) world.rail.cabinOff(); } else h = world.rail.seat(camPos);
  if (!rideView.on) { rideView.on = true; rideView.near = camera.near; camera.near = 1.2; camera.updateProjectionMatrix(); view.yaw = h + (fl ? 0.9 : world.rail.ride.kind === "rail" ? 0.65 : -Math.PI / 2 + 0.5); view.pitch = 0.05; }
  else { let d = h - rideView.h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; view.yaw += d; }
  rideView.h = h; const cp = Math.cos(view.pitch); lookDir.set(Math.cos(view.yaw) * cp, -Math.sin(view.pitch), Math.sin(view.yaw) * cp);
  if (rideView.out) { if (fl) camTarget.set(fl.x, fl.alt + 90, fl.y); else { world.rail.centre(camTarget); camTarget.y += 80; } camPos.copy(camTarget).addScaledVector(lookDir, fl ? -1100 : -620); camPos.y = Math.max(camPos.y, SK.heightAt(MAP, camPos.x, camPos.z) + 20); }
  camera.position.copy(camPos); camera.lookAt(camTarget.copy(camPos).addScaledVector(lookDir, 300)); placeSun(me.x, me.y); return true;
}
// the roar of a jet, louder as it opens up and comes near
let jet = null;
function jetSound(v) {
  if (!actx || muted) v = 0;
  if (!jet) { if (v < 0.02 || !actx) return; const n = actx.sampleRate * 3, buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < n; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 5 * Math.min(1, i / 4000, (n - i) / 4000) + Math.sin(i * 0.19) * 0.02; } const src = actx.createBufferSource(); src.buffer = buf; src.loop = true; const f = actx.createBiquadFilter(); f.type = "lowpass"; const g = actx.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(actx.destination); src.start(); jet = { f, g }; }
  const t = actx.currentTime; jet.g.gain.setTargetAtTime(Math.min(0.5, v * 0.55), t, 0.25); jet.f.frequency.setTargetAtTime(300 + v * 2600, t, 0.3);
}
let story = null, phone = null, house = null, fadeT = 0;
function makeHouse() {
  house = homeApp({ socket, isTouch, esc, sfx, $, view, renderer, camera, store, myId: () => myId, inGame: () => inGame && curMode === "adventure", now: () => Date.now() + (clockOffset || 0), map: () => MAP, me: () => me, wallet: () => store.get("wallet", 0), setWallet: (n) => { wallet = n; store.set("wallet", n); }, push: () => { bankCoins(); account.push(true); }, feed: (h) => pushFeed(h, "me"), announce: queueAnnounce, fade, code: () => roomCode, roomName: () => "കളിമുറ്റം",
    owner: (id) => plotOwners.get(id), isMe: (n) => { const a = account.get(); return !!a && a.name.toLowerCase() === n.toLowerCase(); }, radio: () => { audioInit(); toggleRadio(); }, dress: () => { if (document.pointerLockElement) document.exitPointerLock(); keys.clear(); openShop(); } });
}
// inside a house: its own small world, so the street outside costs nothing
let inHouse = false;
function leaveHouse(gone) { if (!inHouse && !gone) return; inHouse = false; document.body.classList.remove("in-home"); if (gone) house.clear(); else house.out(); for (const av of avatars.values()) scene.add(av.root); inputHist = []; visOff.x = visOff.y = 0; actKind = null; actStore = null; $("#carTip").classList.add("hidden"); $("#carBtn").classList.add("hidden"); }
function houseFrame(nowP, dt, mine) {
  if (!house) makeHouse(); if (!inHouse) { inHouse = true; document.body.classList.add("in-home"); if (sbOpen) openSb(false); if (gait.lock) stopStick(); me.x = mine.x; me.y = mine.y; inputHist = []; visOff.x = visOff.y = 0; engineStop(); for (const o of advCars.values()) scene.remove(o.mesh); advCars.clear(); setRainSound(null, 0); jetSound(0); trainSound("hum", 0); }
  const inp = readInput(); inp.fire = false; if (house.decorating) { inp.mx = inp.my = 0; }
  if (me.lv !== mine.lv || Math.abs(me.x - mine.x) > 500 || Math.abs(me.y - mine.y) > 400) { me.x = mine.x; me.y = mine.y; me.lv = mine.lv; inputHist = []; visOff.x = visOff.y = 0; }
  if (mine.hs) { me.x = mine.x; me.y = mine.y; inputHist = []; visOff.x = visOff.y = 0; }
  else { reconcile(mine); const q = SK.stepLv(MAP, me, inp.mx, inp.my, dt, SK.tiredSpeed(mine.en) * (chatOpen ? 0 : 1), {}); me.x = q.x; me.y = q.y; }
  easeVis(dt);
  if (nowP - lastSend > 30) { const q = ++inputSeq; socket.emit("input", { q, mx: +inp.mx.toFixed(3), my: +inp.my.toFixed(3), a: +inp.a.toFixed(3), fire: false, reload: false, sw: false, jump: wantJump, e: false }); wantJump = wantE = wantReload = wantSwap = false; recordInput(q); lastSend = nowP; }
  const at = { x: me.x + visOff.x, y: me.y + visOff.y }, tip = house.frame(dt, me, mine, latest, k);
  actKind = tip && tip[2] ? "house-in" : null; actStore = tip && tip[2]; $("#carTip").classList.toggle("hidden", !tip); $("#carBtn").classList.toggle("hidden", !actKind); if (tip) { $("#carTip").classList.add("travel"); if ($("#carTip").dataset.h !== tip[0]) { $("#carTip").dataset.h = tip[0]; } if ($("#carTip").innerHTML !== tip[0]) $("#carTip").innerHTML = tip[0]; if ($("#carBtn").textContent !== tip[1]) $("#carBtn").textContent = tip[1]; }
  if (phone) phone.frame(me, mine, latest, nowP);
  if (!house.inside) return;                     // the rooms are still on their way: the screen is dark
  const seen = new Set();
  for (const p0 of interpPlayers()) {
    if (p0.lv !== mine.lv) continue; const mineP = p0.id === myId, p = mineP ? { ...p0, x: at.x, y: at.y, a: inp.a, lv: me.lv } : p0; seen.add(p.id); let av = avatars.get(p.id);
    if (av && (av.outfit !== (p.o || "mundu") || av.gl !== (p.gl || 0) || av.oc !== (p.oc || ""))) { av.dispose(); av = null; } if (!av) { av = new Avatar(p); avatars.set(p.id, av); } if (av.root.parent !== house.scene) house.scene.add(av.root); p.w = "kai"; av.update(p, dt, mineP, latest.leaderId === p.id, nowP);
  }
  for (const [id, av] of avatars) if (!seen.has(id)) { av.dispose(); avatars.delete(id); }
  handButtons(mine); if (!(phone && phone.cam && phone.camera(camera))) house.camera(camera, dt, at.x, at.y);
  house.scene.environment = scene.environment; house.scene.environmentIntensity = 0.35; if (!mapOver()) renderer.render(house.scene, camera);
}
// a black screen with the place's name while the auto drives
function fade(big, small) { let f = $("#fade"); if (!f) { f = document.createElement("div"); f.id = "fade"; document.body.appendChild(f); } clearTimeout(fadeT); if (big == null) { f.classList.remove("on"); return; } f.innerHTML = `<b>${esc(big)}</b><span>${esc(small || "")}</span>`; f.classList.add("on"); fadeT = setTimeout(() => f.classList.remove("on"), 6000); }
function makePhone() {
  phone = phoneApp({ socket, isTouch, esc, sfx, $, view, myId: () => myId, inGame: () => inGame && curMode === "adventure", now: () => Date.now() + (clockOffset || 0), map: () => MAP, wallet: () => store.get("wallet", 0), pay: (n) => { wallet = Math.max(0, store.get("wallet", 0) - n); store.set("wallet", wallet); }, code: () => roomCode, copy: () => $("#copyBtn").click(), feed: (h) => pushFeed(h, "me"), speak: speakMl, audio: () => { audioInit(); return actx; }, waypoint: (x, y) => { window.advWaypoint = { x, y }; }, openMap: toggleMap, radio: () => { audioInit(); toggleRadio(); }, story: () => story && story.open(), pooram: () => poo && poo.go(), edit: editHud, fade, avatar: () => avatars.get(myId), floor: () => meFloor() ?? SK.heightAt(MAP, me.x, me.y), place: () => { const l = nearest(MAP.landmarks, 1500); return l ? l.ml || l.name : lastRegion || "Kerala"; }, paint: () => { updateCamera(0); paintFrame(); return renderer.domElement; } });
}
function makeStory() { story = storyMode({ socket, isTouch, scene, store, sfx, pushFeed, esc, $, speak: speakMl, map: () => MAP, myId: () => myId, avatar: () => avatars.get(myId), comic: (x, y) => comic(x, y, HITS[Math.floor(Math.random() * HITS.length)]), hitMarker: (down) => { hitMarker(); shake = Math.max(shake, down ? 6 : 3); if (isTouch && navigator.vibrate) navigator.vibrate(down ? 45 : 18); }, saved: () => account.push(true) }); }
let poo = null, pooMap = null, pooNight = false;
function makePoo() {
  poo = pooramGame({ socket, isTouch, scene, sfx, $, pushFeed, announce: queueAnnounce, map: () => MAP, myId: () => myId, serverNow: () => Date.now() + (clockOffset || 0), night: () => pooNight, look: (a) => { view.yaw = a; view.pitch = 0.12; }, ratio: () => renderer.getPixelRatio(),
    boom: (q) => { const v = 1 - q / 5600; if (v > 0.03) sfx("vedi", null, null, v); }, drum: (q, s, i) => { const v = Math.max(0, 1 - q / 1700); if (v > 0.03) sfx("melam", null, null, [v * v * s, i]); }, onFlash: (v) => { if (v > 0) hemi.intensity += v * 1.3; } });
}
function updateWeatherFx(dt) {
  if (!MAP.adventure) return;
  if (world.airports) tickAirports(world.airports, dt, me, Date.now() + (clockOffset || 0), jetSound);
  for (const z of world.beasts || []) if (Math.hypot(z.position.x - me.x, z.position.z - me.y) < 1800) animateAnimal(z, performance.now() / 1000, false);
  if (world.welcome && MAP.welcome) tickWelcome(world.welcome, dt, Math.hypot(MAP.welcome.x - me.x, MAP.welcome.y - me.y) < 1400);
  // small detailed things are only drawn when you're close enough to see them
  for (const gs of world.gunshops || []) { const near = Math.hypot(gs.x - me.x, gs.y - me.y) < (isTouch ? 900 : 1500); gs.st.g.visible = near; if (near) tickGunShop(gs.st, dt); }
  if (world.plotBoards) for (const b of world.plotBoards.values()) b.g.visible = Math.hypot(b.g.position.x - me.x, b.g.position.z - me.y) < 1600;
  if (world.land) {
    const L = world.land; L.tick(me.x, me.y, !world.landed); world.landed = true; tickRivers(world.rivers, me);
    // forest follows the finely cut land, one square at a time
    if (world.woods) { for (const [k, c] of L.chunks) if (!world.woods.has(k)) { const m = forest(MAP, SK, c.x, c.z, 1600, (x, z) => !grassAllowed(x, z), getFoliage()); world.woods.set(k, m); if (m) worldGroup.add(m); break; } for (const [k, m] of world.woods) if (!L.chunks.has(k)) { if (m) { worldGroup.remove(m); m.children.forEach((q) => q.dispose()); } world.woods.delete(k); } }
  }
  if (world.rail) {
    const sec = world.rail.clock(Date.now() + (clockOffset || 0)), mn = latest && latest.players.find((p) => p.id === myId), ride = mn && mn.tn != null ? { kind: mn.mtr ? "metro" : "rail", i: mn.tn } : null;
    world.rail.tick(sec, me, ride, trainSound); tickStations(world.stations, MAP, SK, sec, me, dt); tickMetro(world.metro, MAP, SK, sec, me);
    SK.gatesTick(MAP, sec); tickGates(world.gates, sec, me, dt, () => sfx("bell", null, null, 0.08));
  }
  if (world.gpsBeam) {
    const wp = (latest && latest.tx) ? { x: latest.tx[0], y: latest.tx[1] } : window.advWaypoint;
    world.gpsBeam.visible = !!wp;
    if (wp) {
      world.gpsBeam.position.set(wp.x, SK.heightAt(MAP, wp.x, wp.y), wp.y);
      if (window.advWaypoint && !latest?.tx && Math.hypot(me.x - wp.x, me.y - wp.y) < 160) window.advWaypoint = null;
    }
  }
  const w = (latest && latest.w) || "clear";
  const tod = (latest && latest.tod != null) ? latest.tod : 0.28;
  const isNight = tod > 0.82 || tod < 0.12;
  const isSunset = (tod >= 0.68 && tod <= 0.82) || (tod >= 0.12 && tod <= 0.18);
  // sky look: clouds thicken for rain/mist, the sun crosses from east to west through the day
  skyLook.cloud = w === "rain" ? 0.98 : w === "mist" ? 0.72 : 0.42;
  skyLook.cloudCol.set(w === "rain" ? "#8d99a3" : isSunset ? "#ffd2a8" : "#ffffff");
  skyLook.sunVis = isNight ? 0 : w === "rain" ? 0.12 : w === "mist" ? 0.45 : 1;
  {
    const day = Math.min(1, Math.max(0, (tod - 0.12) / 0.7)), ang = isNight ? Math.PI * 0.62 : 0.18 + day * (Math.PI - 0.36);
    skyLook.sunDir.set(Math.cos(ang) * 0.85, Math.max(0.28, Math.sin(ang)), 0.38).normalize();
  }
  const airBoost = (myDrive.alt || 0) > 80 && (VEHICLES[myDrive.veh] || {}).air ? 2500 : 0;
  const baseSky = isNight ? "#0d1a33" : isSunset ? "#efb07a" : "#cfe9f3";
  const cfg = {
    clear: { sky: baseSky, near: (isNight ? 2400 : 3500) + airBoost, far: (isNight ? 5800 : 7500) + airBoost },
    rain:  { sky: isNight ? "#0a1326" : "#7e96a8", near: 2200 + airBoost, far: 5400 + airBoost },
    mist:  { sky: isNight ? "#111f38" : "#dce9ed", near: 1400 + airBoost, far: 4200 + airBoost },
  }[w] || { sky: baseSky, near: 3500, far: 7500 };
  // everything eases in over several seconds: weather (rain/mist/clear) and the day/night light
  // right after joining, jump straight to the current light instead of fading in from morning
  const snapNow = !!updateWeatherFx.snap && latest && latest.tod != null; if (snapNow) updateWeatherFx.snap = false;
  const ease = snapNow ? 1 : Math.min(1, dt * 0.35);
  // street lamps come on at dusk and go off in the morning
  { const want = isNight ? 1 : isSunset && tod > 0.5 ? 0.55 : 0; const v = snapNow ? want : lampGlow + (want - lampGlow) * Math.min(1, dt * 0.5); if (Math.abs(v - lampGlow) > 0.002 || (want === 0 && lampGlow > 0)) setLampGlow(v < 0.003 ? 0 : v); }
  const wet = w === "rain" ? 1 : 0;
  updateWeatherFx.rain = snapNow ? wet : (updateWeatherFx.rain || 0) + (wet - (updateWeatherFx.rain || 0)) * Math.min(1, dt * 0.25);
  const dim = w === "clear" ? 1 : w === "rain" ? 0.75 : 0.88;
  updateWeatherFx.hemi = (updateWeatherFx.hemi ?? 1.15) + ((isNight ? 0.32 : isSunset ? 0.85 : 1.15) * dim - (updateWeatherFx.hemi ?? 1.15)) * ease;
  updateWeatherFx.sun = (updateWeatherFx.sun ?? 2) + ((isNight ? 0.35 : isSunset ? 1.45 : 2.0) * dim - (updateWeatherFx.sun ?? 2)) * ease;
  hemi.intensity = updateWeatherFx.hemi;
  sun.intensity = updateWeatherFx.sun;
  // Monsoon lightning & thunder during rain
  setRainSound(actx && !muted ? actx : null, updateWeatherFx.rain || 0);
  if (w === "rain") {
    const nowP = performance.now();
    if (!updateWeatherFx.lAt) updateWeatherFx.lAt = nowP + 5000 + Math.random() * 9000;
    if (nowP > updateWeatherFx.lAt && updateWeatherFx.rain > 0.6) {
      updateWeatherFx.lAt = nowP + 7000 + Math.random() * 15000;
      const a = Math.random() * Math.PI * 2, d = 1400 + Math.random() * 4200, bx = me.x + Math.cos(a) * d, bz = me.y + Math.sin(a) * d;
      const bolt = makeBolt(bx, SK.heightAt(MAP, bx, bz), bz); bolt.visible = false; scene.add(bolt);
      updateWeatherFx.bolt = { g: bolt, t0: nowP, d };
      if (actx && !muted) setTimeout(() => thunder(actx, d), 200 + (d / 1700) * 1000);
    }
    const B = updateWeatherFx.bolt;
    if (B) {
      const t = nowP - B.t0, on = (t < 70) || (t > 130 && t < 200) || (t > 290 && t < 420);
      B.g.visible = on;
      B.g.children.forEach((m) => { m.material.opacity = (m === B.g.children[1] ? 1 : 0.35) * (t > 290 ? 1 - (t - 290) / 160 : 1); });
      if (on) hemi.intensity = 1.2 + 1.6 * Math.max(0, 1 - B.d / 6000) + 0.6;
      if (t > 480) { scene.remove(B.g); B.g.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); updateWeatherFx.bolt = null; }
    }
  }
  if (curMode === "adventure") { if (!phone) makePhone(); const mn = latest && latest.players.find((p) => p.id === myId); phone.frame(mn && mn.cr && myDrive.ready ? myDrive : me, mn, latest, performance.now()); }
  // the story
  if (curMode === "adventure") { if (!story) makeStory(); const mn = latest && latest.players.find((p) => p.id === myId); story.frame(dt, mn && mn.cr && myDrive.ready ? myDrive : me, mn, latest, performance.now()); }
  // Thrissur Pooram
  if (MAP.thrissur && curMode === "adventure") { if (!poo) makePoo(); if (pooMap !== worldGroup) { pooMap = worldGroup; poo.setMap(MAP); } pooNight = isNight; const mn = latest && latest.players.find((p) => p.id === myId); poo.frame(dt, mn && mn.cr && myDrive.ready ? myDrive : me, mn, latest && latest.pm, performance.now()); }
  (updateWeatherFx.skyC ||= new THREE.Color()).set(cfg.sky);
  scene.background.lerp(updateWeatherFx.skyC, ease);
  scene.fog.color.copy(scene.background);
  const vw = perf.see * (isTouch ? 0.74 : 1);       // how far this device can afford to see
  scene.fog.near += (cfg.near * vw - scene.fog.near) * ease;
  scene.fog.far += (cfg.far * vw - scene.fog.far) * ease;
  if (!rainPts) {
    const N = 700, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 1200; pos[i * 3 + 1] = Math.random() * 500; pos[i * 3 + 2] = (Math.random() - 0.5) * 1200; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    rainPts = new THREE.Points(g, new THREE.PointsMaterial({ color: "#d6ecff", size: 4, transparent: true, opacity: 0.72 }));
    scene.add(rainPts);
  }
  // rain fades in and out: drops thicken over ~6 s instead of appearing all at once
  const rAmt = updateWeatherFx.rain;
  rainPts.visible = rAmt > 0.02;
  rainPts.material.opacity = 0.72 * Math.min(1, rAmt * 1.4);
  rainPts.geometry.setDrawRange(0, Math.round(rainPts.geometry.attributes.position.count * rAmt));
  if (rainPts.visible) {
    rainPts.position.set(camera.position.x, Math.max(0, camera.position.y - 180), camera.position.z);
    const pos = rainPts.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - 680 * dt;
      if (y < 0) y += 500;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }
}
$("#jailFineBtn").onclick = () => socket.emit("jail", "fine", (r) => { if (r && !r.ok && r.why === "coins") pushFeed("Need ₹100 coins to pay the fine!", "info"); });
$("#jailWorkBtn").onclick = () => socket.emit("jail", "work", () => {});
$("#phJoinBtn").onclick = () => socket.emit("portal_join", false, () => {});
$("#phStartBtn").onclick = () => socket.emit("portal_join", true, () => {});

let lowGfx = false, radioTimer = 0;
function toggleLowGfx() {
  lowGfx = !lowGfx;
  renderer.shadowMap.enabled = !lowGfx && !isTouch;
  renderer.setPixelRatio(lowGfx ? Math.min(1, baseRatio()) : baseRatio() * perf.res);
  for (const b of world.birds || []) b.mesh.visible = !lowGfx;
  pushFeed(lowGfx ? "⚡ Low Graphics Mode ON (Max FPS)" : "✨ High Graphics Mode ON", "info");
}
function toggleRadio() {
  if (radioTimer) { clearInterval(radioTimer); radioTimer = 0; pushFeed("📻 Kerala Radio OFF", "info"); return; }
  const notes = [261.6, 293.7, 329.6, 392.0, 440.0, 392.0, 329.6, 293.7];
  let step = 0;
  radioTimer = setInterval(() => {
    if (!inGame || muted) return;
    sfx("drum", null, null);
    if (step % 2 === 0) sfx("note", null, null, notes[(step / 2) % notes.length]);
    step++;
  }, 320);
  pushFeed("📻 Kerala Radio ON (Chenda & Beats) · Press U to stop", "me");
}

function updateAdvHud(mine) {
  if (storeAt && Math.hypot(storeAt.x - me.x, storeAt.y - me.y) > 220) closeStore();
  updateJobHud(mine);
  drawLed();
  cullChunks();
  bankCoins();
  const en = mine.en ?? 100;
  $("#tiredTip").classList.toggle("hidden", en >= 20 || !!mine.cr);
  $("#tiredTip").textContent = en <= 0 ? "😩 Fully tired! You can barely walk. Find a chayakkada ☕" : "😓 Getting tired… have a chaya or pazhampori at a shop ☕";
  const it = mine.it || [0, 0, 0, 0];
  const wIcon = { clear: "☀️ വെയിൽ", rain: "🌧️ മഴ", mist: "🌫️ തണുപ്പ്" }[latest.w || "clear"] || "☀️";
  const stars = "";
  { let b = $("#bustBar"); if (!b) { b = document.createElement("div"); b.id = "bustBar"; b.innerHTML = "<span lang=ml>🚔 പോലീസ് പിടിക്കുന്നു! ഓടിക്കോ</span><i><u></u></i>"; $("#hud").appendChild(b); } b.classList.toggle("hidden", !mine.bu); if (mine.bu) b.querySelector("u").style.width = `${mine.bu * 100}%`; }
  { const sh = $("#starsHud"), n = mine.wn || 0; sh.classList.toggle("hidden", !n); if (n) { [...sh.children].forEach((el, i) => el.classList.toggle("on", i < n)); sh.classList.toggle("hot", (latest.cars || []).some((c) => c[9] === "p" && Math.hypot(c[2] - mine.x, c[3] - mine.y) < 900)); } }
  void wIcon; void it; void stars;
  { const html = `🪙 <b>${mine.co ?? 0}</b>`; if (html !== updateHud._adv) { updateHud._adv = html; $("#advItems").innerHTML = html; } }
  // Top compass bar + distance to Taxi / GPS Waypoint
  const dirs = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  const di = Math.round((((view.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  const tgt = latest.tx ? { x: latest.tx[0], y: latest.tx[1], lbl: `🚕 ${latest.tx[2]}` } : window.advWaypoint ? { x: window.advWaypoint.x, y: window.advWaypoint.y, lbl: "📍 GPS" } : null;
  $("#compass").classList.remove("hidden");
  $("#compass").textContent = tgt ? `🧭 ${dirs[di]} · ${tgt.lbl} (${Math.round(Math.hypot(tgt.x - me.x, tgt.y - me.y) / 40)}m)` : `🧭 ${dirs[di]} · Kerala 5 km`;
  const jailed = (mine.jl || 0) > 0;
  $("#jailHud").classList.toggle("hidden", !jailed);
  if (jailed) {
    $("#jailTitle").textContent = `🔒 Central Jail · ${mine.jl}s left`;
    $("#jailFineBtn").disabled = (mine.co || 0) < 100;
  }
  const pt = latest && latest.portal;
  $("#portalHud").classList.toggle("hidden", !pt);
  if (pt) {
    const info = (MAP.portals || []).find((q) => q.game === pt.g) || { emoji: "🎮", name: pt.g };
    $("#phTitle").textContent = `${info.emoji} ${info.name} Counter`;
    $("#phMeta").textContent = `${pt.in} in ring · ${pt.r}/${pt.in} ready${pt.me ? " (You are ready ✅)" : ""}`;
    $("#phJoinBtn").textContent = pt.me ? "✅ Ready!" : "✅ Join (E)";
  }
  const reg = (MAP.regions || []).find((r) => me.y >= r.y0 && me.y < r.y1 && (!r.xa || me.x >= r.xa));
  const name = reg ? reg.name : "";
  if (name && name !== lastRegion) {
    lastRegion = name;
    const b = $("#regionBanner"); b.textContent = name; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show");
  }
}

// ---------------- controls help ----------------
let plainKeys = false;      // the help lists the keyboard; hints in the game name the controller when one is in use
const k = (x) => x.split("+").map((t) => `<kbd>${plainKeys ? t : pad.glyph(t)}</kbd>`).join(" ");
function helpRows(rows) { return `<ul>${rows.map(([a, b]) => `<li><span>${a}</span><span>${b}</span></li>`).join("")}</ul>`; }
function helpFor(mode) {
  plainKeys = true; try { helpBody(mode); } finally { plainKeys = false; }
  $("#helpBody").insertAdjacentHTML(pad.here() ? "afterbegin" : "beforeend", `<div><h3>🎮 Xbox / PlayStation</h3>${helpRows(pad.help(mode))}</div>`);
}
function helpBody(mode) {
  const common = [["Full map", k("M")], ["Scoreboard (hold)", k("Tab")], ["Controls (this)", k("H")], ["Sound on/off", k("N")]];
  const pc = {
    shoot: [["Move", k("W") + k("A") + k("S") + k("D")], ["Look / aim", "Mouse (click the game first)"], ["Shoot", "Left click"], ["Jump", k("Space")], ["Reload", k("R")], ["Switch weapon", k("Q")], ["Free the mouse", k("Esc")], ...common],
    zombie: [["Move", k("W") + k("A") + k("S") + k("D")], ["Look / aim", "Mouse (click the game first)"], ["Shoot", "Left click"], ["Reload", k("R")], ["Switch weapon", k("Q")], ["Jump", k("Space")], ["Tip", "Stay together; red dots on the minimap are zombies"], ...common],
    hide: [["Move", k("W") + k("A") + k("S") + k("D")], ["Look", "Mouse (click the game first)"], ["Turn into an object (hider)", k("1") + "…" + k("7")], ["Catch (seeker)", "Face it, get close, left click"], ["Jump", k("Space")], ["Free the mouse", k("Esc")], ...common],
    adventure: [["Thrissur Pooram", k("J") + " go there · " + k("Space") + " drum · " + k("1") + "–" + k("5") + " umbrellas"], ["Walk", k("W") + k("A") + k("S") + k("D")], ["Phone (calls, auto, camera)", k("O")], ["Story mode", k("L")], ["Run", "Hold " + k("Shift")], ["Fight (free hands)", "Click: punch, slap, kick · right-click: slap · " + k("Z") + " kick"], ["Chappal", k("C") + " take it off or put it on · click to hit · right-click to throw"], ["Look", "Mouse (click the game first)"], ["Jump", k("Space")], ["Take a job / open a shop", k("E") + " at the sign or shop"], ["Do the job", "Walk into the yellow light, stand still"], ["Get in / out of a vehicle", k("E")], ["Drive", `${k("W")} gas · ${k("S")} brake · ${k("A")}${k("D")} steer`], ["Free the mouse", k("Esc")], ...common],
    police: [["Move", k("W") + k("A") + k("S") + k("D")], ["Look", "Mouse"], ["Steal / jeep in & out", k("E")], ["Whistle (police) · Sprint (thief)", k("Q") + " or click"], ["Drive", k("W") + k("S") + " gas/brake, " + k("A") + k("D") + " steer"], ["Scoreboard", k("Tab")], ["Map", k("M")]],
    kutti: [["Aim (batting)", k("A") + " " + k("D") + " or drag"], ["Pop, then hit", k("Space") + " when the meter is high, " + k("Space") + " again in the air"], ["Run (fielding)", k("W") + k("A") + k("S") + k("D") + " or click a spot on the field"], ["Catch", "Be under the kutti when it lands"], ["Sound on/off", k("N")]],
    vallam: [["Row (thuzha)", k("Space") + " or click, on every drum beat"], ["Timing", "Tap when the shrinking ring meets the circle"], ["Together", "When your whole crew is on time, the boat surges"], ["Don't splash", "Extra taps between beats spoil the stroke"], ["Sound on/off", k("N")]],
    gotti: [["Slide on your line", "Drag along the dotted line, or " + k("A") + k("D")], ["Shoot", "Press on your gotti, pull back, let go (further = harder)"], ["Win a gotti", "Knock it out of the ring, then shoot again from where yours stopped"], ["Match", "3 rounds, most gotti wins"], ["Sound on/off", k("N")]],
    mono: [["Roll the dice", k("Space") + " or the 🎲 button"], ["Buy / skip a place", "The buttons, or " + k("B") + " / " + k("S")], ["Build houses", "Before rolling, tap a place in the build list"], ["See a square", "Click it on the board"], ["Police station", "Roll doubles, pay ₹50, or wait 3 turns"], ["Sound on/off", k("N")]],
    carrom: [["Slide the striker", "Drag along your line, or " + k("A") + k("D")], ["Shoot", "Press on the striker, pull back, let go (further = harder)"], ["Your coins", "Pocket one: shoot again"], ["Queen 👑", "Pocket it, then cover it with one of your coins"], ["Foul", "Striker in the pocket: one of your coins comes back"], ["Sound on/off", k("N")]],
    onam: [["Vadamvali", "Tap " + k("Space") + " as fast as you can"], ["Kasera kali", k("Space") + " the moment the music stops"], ["Uriyadi", k("Space") + " or click when the bell is loudest"], ["Pottu thodal", "Arrow keys / WASD to move, " + k("Space") + " to place"], ["Sound on/off", k("N")]],
    ludo: [["Roll the dice", k("Space") + " or the 🎲 button"], ["Move a pawn", "Click a glowing pawn, or " + k("1") + "…" + k("4")], ["6", "Bring a pawn out, and roll again"], ["Cut a pawn", "Land on it: it goes back to its yard, you roll again"], ["★ squares", "Safe: no cutting there"], ["Win", "All 4 pawns home (exact roll)"], ["Team mode", "Partners sit opposite and can't cut each other"], ["Sound on/off", k("N")]],
    snakes: [["Roll the dice", k("Space") + " or the 🎲 button"], ["6", "Roll again (three 6s in a row: turn lost)"], ["🪜 Ladder", "Climb up"], ["🐍 Snake head", "Slide down to its tail"], ["🍈 Chakka square", "+5 coins"], ["Win", "Land exactly on 100"], ["Team mode", "Once home, you roll for your teammate"], ["Sound on/off", k("N")]],
    race: [["Gas", k("W") + " or " + k("↑")], ["Brake / reverse", k("S") + " or " + k("Space")], ["Steer", k("A") + k("D") + " or " + k("←") + k("→")], ["Back on the track", k("R")], ["Full map", k("M")], ["Positions (hold)", k("Tab")], ["Controls (this)", k("H")]],
  }[mode] || [];
  const phone = {
    shoot: [["Move", "Left stick"], ["Look", "Drag the right side"], ["Shoot", "Hold FIRE"], ["Jump", "⤒ button"], ["Reload / switch", "R / weapon button"], ["Map / scores", "🗺 / 🏆"]],
    zombie: [["Move", "Left stick"], ["Look", "Drag the right side"], ["Shoot", "Hold FIRE"], ["Reload / switch", "R / weapon button"], ["Map", "🗺"]],
    hide: [["Move", "Left stick"], ["Look", "Drag the right side"], ["Turn into an object", "Object buttons at the bottom"], ["Catch", "CATCH button"], ["Jump", "⤒ button"], ["Map", "🗺"]],
    adventure: [["Thrissur Pooram", "Every second evening: tap പോകാം, then drum, climb an elephant, light rockets"], ["Walk", "Left stick"], ["Phone", "📱: calls, messages, auto, camera"], ["Story mode", "The green card on the left, or ☰ → Story"], ["Run", "Push the stick right out. Slide it far up to keep running"], ["Fight (free hands)", "👊 punch, slap, kick · 🖐️ slap"], ["Chappal", "🩴 take it off or put it on · 🎯 throw it"], ["Look", "Drag the right side"], ["Jump", "⤒ button"], ["Take a job / open a shop", "The button that shows up near it"], ["Do the job", "Walk into the yellow light, stand still"], ["Get in / out", "🚗 button near a vehicle"], ["Drive", "◀ ▶ steer · GAS · BRAKE"], ["Map", "🗺"]],
    police: [["Move", "Left stick"], ["Look", "Drag on the right side"], ["Steal / jeep", "The action button"], ["Whistle / Sprint", "The big button"], ["Drive", "◀ ▶ GAS BRAKE"]],
    kutti: [["Aim", "Drag left or right"], ["Pop, then hit", "Tap POP when the meter is high, then ADI in the air"], ["Field", "Tap a spot to run there; be under the kutti to catch"]],
    vallam: [["Row", "Tap THUZHA (or anywhere) on every drum beat"], ["Timing", "When the ring meets the circle"], ["Together", "Your whole crew on time = faster"]],
    gotti: [["Slide", "Drag along the dotted line"], ["Shoot", "Touch your gotti, pull back, let go"], ["Win", "Knock gotti out of the ring"]],
    mono: [["Roll", "🎲 Roll"], ["Buy / skip", "The buttons that show up"], ["Build", "Tap a place in the build list before rolling"], ["See a square", "Tap it on the board"]],
    carrom: [["Slide the striker", "Drag along your line"], ["Shoot", "Touch the striker, pull back, let go"], ["Queen 👑", "Pocket it, then cover it with your coin"]],
    onam: [["Every game", "The big button at the bottom"], ["Pottu thodal", "Drag to move, then PLACE"]],
    ludo: [["Roll the dice", "Tap 🎲 Roll"], ["Move a pawn", "Tap a glowing pawn"], ["6", "Bring a pawn out, roll again"], ["Win", "All 4 pawns home first"]],
    snakes: [["Roll the dice", "Tap 🎲 Roll"], ["Ladder / snake", "Up the ladder, down the snake"], ["Win", "Land exactly on 100"], ["Team mode", "Once home, you roll for your teammate"]],
    race: [["Steer", "◀ ▶ buttons"], ["Gas", "GAS"], ["Brake / reverse", "BRAKE"], ["Back on the track", "↺ button"], ["Positions", "🏆"]],
  }[mode] || [];
  const name = { shoot: "Shooting", hide: "Hide & Seek", adventure: "Adventure", race: "Race", snakes: "Paambum Koniyum", ludo: "Ludo", zombie: "Zombie Kerala", onam: "Onam Games", carrom: "Carrom", mono: "Kachavadam", gotti: "Gotti Kali", vallam: "Vallamkali", kutti: "Kuttiyum Kolum", police: "Kallanum Policum" }[mode];
  $("#helpTitle").textContent = `Controls · ${name}`;
  // on a phone only the phone controls matter
  $("#helpBody").innerHTML = isTouch ? `<div><h3>📱 Phone</h3>${helpRows(phone)}</div>` : `<div><h3>⌨️ Laptop / PC</h3>${helpRows(pc)}</div><div><h3>📱 Phone</h3>${helpRows(phone)}</div>`;
  $("#helpBody").classList.toggle("one", isTouch);
}
function toggleHelp(force) {
  const open = force ?? $("#help").classList.contains("hidden");
  if (open) { helpFor(inGame ? curMode : gameMode); if (document.pointerLockElement) document.exitPointerLock(); }
  $("#help").classList.toggle("hidden", !open);
}
$("#helpBtn").onclick = () => toggleHelp();
$("#hudBtn").onclick = () => { toggleHelp(); editHud(); };
$("#helpClose").onclick = () => toggleHelp(false);
$("#help").addEventListener("click", (e) => { if (e.target.id === "help") toggleHelp(false); });

function updateHideHud(mine) {
  const seeker = mine.r === "s";
  if (!seeker && mine.dg && mine.dg !== myDg && !myDg) { myDg = mine.dg; renderDgBar(); }
  if (seeker && myDg) { myDg = null; renderDgBar(); }
  document.body.classList.toggle("hider", !seeker);
  document.body.classList.toggle("seeker", seeker);
  const left = Math.max(0, Math.ceil((latest.timeLeft - (Date.now() - latest.recv)) / 1000));
  const blind = seeker && latest.phase === "hiding";
  $("#blind").classList.toggle("hidden", !blind);
  if (blind) $("#blindCount").textContent = left;
  const n = latest.hidersLeft;
  if (latest.phase === "hiding") {
    $("#roleTxt").textContent = seeker ? "👀 You are seeking" : "🙈 You are hiding";
    $("#roleSub").textContent = seeker ? `Eyes open in ${left}s` : `${isTouch ? "Pick an object below" : "Pick an object (1–7)"} and hide next to real ones! Seekers come in ${left}s`;
  } else if (latest.phase === "seeking") {
    $("#roleTxt").textContent = seeker ? "👀 You are seeking" : "🙈 You are hiding";
    $("#roleSub").textContent = seeker ? `Something looks odd? Face it, ${isTouch ? "tap CATCH" : "click"} · wrong = dizzy · ${n} hider${n === 1 ? "" : "s"} left` : `Stand still beside a real ${(SK.DISGUISES.find((d) => d.id === myDg) || { name: "object" }).name.toLowerCase()} · ${n} hider${n === 1 ? "" : "s"} left`;
  }
}

function pushFeed(html, cls) {
  const el = document.createElement("div");
  el.className = `feed-item ${cls || ""}`;
  el.innerHTML = html;
  const box = $("#feed");
  box.prepend(el);
  while (box.children.length > 5) box.lastElementChild.remove();
  setTimeout(() => el.remove(), 6000);
}

function queueAnnounce(big, small) { announceQ.push({ big, small }); if (performance.now() > announceUntil) nextAnnounce(); }
function nextAnnounce() {
  const a = announceQ.shift(), el = $("#announce");
  if (!a) { el.classList.remove("show"); return; }
  el.innerHTML = `${a.big}${a.small ? `<small>${a.small}</small>` : ""}`;
  el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  announceUntil = performance.now() + 1800;
  setTimeout(nextAnnounce, 1800);
}

function openSb(open) { sbOpen = open; $("#scoreboard").classList.toggle("hidden", !open); if (open) renderSb(); }
document.querySelectorAll("[data-sb]").forEach((b) => (b.onclick = () => {
  sbTab = b.dataset.sb;
  document.querySelectorAll("[data-sb]").forEach((x) => x.classList.toggle("active", x === b));
  renderSb();
}));
$("#sbClose").onclick = () => openSb(false);

function playersTable(list, opts = {}) {
  const head = curMode === "race"
    ? `<th>Place</th><th>Player</th><th>Vehicle</th><th class="num">Time</th><th class="num">Coins</th>`
    : curMode === "hide"
      ? `<th>Place</th><th>Player</th><th>Role</th><th class="num">Catches</th><th class="num">Points</th><th class="num">Coins</th>`
      : `<th>Place</th><th>Player</th><th class="num">Kills</th><th class="num">Deaths</th><th class="num">Points</th><th class="num">Coins</th>`;
  if (curMode === "adventure") {
    return `<table><thead><tr><th>Place</th><th>Player</th><th class="num">Coins</th><th class="num">Kills</th><th class="num">Places</th></tr></thead><tbody>
    ${list.map((p, i) => `<tr class="${i === 0 && opts.crown ? "first" : ""} ${p.id === myId ? "me" : ""}"><td>${placeLabel(i, opts.crown)}</td>
      <td><span class="sw" style="background:${p.color}"></span>${esc(p.name)}${p.bot ? " 🤖" : ""} <small>${esc(p.district)}</small></td>
      <td class="num">${p.coins}</td><td class="num">${p.kills}</td><td class="num">${p.places ?? p.dc ?? 0}</td></tr>`).join("")}</tbody></table>`;
  }
  const cells = (p) => curMode === "race"
    ? `<td>${(VEHICLES[p.vehicle] || {}).emoji || ""} ${(VEHICLES[p.vehicle] || {}).name || ""}</td><td class="num">${p.time ? fmtTime(p.time) : p.laps != null ? `DNF (lap ${p.laps + 1})` : "—"}</td><td class="num">${p.coins}</td>`
    : curMode === "hide"
      ? `<td>${p.survived ? "🙈 Survived" : p.role === "s" ? "👀 Seeker" : "🙈 Hiding"}</td><td class="num">${p.kills}</td><td class="num">${p.points}</td><td class="num">${p.coins}</td>`
      : `<td class="num">${p.kills}</td><td class="num">${p.deaths}</td><td class="num">${p.points}</td><td class="num">${p.coins}</td>`;
  return `<table><thead><tr>${head}</tr></thead><tbody>
    ${list.map((p, i) => `<tr class="${i === 0 && opts.crown ? "first" : ""} ${p.id === myId ? "me" : ""}">
      <td>${placeLabel(i, opts.crown)}</td>
      <td><span class="sw" style="background:${p.color}"></span>${p.team || p.tm ? TEAM_EM[p.team || p.tm] + " " : ""}${esc(p.name)}${p.bot ? " 🤖" : ""} <small>${esc(p.district)}</small></td>
      ${cells(p)}</tr>`).join("")}
    </tbody></table>`;
}
function districtsTable(list) {
  const col = curMode === "race" ? "Best place" : curMode === "hide" ? "Points" : curMode === "adventure" ? "Coins" : "Kills";
  const val = (d) => (curMode === "race" ? ordinal(d.best) : curMode === "hide" ? d.points : curMode === "adventure" ? d.coins : d.kills);
  const lit = (d) => (curMode === "race" ? true : curMode === "hide" ? d.points > 0 : curMode === "adventure" ? d.coins > 0 : d.kills > 0);
  return `<table><thead><tr><th>Place</th><th>District</th><th class="num">Players</th><th class="num">${col}</th></tr></thead><tbody>
    ${list.map((d, i) => `<tr class="${i === 0 && lit(d) ? "first" : ""}"><td>${placeLabel(i, lit(d))}</td><td>${esc(d.district)}</td><td class="num">${d.players}</td><td class="num">${val(d)}</td></tr>`).join("")}
    </tbody></table>`;
}
function liveDistricts(players) {
  const m = new Map();
  for (const p of players) {
    const d = m.get(p.d) || { district: p.d, players: 0, kills: 0, points: 0, best: 99 };
    d.coins = (d.coins || 0) + (p.co || 0);
    d.players++; d.kills += p.k || 0; d.points += p.pt || 0; d.best = Math.min(d.best, p.pl || 99); m.set(p.d, d);
  }
  const list = [...m.values()];
  if (curMode === "race") return list.sort((a, b) => a.best - b.best);
  if (curMode === "hide") return list.sort((a, b) => b.points - a.points);
  if (curMode === "adventure") return list.sort((a, b) => b.coins - a.coins);
  return list.sort((a, b) => b.kills - a.kills || b.players - a.players);
}
function renderSb() {
  if (!latest) return;
  const ranked = sortFor(latest.players);
  $("#sbBody").innerHTML = sbTab === "players"
    ? playersTable(ranked.map((p) => ({ id: p.id, name: p.n, district: p.d, kills: p.k, deaths: p.de, points: p.pt, coins: p.co, color: p.c, bot: p.b, role: p.r, dc: p.dc, tm: p.tm, vehicle: p.v, time: p.fin, laps: p.lap - 1 })), { crown: (curMode === "shoot" || curMode === "adventure") && !!latest.leaderId })
    : districtsTable(liveDistricts(latest.players));
}

function showResults(s) {
  const r = s.results;
  if (!r) return;
  $("#death").classList.add("hidden");
  $("#blind").classList.add("hidden");
  openSb(false);
  const top = r.players[0];
  const d0 = r.districts[0];
  let title, sub, crown;
  if (curMode === "race") {
    title = top && top.time ? (top.id === myId ? "You won the race! 🏁" : `${top.name} wins the race! 🏁`) : "Race over";
    sub = d0 ? `${d0.district} takes the top spot! 🏆` : "";
    crown = !!(top && top.time);
  } else if (curMode === "adventure") {
    title = top && top.coins > 0 ? (top.id === myId ? "You're the top collector! 👑" : `${top.name} is the top collector! 👑`) : "Adventure over";
    sub = d0 && d0.coins > 0 ? `${d0.district} collected the most coins 🏆` : "";
    crown = !!(top && top.coins > 0);
  } else if (curMode === "zombie") {
    const waves = Math.max(0, (r.wave || 1) - 1);
    title = `🧟 Night over: you survived ${waves} wave${waves === 1 ? "" : "s"}`;
    sub = top && top.kills > 0 ? `${top.id === myId ? "You" : top.name} got the most zombies (${top.kills}) · best night: wave ${r.best || waves}` : "";
    crown = !!(top && top.kills > 0);
  } else if (curMode === "police") {
    const me0 = r.players.find((p) => p.id === myId);
    title = r.winner === "k" ? "🦹 The thieves got away with it!" : "👮 The police win!";
    sub = `💰 ₹${r.score} of ₹${r.target} stolen${me0 && me0.role === r.winner ? " · +30 coins for your team" : ""} · teams swap next round`;
    crown = top && top.points > 0;
  } else if (curMode === "hide") {
    const me0 = r.players.find((p) => p.id === myId);
    title = r.winner === "hiders" ? "Hiders win! 🙈" : "Seekers win! 👀";
    sub = me0 ? (r.winner === "hiders" ? (me0.survived ? "You stayed hidden. +30 coins!" : "Some hiders stayed hidden all round.") : "Every hider was found.") : "";
    crown = top && top.points > 0;
  } else if (r.teams) {
    const t = r.teams;
    title = t.winner === "draw" ? "It's a draw! 🤝" : `${TEAM_NAME[t.winner]} wins! ${t.winner === myTeam ? "🎉" : ""}`;
    sub = `🥥 Thenga ${t.T} – ${t.M} Manga 🥭${t.winner === myTeam ? " · +30 coins for your team" : ""}`;
    crown = top && top.kills > 0;
  } else {
    title = top && top.kills > 0 ? (top.id === myId ? "You win! 👑" : `${top.name} wins! 👑`) : "Match over";
    sub = d0 && d0.kills > 0 ? `${d0.district} wins this round! 🏆` : "";
    crown = !!(top && top.kills > 0);
  }
  $("#resTitle").textContent = title;
  $("#resDistrict").textContent = sub;
  $("#podium").innerHTML = [1, 0, 2].map((i) => {
    const p = r.players[i];
    if (!p) return "";
    const stat = curMode === "adventure" ? `⭐ ${p.points} · 🪙 ${p.coins} · ✅ ${p.jobs || 0} jobs` : curMode === "race" ? (p.time ? fmtTime(p.time) : "DNF") : curMode === "hide" ? `${p.points} pts` : curMode === "police" ? (p.role === "p" ? `👮 ${p.kills} caught` : `🦹 ₹${p.stolen}${p.freed ? ` · 🔓${p.freed}` : ""}`) : `${p.kills} ${p.kills === 1 ? "kill" : "kills"}`;
    const icon = curMode === "race" ? (VEHICLES[p.vehicle] || {}).emoji || "" : i === 0 ? "👑" : "";
    return `<div class="pod p${i + 1}"><div class="avatar" style="background:${p.color}">${icon}</div>
      <div class="nm">${esc(p.name)}</div><div class="ds">${esc(p.district)}</div><div class="kk">${stat}</div>
      <div class="block">${i + 1}</div></div>`;
  }).join("");
  $("#resPlayers").innerHTML = playersTable(r.players, { crown });
  $("#resDistricts").innerHTML = districtsTable(r.districts);
  const mine = r.players.find((p) => p.id === myId);
  const key = roomCode + ":" + s.t;
  if (mine && matchKey !== key) {
    matchKey = key;
    const add = Math.max(0, mine.coins - banked);
    wallet = store.get("wallet", 0) + add; banked += add; store.set("wallet", wallet);
    $("#resEarned").textContent = `You finished ${ordinal(mine.place)}, earned ${mine.coins} coins. Wallet: ${wallet} coins`;
  }
  $("#results").classList.remove("hidden");
}

// minimap (desktop)
const mm = $("#minimap"), mmx = mm.getContext("2d");
const miniCv = document.createElement("canvas"); miniCv.width = 180; miniCv.height = 120;
let mmLast = 0;
function drawMinimap() {
  if (performance.now() - mmLast < (isTouch ? 250 : 100)) return;
  mmLast = performance.now();
  if (MAP.adventure) { drawLocalMinimap(); return; }
  mmx.drawImage(miniCv, 0, 0);
  const sx = 180 / WORLD.w, sy = 120 / WORLD.h;
  mmx.fillStyle = "#5b3420";
  for (const b of MAP.rects) mmx.fillRect(b.x * sx, b.y * sy, Math.max(1, b.w * sx), Math.max(1, b.h * sy));
  for (const [, x, y] of latest.pickups) { mmx.fillStyle = "#f2b632"; mmx.fillRect(x * sx - 1.5, y * sy - 1.5, 3, 3); }
  if (curMode === "zombie") { mmx.fillStyle = "#ff3b2f"; for (const z of latest.zs || []) mmx.fillRect(z[1] * sx - 1.5, z[2] * sy - 1.5, 3, 3); mmx.fillStyle = "#7ff3ff"; for (const p of latest.players) if (p.id !== myId && p.al) mmx.fillRect(p.x * sx - 2, p.y * sy - 2, 4, 4); }
  if (curMode === "police") policeMinimap(sx, sy);
  if (curMode === "race") for (const p of latest.players) if (p.id !== myId) { mmx.fillStyle = p.c; mmx.beginPath(); mmx.arc(p.x * sx, p.y * sy, 3.5, 0, Math.PI * 2); mmx.fill(); }
  const leader = latest.players.find((p) => p.id === latest.leaderId && p.al && p.id !== myId);
  if (leader) { mmx.font = "12px serif"; mmx.textAlign = "center"; mmx.fillText("👑", leader.x * sx, leader.y * sy + 4); }
  // me: arrow pointing where I look
  mmx.save(); mmx.translate(me.x * sx, me.y * sy); mmx.rotate(view.yaw);
  mmx.fillStyle = "#fff"; mmx.strokeStyle = "#b4472e"; mmx.lineWidth = 1.5;
  mmx.beginPath(); mmx.moveTo(7, 0); mmx.lineTo(-5, -5); mmx.lineTo(-2, 0); mmx.lineTo(-5, 5); mmx.closePath(); mmx.fill(); mmx.stroke();
  mmx.restore();
}

// adventure: the minimap shows the area around you
function drawLocalMinimap() {
  const span = 1500;
  const x0 = me.x - span / 2, y0 = me.y - span / 3;
  // the ground is drawn as sharp vectors (roads, buildings, trees), refreshed when you've moved a bit
  const mv = drawLocalMinimap.vec || (drawLocalMinimap.vec = Object.assign(document.createElement("canvas"), { width: 360, height: 240 }));
  if (drawLocalMinimap.map !== MAP.id || Math.hypot(me.x - (drawLocalMinimap.x || 0), me.y - (drawLocalMinimap.y || 0)) > 25) {
    drawLocalMinimap.map = MAP.id; drawLocalMinimap.x = me.x; drawLocalMinimap.y = me.y;
    MapDraw.drawView(MAP, mv, x0, y0, 360 / span);
  }
  const ox = (drawLocalMinimap.x - me.x) * (180 / span), oy = (drawLocalMinimap.y - me.y) * (180 / span);
  mmx.fillStyle = "#2f6f8f"; mmx.fillRect(0, 0, 180, 120);
  mmx.drawImage(mv, ox, oy, 180, 120);
  const k = 180 / span;
  for (const [, x, y, kind] of latest.pickups) { mmx.fillStyle = kind === "coin" ? "#ffd34a" : "#ff9a3a"; mmx.fillRect((x - x0) * k - 1, (y - y0) * k - 1, 2.5, 2.5); }
  const found = new Set(latest.found || []);
  mmx.font = "10px serif"; mmx.textAlign = "center";
  for (const l of MAP.landmarks || []) { const lx = (l.x - x0) * k, ly = (l.y - y0) * k; if (lx > -10 && lx < 190 && ly > -10 && ly < 130) mmx.fillText(found.has(l.id) ? "✅" : "📍", lx, ly + 4); }
  const icon = (x, y, t) => { const lx = (x - x0) * k, ly = (y - y0) * k; if (lx > -10 && lx < 190 && ly > -10 && ly < 130) mmx.fillText(t, lx, ly + 4); };
  for (const s of MAP.stores || []) icon(s.x, s.y, { kada: "🛒", station: "🚆", metro: "Ⓜ️", airport: "✈️", guns: "🔫" }[s.kind] || "☕");
  for (const j of MAP.jobs || []) icon(j.x, j.y, SK.JOBS[j.kind].emoji);
  if (latest.job || latest.story) {
    const j = latest.job || latest.story, lx = (j.x - x0) * k, ly = (j.y - y0) * k;
    if (lx > 0 && lx < 180 && ly > 0 && ly < 120) { mmx.font = "14px serif"; mmx.fillText("🎯", lx, ly + 5); mmx.font = "10px serif"; }
    else { // arrow on the edge pointing to the target
      const a = Math.atan2(ly - 40, lx - 90), ex = 90 + Math.cos(a) * 80, ey = 40 + Math.sin(a) * 50;
      mmx.save(); mmx.translate(Math.max(8, Math.min(172, ex)), Math.max(8, Math.min(112, ey))); mmx.rotate(a);
      mmx.fillStyle = "#ffd34a"; mmx.beginPath(); mmx.moveTo(8, 0); mmx.lineTo(-6, -6); mmx.lineTo(-6, 6); mmx.closePath(); mmx.fill(); mmx.restore();
    }
  }
  if (window.advWaypoint) {
    const wp = window.advWaypoint, lx = (wp.x - x0) * k, ly = (wp.y - y0) * k;
    if (lx > 0 && lx < 180 && ly > 0 && ly < 120) { mmx.font = "14px serif"; mmx.fillText("📍", lx, ly + 5); }
    else {
      const a = Math.atan2(ly - 60, lx - 90), ex = 90 + Math.cos(a) * 80, ey = 60 + Math.sin(a) * 50;
      mmx.save(); mmx.translate(Math.max(8, Math.min(172, ex)), Math.max(8, Math.min(112, ey))); mmx.rotate(a);
      mmx.fillStyle = "#00e5ff"; mmx.beginPath(); mmx.moveTo(8, 0); mmx.lineTo(-6, -6); mmx.lineTo(-6, 6); mmx.closePath(); mmx.fill(); mmx.restore();
    }
  }
  mmx.save(); mmx.translate((me.x - x0) * k, (me.y - y0) * k); mmx.rotate(view.yaw);
  mmx.fillStyle = "#fff"; mmx.strokeStyle = "#b4472e"; mmx.lineWidth = 1.5;
  mmx.beginPath(); mmx.moveTo(7, 0); mmx.lineTo(-5, -5); mmx.lineTo(-2, 0); mmx.lineTo(-5, 5); mmx.closePath(); mmx.fill(); mmx.stroke();
  mmx.restore();
}

// ---------------- boot ----------------
function boot() {
  lobbyBuild();
  buildWorld(homeMap(), gameMode === "hide");
  MapUI.renderCards();
  MapUI.onSelect(() => { if (gameMode === "shoot" || gameMode === "hide" || gameMode === "zombie") lobbyWorld(); });
  requestAnimationFrame(frame);
  // the download screen goes away once the courtyard has really been drawn
  let n = 0; const w = () => (++n < 5 ? requestAnimationFrame(w) : dispatchEvent(new Event("kali-ready"))); requestAnimationFrame(w);
}
let booted = false;
const bootOnce = () => { if (!booted) { booted = true; boot(); } };
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(bootOnce, bootOnce);
setTimeout(bootOnce, 2500);


// ---------------- Kallanum Policum ----------------
let polFx = null;
function textSprite(lines, w = 256, h = 96) {
  const cvs = makeTex(w, h, (g) => {
    g.textAlign = "center"; g.lineJoin = "round";
    lines.forEach(([t, size, col], i) => { g.font = `800 ${size}px 'Baloo Chettan 2', sans-serif`; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,0.7)"; const y = (h / (lines.length + 0.3)) * (i + 1); g.strokeText(t, w / 2, y); g.fillStyle = col; g.fillText(t, w / 2, y); });
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(cvs), depthWrite: false, transparent: true }));
  sp.renderOrder = 9;
  return sp;
}
function buildPoliceFx(map, add) {
  const fx = { loot: new Map(), alarms: new Map() };
  for (const l of map.loot) {
    const sp = add(textSprite([[`${l.em} ${l.name}`, 30, "#ffffff"], [`₹${l.value}${l.big ? " · 🚨" : ""}`, 28, "#ffe066"]]));
    sp.scale.set(150, 56, 1); sp.position.set(l.x, 150, l.y);
    const ring = add(new THREE.Mesh(new THREE.RingGeometry(34, 42, 32), new THREE.MeshBasicMaterial({ color: "#ffe066", transparent: true, opacity: 0.8, side: THREE.DoubleSide })));
    ring.rotation.x = -Math.PI / 2; ring.position.set(l.x, 1.5, l.y);
    fx.loot.set(l.id, { sp, ring, l });
    if (l.big) {
      const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 700, 12, 1, true), new THREE.MeshBasicMaterial({ color: "#ff2a2a", transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })));
      beam.position.set(l.x, 350, l.y); beam.visible = false;
      fx.alarms.set(l.id, beam);
    }
  }
  // the hideout: a soft green column you can see from across town
  const H = map.hideout;
  fx.hide = add(new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 600, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#4cff7a", transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })));
  fx.hide.position.set(H.x + H.w / 2, 300, H.y + H.h / 2);
  const hl = add(textSprite([["🏚️ Kalappura", 34, "#b9f58a"], ["thieves' hideout", 24, "#ffffff"]])); hl.scale.set(180, 68, 1); hl.position.set(H.x + H.w / 2, 230, H.y + H.h / 2);
  fx.hideLabel = hl; fx.hc = [H.x + H.w / 2, H.y + H.h / 2];
  // jail: iron bars on the walls and a gate frame
  const J = map.jail, bars = [];
  const bar = new THREE.CylinderGeometry(2, 2, 70, 6);
  const runs = [[J.x - 20, J.y - 20, J.x + J.w + 20, J.y - 20], [J.x - 20, J.y - 20, J.x - 20, J.y + J.h + 20], [J.x + J.w + 20, J.y - 20, J.x + J.w + 20, J.y + J.h + 20]];
  for (const [x0, y0, x1, y1] of runs) { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 18); for (let i = 0; i <= n; i++) bars.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]); }
  const im = new THREE.InstancedMesh(bar, lambert("#2b2b2b"), bars.length), m4 = new THREE.Matrix4();
  bars.forEach(([x, y], i) => { m4.makeTranslation(x, 62 + 35, y); im.setMatrixAt(i, m4); });
  add(im);
  const [dx, dy] = J.door;
  for (const sx of [-42, 42]) { const post = add(new THREE.Mesh(new THREE.BoxGeometry(8, 140, 8), lambert("#2b2b2b"))); post.position.set(dx + sx, 70, dy - 30); }
  const top = add(new THREE.Mesh(new THREE.BoxGeometry(92, 8, 8), lambert("#2b2b2b"))); top.position.set(dx, 140, dy - 30);
  const jl = add(textSprite([["🔒 Jail", 36, "#ffffff"], ["free thief? touch the gate", 22, "#ffe066"]])); jl.scale.set(170, 64, 1); jl.position.set(dx, 190, dy - 30);
  fx.gateRing = add(new THREE.Mesh(new THREE.RingGeometry(46, 56, 32), new THREE.MeshBasicMaterial({ color: "#7ff3ff", transparent: true, opacity: 0.6, side: THREE.DoubleSide })));
  fx.gateRing.rotation.x = -Math.PI / 2; fx.gateRing.position.set(dx, 1.5, dy);
  return fx;
}
function updatePoliceFx(nowP) {
  if (!latest || !latest.loot) return;
  const ready = new Map(latest.loot.map((l) => [l[0], l[1]]));
  const ring = new Set((latest.alarms || []).map((a) => a[0]));
  for (const [id, o] of polFx.loot) {
    const ok = ready.get(id) === 1;
    o.sp.material.opacity = ok ? 1 : 0.3; o.ring.visible = ok;
    o.ring.material.opacity = 0.5 + Math.sin(nowP / 300 + id) * 0.3;
  }
  for (const [id, beam] of polFx.alarms) { beam.visible = ring.has(id); if (beam.visible) beam.material.opacity = 0.25 + (Math.floor(nowP / 250) % 2) * 0.25; }
  const mine = latest.players.find((p) => p.id === myId);
  const inside = Math.hypot(me.x - polFx.hc[0], me.y - polFx.hc[1]) < 330;
  polFx.hide.visible = polFx.hideLabel.visible = !inside;
  polFx.hide.material.opacity = mine && mine.r === "k" && mine.bg ? 0.3 + Math.sin(nowP / 200) * 0.12 : 0.14;
  const jailed = latest.players.some((p) => p.jl);
  polFx.gateRing.visible = jailed;
}
function policeSpeed(mine) {
  if (mine.jl) return 0.6;
  if (mine.r === "p") return 1.06 * (mine.sp ? 1.2 : 1);
  return (mine.bg ? 0.88 : 1) * (mine.sp ? 1.45 : 1) * (mine.sl ? 0.7 : 1);
}
function policePrompt() {
  const mine = latest.players.find((p) => p.id === myId);
  const show = (tip, btn) => {
    $("#carTip").classList.toggle("hidden", !tip); if (tip) $("#carTip").innerHTML = tip;
    $("#carBtn").classList.toggle("hidden", !btn); if (btn) $("#carBtn").textContent = btn;
  };
  if (!mine || latest.phase !== "playing") return show(null, null);
  if (mine.jl) return show("🔒 You're in jail! A friend can free you at the gate", null);
  if (mine.st != null) return show(`Stealing… ${Math.round(mine.st * 100)}% · stay here!`, null);
  if (mine.r === "k" && !mine.bg) {
    const ready = new Set((latest.loot || []).filter((l) => l[1]).map((l) => l[0]));
    let best = null, bd = 80;
    for (const l of MAP.loot) { if (!ready.has(l.id)) continue; const d = Math.hypot(l.x - me.x, l.y - me.y); if (d < bd) { bd = d; best = l; } }
    if (best) return show(`Press ${k("E")} to steal ${best.em} ${best.name} · ₹${best.value}${best.big ? " · 🚨 sets off the alarm!" : ""}`, `${best.em} Steal`);
  }
  let near = null, nd = 95;
  for (const c of latest.cars) { if (c[9] !== mine.r || (c[6] ? 1 : 0) + c[8] >= 4) continue; const d = Math.hypot(c[2] - me.x, c[3] - me.y); if (d < nd) { nd = d; near = c; } }
  if (near) { const V = VEHICLES[near[1]]; return show(`Press ${k("E")} to ${near[6] ? "ride in" : "drive"} the ${V.emoji} ${V.name}${near[6] ? ` (${1 + near[8]}/4)` : ""}`, near[6] ? `${V.emoji} Ride` : `${V.emoji} Drive`); }
  show(null, null);
}
let polHudKey = "";
function updatePoliceHud(mine) {
  const s = latest;
  myRole = mine.r;
  document.body.classList.toggle("cop", mine.r === "p");
  document.body.classList.toggle("thief", mine.r === "k");
  const thieves = s.players.filter((p) => p.r === "k");
  const inJail = thieves.filter((p) => p.jl).length;
  const free = (s.players.length === thieves.length + s.players.filter((p) => p.r === "p").length) ? thieves.length - inJail : null;
  const role = mine.r === "p" ? "👮 POLICE" : "🦹 KALLAN";
  let state;
  if (mine.jl) state = "🔒 In jail: wait for a friend to open the gate";
  else if (mine.st != null) state = `Stealing… ${Math.round(mine.st * 100)}%`;
  else if (mine.bg) state = `Carrying ${mine.bg} ₹${mine.bv} → take it to the 🏚️ Kalappura`;
  else if (mine.r === "p") state = (s.alarms || []).length ? "🚨 Alarm! Go to the red light" : "Find the thieves and touch them to catch them";
  else state = "Steal from a shop (E), then run to the Kalappura";
  const ab = mine.ab > 0 ? ` ${Math.ceil(mine.ab / 1000)}s` : "";
  const abTxt = mine.r === "p" ? `🔔 Whistle${ab}` : `💨 Sprint${ab}`;
  const key = [role, state, s.score, s.target, inJail, free, abTxt].join("|");
  if (key !== polHudKey) {
    polHudKey = key;
    $("#plRole").textContent = role;
    $("#plRole").className = "pl-role " + (mine.r === "p" ? "cop" : "thief");
    $("#plLootTxt").textContent = `💰 ₹${s.score} / ₹${s.target}`;
    $("#plLootBar").style.width = `${Math.min(100, (s.score / Math.max(1, s.target)) * 100)}%`;
    $("#plCount").textContent = `🦹 ${free != null ? free : "?"} free · 🔒 ${inJail} in jail`;
    $("#plState").textContent = state;
    $("#fireBtn").textContent = abTxt;
    $("#plAbility").innerHTML = `${k("Q")} ${abTxt}`;
  }
  $("#fireBtn").classList.toggle("cool", mine.ab > 0);
}
function policeEvent(e, s) {
  const nm = (id) => { const p = s.players.find((q) => q.id === id); return p ? p.n : "?"; };
  const L = (id) => MAP.loot.find((l) => l.id === id) || { em: "", name: "" };
  switch (e.type) {
    case "round_start": {
      banked = 0;
      const mine = s.players.find((p) => p.id === myId);
      if (mine && mine.r === "p") queueAnnounce("👮 You are POLICE", "Catch every thief before they steal ₹" + e.target);
      else queueAnnounce("🦹 You are a KALLAN", `Steal ₹${e.target} and bring it to the Kalappura`);
      sfx("whistle");
      return true;
    }
    case "new_police": if (e.id === myId) queueAnnounce("👮 You are POLICE now", "Catch the thieves!"); return true;
    case "alarm": {
      const l = L(e.loot);
      pushFeed(`🚨 Alarm at the <b>${l.name}</b>!`, "");
      if (myRole === "p") queueAnnounce(`🚨 ${l.em} ${l.name} alarm!`, "Follow the red light");
      sfx("whistle", l.x, l.y);
      return true;
    }
    case "steal_start": if (e.id === myId) sfx("coin"); return true;
    case "stole": { const l = L(e.loot); if (e.id === myId) { queueAnnounce(`${l.em} Got it! ₹${e.value}`, "Now run to the Kalappura 🏚️"); sfx("kill"); } return true; }
    case "delivered":
      pushFeed(`💰 <b>${esc(e.name)}</b> brought ${e.em} ₹${e.value} to the hideout <span class="dist">₹${e.total}/${e.target}</span>`, e.id === myId ? "me" : "");
      if (e.id === myId) { queueAnnounce(`💰 +₹${e.value}`, `₹${e.total} of ₹${e.target}`); sfx("coin"); }
      return true;
    case "arrested":
      pushFeed(`👮 <b>${esc(e.byName)}</b> caught 🦹 <b>${esc(e.name)}</b>${e.bag ? " " + e.bag : ""}`, e.id === myId || e.by === myId ? "me" : "");
      if (e.by === myId) { queueAnnounce("👮 Caught!", `${e.name} is going to jail · +8 coins`); sfx("kill"); }
      if (e.id === myId) { queueAnnounce("🔒 Caught!", "A free friend can open the jail gate"); sfx("die"); hurtFlash(); }
      return true;
    case "jailbreak":
      pushFeed(`🔓 <b>${esc(e.name)}</b> opened the jail: ${e.n} thie${e.n === 1 ? "f" : "ves"} free!`, e.id === myId ? "me" : "");
      if (myRole === "k") queueAnnounce("🔓 Jailbreak!", `${e.name} freed ${e.n}`); else queueAnnounce("🔓 Jailbreak!", "Catch them again!");
      sfx("ladder");
      return true;
    case "whistle": fxRing(e.x, e.y); sfx("whistle", e.x, e.y); if (e.id !== myId && myRole === "k" && e.n && Math.hypot(e.x - me.x, e.y - me.y) < 380) dmgText(me.x, me.y, "🔔 Slowed!", ""); return true;
    case "sprint": if (e.id === myId) sfx("hop"); return true;
    case "car_in": if (e.id === myId) { sfx("coin"); if (!e.driver) queueAnnounce("🚙 Riding along", "Your driver is in control · E to get out"); } return true;
    case "car_out": return true;
    case "restock": return true;
  }
  return false;
}
function policeMinimap(sx, sy) {
  const ready = new Set((latest.loot || []).filter((l) => l[1]).map((l) => l[0]));
  const ring = new Set((latest.alarms || []).map((a) => a[0]));
  mmx.font = "10px serif"; mmx.textAlign = "center";
  for (const l of MAP.loot) { mmx.globalAlpha = ready.has(l.id) ? 1 : 0.35; mmx.fillText(ring.has(l.id) && Math.floor(performance.now() / 300) % 2 ? "🚨" : l.em, l.x * sx, l.y * sy + 4); }
  mmx.globalAlpha = 1;
  const H = MAP.hideout, J = MAP.jail;
  mmx.fillText("🏚️", (H.x + H.w / 2) * sx, (H.y + H.h / 2) * sy + 4);
  mmx.fillText("🔒", (J.x + J.w / 2) * sx, (J.y + J.h / 2) * sy + 4);
  for (const p of latest.players) {
    if (p.id === myId || (p.r !== myRole && !p.jl)) continue;
    mmx.fillStyle = p.r === "p" ? "#7fb0ff" : "#ff8a7a";
    mmx.beginPath(); mmx.arc(p.x * sx, p.y * sy, 3, 0, Math.PI * 2); mmx.fill();
  }
}

// ---------------- Team Missions (Quick Play) ----------------
// The mission room plays on the Adventure map; this draws the mission's objects, the mission
// card, the pointer to the objective, the code keypad and the drum button.
let msFx = null;
const MS_KIND = { gather: "🤝", collect: "🥥", plates: "🪨", code: "🔢", carry: "🏺", lamps: "🪔", herd: "🐄", sync: "🥁", relay: "🔥", convoy: "🚌" };
const gh = (x, y) => SK.heightAt(MAP, x, y);
function msClear() {
  if (msFx) { scene.remove(msFx.g); disposeTree(msFx.g); msFx = null; }
  document.body.classList.remove("has-mission");
  ["#msUi", "#msPad", "#msTap", "#msArrow"].forEach((x) => $(x).classList.add("hidden"));
}
function msBuild(M) {
  msClear();
  const g = new THREE.Group(); scene.add(g);
  const fx = { g, key: `${M.i}:${M.k}`, list: new Map() };
  const at = (o, x, y, lift = 0) => { o.position.set(x, gh(x, y) + lift, y); g.add(o); return o; };
  // the beacon: a tall gold column you can see from far away
  const beamMat = new THREE.MeshBasicMaterial({ color: "#ffd84a", transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  fx.beam = at(new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 900, 16, 1, true), beamMat), M.P[0], M.P[1], 450);
  fx.beamLabel = at(textSprite([[`${MS_KIND[M.k]} ${M.t}`, 30, "#ffe7a0"], [M.ml, 26, "#ffffff"]]), M.P[0], M.P[1], 230);
  fx.beamLabel.scale.set(200, 75, 1);
  const child = (parent, o, x, y, z) => { o.position.set(x, y, z); parent.add(o); return o; };
  const ring = (r, col) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - 7, r, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
  if (M.dest) { fx.dest = at(new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 900, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#7ff3ff", transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })), M.dest[0], M.dest[1], 450); fx.destRing = at(ring(M.k === "convoy" ? 300 : 80, "#7ff3ff"), M.dest[0], M.dest[1], 3); }
  if (M.k === "gather") fx.gRing = at(ring(170, "#ffd84a"), M.P[0], M.P[1], 3);
  if (M.k === "plates") fx.plates = M.plates.map(([x, y]) => { const s = at(new THREE.Mesh(new THREE.CylinderGeometry(48, 52, 8, 20), lambert("#8d8a82")), x, y, 4); child(s, ring(56, "#ffd84a"), 0, 5, 0); return s; });
  if (M.k === "code") {
    fx.tabs = M.tabs.map(([x, y], k) => { const t = at(new THREE.Mesh(new THREE.BoxGeometry(14, 60, 46), lambert("#7b746b")), x, y, 30); const l = textSprite([[`#${k + 1}`, 44, "#ffffff"]], 128, 72); l.scale.set(70, 40, 1); l.position.y = 60; t.add(l); return t; });
    fx.term = at(new THREE.Mesh(new THREE.CylinderGeometry(16, 20, 90, 10), lambert("#b4472e")), M.P[0], M.P[1], 45);
  }
  if (M.k === "carry") fx.obj = at(new THREE.Mesh(new THREE.SphereGeometry(46, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshPhongMaterial({ color: "#c98a2b", shininess: 90, side: THREE.DoubleSide })), M.obj[0], M.obj[1], 46);
  if (M.k === "lamps") fx.lamps = M.lamps.map(([x, y]) => {
    const L = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(4, 16, 70, 10), new THREE.MeshPhongMaterial({ color: "#d8a83a", shininess: 90 })); stand.position.y = 35; L.add(stand);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(18, 10, 6, 14), new THREE.MeshPhongMaterial({ color: "#d8a83a", shininess: 90 })); plate.position.y = 72; L.add(plate);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(7, 22, 10), new THREE.MeshBasicMaterial({ color: "#ffb02e" })); flame.position.y = 88; L.add(flame); L.userData.flame = flame;
    child(L, ring(60, "#ffd84a"), 0, 2, 0);
    return at(L, x, y);
  });
  if (M.k === "herd") {
    const P = M.pen, wood = lambert("#8a6a44");
    for (const [x, y, w, h] of [[P.x, P.y, P.w, 8], [P.x, P.y + P.h, P.w, 8], [P.x, P.y, 8, P.h]]) at(new THREE.Mesh(new THREE.BoxGeometry(w, 30, h), wood), x + w / 2, y + h / 2, 15);
    fx.cows = new Map();
  }
  if (M.k === "sync") fx.drums = M.drums.map(([x, y]) => {
    const grp = at(new THREE.Group(), x, y);
    const d = child(grp, new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 50, 16), lambert("#b4472e")), 0, 40, 0); d.rotation.z = Math.PI / 2;
    child(grp, ring(55, "#ffd84a"), 0, 2, 0);
    return d;
  });
  if (M.k === "relay") { const t = new THREE.Group(); const st = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 40, 8), lambert("#6b4426")); st.position.y = 20; t.add(st); const fl = new THREE.Mesh(new THREE.ConeGeometry(9, 26, 10), new THREE.MeshBasicMaterial({ color: "#ff7a1a" })); fl.position.y = 50; t.add(fl); t.userData.flame = fl; fx.torch = at(t, M.torch[0], M.torch[1]); }
  fx.items = new Map();
  msFx = fx;
}
// where the arrow should point right now
function msTarget(M, mine) {
  const d = (x, y) => Math.hypot(x - me.x, y - me.y);
  const nearest = (arr) => arr.reduce((b, a) => (!b || d(a[0], a[1]) < d(b[0], b[1]) ? a : b), null);
  switch (M.k) {
    case "collect": { const it = nearest((M.items || []).map((i) => [i[1], i[2]])); return it || M.P; }
    case "plates": { const free = M.plates.filter((_, j) => !(M.on || [])[j]); return nearest(free.length ? free : M.plates); }
    case "code": { const seen = new Set((M.seen || []).map((s) => s[0])); const un = M.tabs.filter((_, j) => !seen.has(j)); return un.length ? nearest(un) : M.P; }
    case "carry": return d(M.obj[0], M.obj[1]) < 140 ? M.dest : M.obj;
    case "lamps": return [...M.lamps].sort((a, b) => a[2] - b[2])[0];
    case "herd": { const c = nearest(M.cows.filter((c) => !c[4]).map((c) => [c[1], c[2]])); return c || M.P; }
    case "sync": return nearest(M.drums);
    case "relay": return M.torch[2] === myId ? M.dest : [M.torch[0], M.torch[1]];
    case "convoy": return M.dest;
  }
  return M.P;
}
function msObjective(M) {
  const pct = Math.round((M.pr || 0) * 100);
  switch (M.k) {
    case "gather": return `Everyone to the beacon · ${pct}% here`;
    case "collect": return `Coconuts left: ${(M.items || []).length}`;
    case "plates": return `Stones held: ${(M.on || []).filter(Boolean).length}/${M.plates.length}` + (M.hold > 0 ? ` · ${M.hold.toFixed(1)}/${M.need}s` : "");
    case "code": { const s = (M.seen || []).map(([k, v]) => `#${k + 1}=${v}`).join(" "); return `Find ${M.len} stones · enter the code at the beacon${s ? ` · you saw ${s}` : ""}`; }
    case "carry": return `Hands on it: ${M.cr}/${M.need} · ${pct}% of the way`;
    case "lamps": return `Lamps lit: ${M.lamps.filter((L) => L[2] > 0).length}/${M.lamps.length} (all at once!)`;
    case "herd": return `Cows in the pen: ${M.cows.filter((c) => c[4]).length}/${M.cows.length}`;
    case "sync": return `Drums manned: ${(M.at || []).filter(Boolean).length}/${M.drums.length} · beats ${M.done}/${M.times}`;
    case "relay": return M.torch[2] === myId ? `You have the torch! ${(M.torch[4] - M.torch[3]).toFixed(0)}s before it burns · pass it on` : M.torch[5] ? "The torch went out… relight it in 3s" : `Get the torch to the blue beacon · ${pct}%`;
    case "convoy": return `Whole team to the blue beacon · ${pct}% there`;
  }
  return "";
}
let msHudKey = "", msPadOpen = false;
function updateMission(nowP) {
  const M = latest && latest.mission;
  if (!M) { if (msFx) msClear(); return; }
  if (!msFx || msFx.key !== `${M.i}:${M.k}`) msBuild(M);
  document.body.classList.add("has-mission");
  const fx = msFx, mine = latest.players.find((p) => p.id === myId);
  // move and colour the mission objects
  fx.beam.material.opacity = 0.16 + Math.sin(nowP / 300) * 0.06;
  if (fx.plates) fx.plates.forEach((s, j) => s.material.color.set((M.on || [])[j] ? "#5fbf62" : "#8d8a82"));
  if (fx.tabs) { const seen = new Map(M.seen || []); fx.tabs.forEach((t, k) => { if (seen.has(k) && !t.userData.d) { t.userData.d = 1; const l = textSprite([[`#${k + 1} = ${seen.get(k)}`, 40, "#ffe066"]], 192, 72); l.scale.set(110, 42, 1); l.position.y = 100; t.add(l); } }); }
  if (fx.obj) { fx.obj.position.set(M.obj[0], gh(M.obj[0], M.obj[1]) + 46 + Math.sin(nowP / 160) * (M.cr >= M.need ? 4 : 0), M.obj[1]); }
  if (fx.lamps) fx.lamps.forEach((L, j) => { const left = M.lamps[j][2], f = L.userData.flame; f.visible = left > 0; const s = 0.5 + Math.min(1, left / 15000) * 0.7 + Math.sin(nowP / 90 + j) * 0.08; f.scale.set(s, s, s); });
  if (fx.cows) {
    const seen = new Set();
    for (const [id, x, y, a, penned] of M.cows) {
      seen.add(id);
      let c = fx.cows.get(id);
      if (!c) { c = compactModel(buildAnimal("cow", id % 3 === 0 ? 0 : id % 3 === 1 ? 1 : 4)); c.traverse((o) => { o.userData.keep = true; }); fx.g.add(c); fx.cows.set(id, c); c.position.set(x, gh(x, y), y); }
      c.position.x += (x - c.position.x) * 0.3; c.position.z += (y - c.position.z) * 0.3; c.position.y = gh(c.position.x, c.position.z);
      c.rotation.y = -a;
      { const mv = Math.hypot(x - (c.userData.lx ?? x), y - (c.userData.ly ?? y)); c.userData.lx = x; c.userData.ly = y; c.userData.ph = (c.userData.ph || 0) + mv / PS() * (c.userData.beast ? c.userData.beast.rate : 0.09); animateAnimal(c, c.userData.ph, mv > 0.15); }
      c.scale.setScalar(PS());
    }
  }
  if (fx.drums) fx.drums.forEach((d, j) => d.material.color.set((M.at || [])[j] ? "#e0683f" : "#8a3a24"));
  if (fx.torch) { const [x, y, h, heat, max, cold] = M.torch; const tx = fx.torch; tx.position.x += (x - tx.position.x) * 0.4; tx.position.z += (y - tx.position.z) * 0.4; tx.position.y = gh(tx.position.x, tx.position.z) + (h ? 70 : 0); const f = tx.userData.flame; f.visible = !cold; f.material.color.set(heat > max * 0.7 ? "#ff3a1a" : "#ff9a1a"); f.scale.setScalar(1 + Math.sin(nowP / 70) * 0.12); }
  if (M.items) {
    const live = new Set();
    for (const [id, x, y] of M.items) { live.add(id); let o = fx.items.get(id); if (!o) { o = new THREE.Mesh(new THREE.SphereGeometry(13, 10, 8), lambert(M.i >= 11 ? "#8fae3a" : "#6b4a1f")); fx.g.add(o); fx.items.set(id, o); } o.position.set(x, gh(x, y) + 22 + Math.sin(nowP / 250 + id) * 6, y); o.rotation.y = nowP / 600 + id; }
    for (const [id, o] of fx.items) if (!live.has(id)) { fx.g.remove(o); fx.items.delete(id); }
  }
  // the mission card
  const secs = Math.ceil(M.left / 1000), starTxt = (n) => "★".repeat(n) + "☆".repeat(3 - n);
  const head = M.st === "brief" ? `Starts in ${secs}s` : M.st === "done" ? "✅ Done!" : M.st === "fail" ? "⏰ Time up · trying again" : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const key = [M.i, M.st, head, msObjective(M), (M.stars || []).join("")].join("|");
  if (key !== msHudKey) {
    msHudKey = key;
    $("#msUi").classList.remove("hidden");
    $("#msCh").textContent = `Ch ${M.ch} · ${M.chn} · ${M.i + 1}/${M.n}`;
    $("#msTitle").innerHTML = `${MS_KIND[M.k]} ${esc(M.t)} <span lang="ml">${esc(M.ml)}</span>`;
    $("#msObj").textContent = M.st === "brief" ? M.story : msObjective(M);
    $("#msTime").textContent = head;
    $("#msTime").className = "ms-time" + (M.st === "active" && secs <= 20 ? " hurry" : "");
    const earned = (M.stars || []).reduce((a, s) => a + (s || 0), 0);
    $("#msStars").textContent = `⭐ ${earned}`;
  }
  $("#msBar").style.width = `${Math.round(Math.min(1, M.pr || 0) * 100)}%`;
  // pointer to the objective
  const tgt = M.st === "active" ? msTarget(M, mine) : M.P;
  const dist = tgt ? Math.hypot(tgt[0] - me.x, tgt[1] - me.y) : 0;
  const arrow = $("#msArrow");
  arrow.classList.toggle("hidden", !tgt || dist < 90);
  if (tgt && dist >= 90) { const rel = Math.atan2(tgt[1] - me.y, tgt[0] - me.x) - view.yaw; arrow.querySelector("i").style.transform = `rotate(${rel - Math.PI / 2}rad)`; arrow.querySelector("b").textContent = dist > 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist / 10) * 10} m`; }
  // the drum button and the keypad
  const atDrum = M.st === "active" && M.k === "sync" && M.drums.some(([x, y]) => Math.hypot(x - me.x, y - me.y) < 60);
  $("#msTap").classList.toggle("hidden", !atDrum);
  const atPad = M.st === "active" && M.k === "code" && Math.hypot(M.P[0] - me.x, M.P[1] - me.y) < 130;
  if (atPad !== msPadOpen) {
    msPadOpen = atPad;
    $("#msPad").classList.toggle("hidden", !atPad);
    if (atPad) { $("#msCode").value = ""; $("#msCode").maxLength = M.len; if (!isTouch && document.pointerLockElement) document.exitPointerLock(); }
  }
  if (atPad) $("#msPadSeen").textContent = (M.seen || []).length ? `Your stones: ${(M.seen || []).map(([k, v]) => `#${k + 1} = ${v}`).join(" · ")}` : "You haven't stood on a stone yet. Ask your team in chat!";
}
function msTap() { socket.emit("mission", { tap: 1 }); sfx("drum"); const b = $("#msTap"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
$("#msTap").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); msTap(); });
$("#msPadForm").addEventListener("submit", (e) => { e.preventDefault(); const v = $("#msCode").value.replace(/\D/g, ""); if (v) socket.emit("mission", { code: v }); $("#msCode").value = ""; });
$("#msCode").addEventListener("keydown", (e) => e.stopPropagation());
addEventListener("keydown", (e) => { if (inGame && latest && latest.mission && e.code === "KeyG" && !e.repeat && !chatOpen) msTap(); });
function missionEvent(e) {
  switch (e.type) {
    case "m_brief": queueAnnounce(`🎯 ${e.title}`, e.story); sfx("whistle"); return true;
    case "m_go": queueAnnounce("GO! 🚀", "Work together!"); sfx("kill"); return true;
    case "m_done": {
      queueAnnounce(`✅ ${e.title}! ${"★".repeat(e.stars)}`, `+${e.coins} 🪙 for everyone${e.chapter ? ` · Chapter ${e.chapter} complete!` : ""}`);
      if (e.chapter) store.set("mchap", Math.max(store.get("mchap", 1), Math.min(5, e.chapter + 1)));
      sfx("ladder"); return true;
    }
    case "m_fail": queueAnnounce("⏰ Time up!", "Same mission again. Talk to your team!"); sfx("die"); return true;
    case "m_pick": dmgText(e.x, e.y, "+1", "heal"); sfx("coin", e.x, e.y); return true;
    case "m_lamp": sfx("bell", e.x, e.y); return true;
    case "m_cow": dmgText(e.x, e.y, "🐄 in!", "heal"); sfx("coin", e.x, e.y); return true;
    case "m_sync": queueAnnounce(`🥁 ${e.n}/${e.of}`, "Perfect beat together!"); sfx("drum"); return true;
    case "m_pass": if (e.to === myId) queueAnnounce("🔥 You have the torch!", "Run to the blue beacon, pass it before it burns"); sfx("hop"); return true;
    case "m_burn": pushFeed("🔥 The torch burned out! Pick it up again", ""); return true;
    case "m_wrong": queueAnnounce("❌ Wrong code", `${e.name} tried it · -15 seconds`); sfx("die"); return true;
    case "m_final": queueAnnounce("🏆 Kerala Yatra complete!", `${e.stars}/${e.of} stars · +150 🪙`); store.set("mchap", 5); sfx("ladder"); return true;
  }
  return false;
}
