// main.js — UI controller + bootstrap
import { Game } from "./game.js";
import { Meta } from "./meta.js";
import { Audio } from "./audio.js";
import { CFG, UPGRADE_MAP, META_UPGRADES, UPGRADES, COMBOS } from "./config.js";
import { fmt, timeFmt } from "./util.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $("#game");
const COMBO_REF = Object.fromEntries(COMBOS.map(c => [c.id, c]));

const meta = new Meta();
const game = new Game(canvas);
game.setMeta(meta);

const ui = {
  lastOver: null,
  shopReturn: "menu",
  toastTimer: null,
  lastHud: {},

  hud(game) {
    const b = game.build, p = game.player;
    if (!b || !p) return;
    $("#time").textContent = timeFmt(game.time);
    $("#level-num").textContent = game.level;
    $("#score").textContent = fmt(game.score);
    const hpk = Math.max(0, p.hp / b.s.maxHp);
    $("#hp-bar-fill").style.width = (hpk * 100).toFixed(1) + "%";
    $("#hp-text").textContent = `${Math.ceil(Math.max(0, p.hp))} / ${Math.round(b.s.maxHp)}`;
    $("#xp-bar-fill").style.width = (Math.max(0, Math.min(1, game.xp / game.xpNext)) * 100).toFixed(1) + "%";
    $("#xp-text").textContent = `${fmt(game.xp)} / ${fmt(game.xpNext)}`;
    const dk = 1 - Math.min(1, p.dashCd / b.s.dashCooldown);
    $("#dash-bar-fill").style.width = (dk * 100).toFixed(1) + "%";
    $("#dash-text").textContent = dk >= 1 ? "DASH READY — SHIFT" : "DASH CHARGING…";

    // combo chip pulses when the chain is alive
    const chip = $("#combo-chip");
    if (game.combo >= 2 && game.comboTimer > 0) {
      chip.classList.remove("hidden");
      $("#combo-num").textContent = `${game.combo}×`;
    } else chip.classList.add("hidden");

    // surge charge pips rebuild only when the charge changes
    if (this.lastHud.surge !== game.surgeCharge || this.lastHud.surgeMax !== b.s.surgeMax) {
      this.lastHud.surge = game.surgeCharge; this.lastHud.surgeMax = b.s.surgeMax;
      const pips = $("#surge-pips"); pips.innerHTML = "";
      for (let i = 0; i < b.s.surgeMax; i++) { const pip = document.createElement("i"); if (i < game.surgeCharge) pip.className = "on"; pips.appendChild(pip); }
      $("#surge-count").textContent = `${game.surgeCharge}/${b.s.surgeMax}`;
    }

    const bt = $("#boss-timer"), btxt = $("#boss-text");
    if (game.bossActive()) { bt.classList.remove("hidden"); btxt.textContent = "DREADFORGE RAGES"; }
    else if (game.bossTimer < 18) { bt.classList.remove("hidden"); btxt.textContent = `DREADFORGE IN ${timeFmt(game.bossTimer)}`; }
    else bt.classList.add("hidden");

    const ev = game.eventActive, ec = $("#event-chip");
    if (ev) {
      ec.classList.remove("hidden"); ec.style.color = ev.color;
      $("#event-icon").textContent = ev.icon; $("#event-name").textContent = ev.name;
      $("#event-left").textContent = `${Math.ceil(ev.left)}s`;
    } else ec.classList.add("hidden");
  },

  updateAbilities(game) {
    const el = $("#abilities"); el.innerHTML = "";
    for (const u of UPGRADES) {
      if (u.ability && game.build.level(u.id) > 0) {
        const d = document.createElement("div"); d.className = "abil"; d.title = `${u.name} (Lv ${game.build.level(u.id)})`;
        d.innerHTML = `${u.icon}<span class="lv">${game.build.level(u.id)}</span>`; el.appendChild(d);
      }
    }
    for (const c of Object.values(COMBO_REF)) {
      if (game.build.combosForged.has(c.id)) {
        const d = document.createElement("div"); d.className = "abil combo"; d.title = c.name;
        d.innerHTML = c.icon; el.appendChild(d);
      }
    }
  },

  levelup(choices, game) {
    const box = $("#levelup-cards"); box.innerHTML = "";
    choices.forEach((c, idx) => {
      const combo = !!c.requires;
      const upg = UPGRADE_MAP[c.id];
      const owned = game.build.level(c.id);
      const max = upg ? upg.maxStacks : 1;
      const badge = combo ? "EVOLUTION" : (owned > 0 ? `${owned}/${max}` : "NEW");
      const ability = !!(upg && upg.ability);
      const tag = combo ? "FORGED EVOLUTION" : (ability ? (owned ? "ABILITY UPGRADE" : "NEW ABILITY") : "FORGE UPGRADE");
      const card = document.createElement("div");
      card.className = "card" + (combo ? " combo" : ((upg && upg.tier === 2) ? " rare" : "") + (ability ? " ability" : ""));
      card.dataset.key = idx + 1;
      card.innerHTML =
        `<div class="icon">${c.icon}</div>` +
        `<div class="name">${c.name}</div>` +
        `<div class="desc">${c.desc}</div>` +
        `<div class="stack">${badge}</div>` +
        `<div class="tag">${tag} · ${idx + 1}</div>`;
      card.addEventListener("click", () => game.choose(c));
      box.appendChild(card);
    });
    $("#lu-sub").textContent = `Choose a forge · Level ${game.level}${game.pendingLevelUps > 1 ? ` · ${game.pendingLevelUps} awaiting` : ""}`;
    $("#lu-kicker").textContent = choices.some(c => c.requires) ? "EVOLUTION READY" : "POWER AWAITS";
    const reroll = $("#btn-reroll"), left = game.build.rerolls;
    $("#reroll-count").textContent = left; reroll.disabled = left <= 0;
    $("#levelup").classList.remove("hidden");
  },
  hideLevelup() { $("#levelup").classList.add("hidden"); },
  showPause() {
    $("#pause-summary").textContent = `Level ${game.level} · ${timeFmt(game.time)} · ${fmt(game.score)} score`;
    $("#pause").classList.remove("hidden");
  },
  hidePause() { $("#pause").classList.add("hidden"); },

  showGameOver(data) {
    ui.lastOver = data;
    const ov = $("#gameover");
    $("#over-reason").textContent = data.reason;
    $("#over-time").textContent = timeFmt(data.time);
    $("#over-level").textContent = data.level;
    $("#over-kills").textContent = fmt(data.kills);
    $("#over-score").textContent = fmt(data.score);
    $("#over-combo").textContent = `${data.combo || 0}×`;
    $("#over-surges").textContent = data.surges || 0;
    $("#over-dust").textContent = "+✧ " + fmt(data.dust);
    $("#new-best").classList.toggle("hidden", !data.isBest);
    $("#hud").classList.add("hidden"); $("#levelup").classList.add("hidden");
    ov.classList.remove("hidden");
  },

  showMenu() {
    $("#menu-best").textContent = fmt(meta.best.score);
    $("#menu-best-time").textContent = timeFmt(meta.best.time);
    $("#menu-stardust").textContent = "✧ " + fmt(meta.stardust);
    const cheapest = META_UPGRADES.some(m => !meta.maxed(m.id) && meta.stardust >= meta.cost(m.id));
    $("#shop-ready-dot").classList.toggle("hidden", !cheapest);
    $("#hud").classList.add("hidden"); $("#levelup").classList.add("hidden"); $("#pause").classList.add("hidden"); $("#gameover").classList.add("hidden"); $("#shop").classList.add("hidden");
    $("#menu").classList.remove("hidden");
  },

  renderShop() {
    $("#shop-balance").textContent = fmt(meta.stardust);
    const box = $("#shop-items"); box.innerHTML = "";
    for (const m of META_UPGRADES) {
      const lvl = meta.level(m.id), maxed = meta.maxed(m.id), cost = meta.cost(m.id), can = meta.canBuy(m.id);
      const item = document.createElement("div");
      item.className = "shop-item" + (maxed ? " maxed" : "");
      item.innerHTML =
        `<div class="si-top"><div class="si-icon">${m.icon}</div><div><div class="si-name">${m.name}</div><div class="si-lv">${maxed ? "MAXED" : `LEVEL ${lvl} / ${m.maxLevel}`}</div></div></div>` +
        `<div class="si-desc">${m.desc}</div>`;
      const buy = document.createElement("button");
      buy.className = "buy" + (maxed ? " maxed" : (can ? "" : " cant"));
      buy.innerHTML = maxed ? "MAXED" : `✧ ${fmt(cost)}`;
      buy.disabled = maxed;
      if (!maxed) buy.addEventListener("click", () => {
        if (meta.buy(m.id)) { Audio.sfx("buy"); ui.renderShop(); }
        else { Audio.sfx("deny"); }
      });
      item.appendChild(buy); box.appendChild(item);
    }
  },
  openShop() {
    ui.shopReturn = game.state === "gameover" ? "gameover" : "menu";
    ui.renderShop(); $("#shop").classList.remove("hidden"); $("#menu").classList.add("hidden"); $("#gameover").classList.add("hidden"); Audio.sfx("ui");
  },
  closeShop() {
    $("#shop").classList.add("hidden"); Audio.sfx("ui");
    if (ui.shopReturn === "gameover" && ui.lastOver) {
      $("#gameover").classList.remove("hidden"); $("#new-best").classList.add("hidden");
      $("#menu").classList.add("hidden");
    } else ui.showMenu();
  },

  toggleMute() {
    const m = !Audio.isMuted(); Audio.setMuted(m);
    $("#btn-mute").textContent = m ? "×" : "♫";
    if (!m) Audio.sfx("ui");
  },

  toast(html) {
    const t = $("#toast"); t.innerHTML = html; t.classList.remove("hidden");
    t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";
    clearTimeout(ui.toastTimer); ui.toastTimer = setTimeout(() => t.classList.add("hidden"), 3000);
  },
};
game.ui = ui;

// ---------------- Button wiring ----------------
const hideAll = () => ["#menu", "#levelup", "#pause", "#gameover", "#shop"].forEach(s => $(s).classList.add("hidden"));
function beginRun() {
  Audio.unlock(); hideAll(); ui.lastHud = {};
  $("#hud").classList.remove("hidden"); game.startRun();
}

$("#btn-start").addEventListener("click", beginRun);
$("#btn-restart").addEventListener("click", beginRun);
$("#btn-pause").addEventListener("click", () => game.togglePause());
$("#btn-mute").addEventListener("click", () => ui.toggleMute());
$("#btn-resume").addEventListener("click", () => game.resume());
$("#btn-quit").addEventListener("click", () => { game.toMenu(); });
$("#btn-shop").addEventListener("click", () => ui.openShop());
$("#btn-shop-from-over").addEventListener("click", () => ui.openShop());
$("#btn-shop-close").addEventListener("click", () => ui.closeShop());
$("#btn-reroll").addEventListener("click", () => game.rerollChoices());

window.addEventListener("keydown", (e) => {
  if (game.state === "menu" && (e.key === "Enter" || e.key === " ") && $("#shop").classList.contains("hidden") && !$("#menu").classList.contains("hidden")) {
    e.preventDefault(); beginRun();
  }
  if (game.state === "levelup" && ["1", "2", "3"].includes(e.key)) {
    e.preventDefault();
    const card = $$("#levelup-cards .card")[Number(e.key) - 1];
    if (card) card.click();
  }
  if (game.state === "levelup" && e.key.toLowerCase() === "r") { e.preventDefault(); game.rerollChoices(); }
});

// Check whether phone/tablet treats the field as a drag surface.
if (typeof window !== "undefined" && window.matchMedia) {
  const touchQuery = window.matchMedia("(pointer: coarse)");
  const syncTouch = () => $("#mobile-hint").classList.toggle("touch-device", touchQuery.matches);
  syncTouch(); if (touchQuery.addEventListener) touchQuery.addEventListener("change", syncTouch);
}

ui.showMenu();
if (typeof window !== "undefined") window.__starsmithDebug = { game, ui, meta, audio: Audio };
