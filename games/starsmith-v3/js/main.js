import { Game } from "./game.js";
import { Meta } from "./meta.js";
import { Audio } from "./audio.js";
import { CFG, UPGRADE_MAP, META_UPGRADES, FOUNDRY_GROUPS, UPGRADES } from "./config.js";
import { STARTERS } from "./build.js";
import { fmt, timeFmt } from "./util.js";
import { GUARD, nextBoss } from "./boss.js";
import { icon } from "./icons.js";

const $ = s => document.querySelector(s);
const screens = ["menu", "levelup", "gameover", "pause", "shop", "help", "intro"];
const visible = id => !$("#" + id).classList.contains("hidden");
function show(screen) {
  for (const id of screens) $("#" + id).classList.toggle("hidden", id !== screen);
  $("#hud").classList.toggle("hidden", !["play", "levelup", "pause"].includes(screen));
  $("#hud").inert = screen !== "play";
  if (screen !== "play") $("#toast").classList.add("hidden");
  if (screen !== "play" && screen !== "intro") $("#" + screen).scrollTop = 0;
}
function write(selector, value) {
  const node = $(selector);
  if (node.textContent !== String(value)) node.textContent = value;
}
function fill(selector, fraction) {
  $(selector).style.transform = 'scaleX(' + Math.min(1, Math.max(0, fraction)).toFixed(3) + ')';
}
const meta = new Meta();
const game = new Game($("#game"));
game.setMeta(meta);

const settingsKey = "starsmith.v3.settings";
let starter = 0;
try {
  const saved = JSON.parse(localStorage.getItem(settingsKey) || "{}");
  starter = Math.max(0, STARTERS.indexOf(saved.starter));
  game.intros = saved.intros !== false;
  game.reducedMotion = saved.reducedMotion ?? game.reducedMotion;
  Audio.setMuted(saved.muted);
} catch { /* In private mode, use session defaults. */ }

function syncSettings() {
  const sound = !Audio.isMuted();
  for (const id of ["#btn-mute", "#menu-mute"]) {
    const btn = $(id);
    btn.innerHTML = icon(sound ? "sound" : "silent", false);
    btn.ariaLabel = sound ? "Mute" : "Unmute";
    btn.title = btn.ariaLabel + " (M)";
  }
  for (const [id, on] of [["sound", sound], ["scenes", game.intros], ["motion", !game.reducedMotion]]) {
    const node = $("#" + id + "-setting");
    node.ariaPressed = String(on);
    node.querySelector("b").textContent = on ? "On" : "Off";
  }
  document.body.classList.toggle("still", !!game.reducedMotion);
  try {
    localStorage.setItem(settingsKey, JSON.stringify({
      starter: STARTERS[starter], intros: game.intros, reducedMotion: game.reducedMotion, muted: !sound,
    }));
  } catch { /* Preferences still apply until reload. */ }
}
function selectStarter(step = 0) {
  starter = (starter + step + STARTERS.length) % STARTERS.length;
  const choice = UPGRADE_MAP[STARTERS[starter]];
  $("#starter").innerHTML = icon(choice.id) + choice.name;
  $("#starter").title = choice.desc;
  if (step) { Audio.sfx("ui"); syncSettings(); }
}

// Show what the next rank adds once the player already knows the power.
const nextRank = {
  orbit: "Add another burning spark to your orbit.",
  beam: "Widen your beam and add 28 damage per second.",
  aura: "A larger aura with +13 damage per second and 7% more slow.",
  meteor: "More frequent meteors with +21 base damage.",
  chain: "+14 damage. Lightning jumps farther and hits one more foe.",
  pulse: "Faster, wider shockwaves with +23 base damage.",
  prism: "Add a ray. Each ray deals +19 damage per second.",
  seekers: "Faster volleys with +19 base damage per dart.",
  vortex: "Larger, more frequent wells with +8 damage per second.",
  blast: "+12% chance to explode. Larger blasts with +11 base damage.",
};

const ui = {
  hud(g) {
    const b = g.build.s, p = g.player;
    write("#time", timeFmt(g.time));
    write("#level-num", g.level);
    write("#score", fmt(g.score));
    fill("#hp-bar-fill", p.hp / b.maxHp);
    write("#hp-text", Math.ceil(Math.max(0, p.hp)) + " / " + Math.round(b.maxHp));
    fill("#xp-bar-fill", g.xp / g.xpNext);
    write("#xp-text", Math.floor(g.xp) + " / " + g.xpNext);
    fill("#dash-bar-fill", 1 - p.dashCd / b.dashCooldown);
    write("#dash-text", p.dashCd > 0 ? p.dashCd.toFixed(1) + "s" : "Dash");
    $("#btn-dash").classList.toggle("cooling", p.dashCd > 0);
    $("#move-tip").classList.toggle("hidden", g.time > 4 || g.level > 1 || g.moved);
    $("#stick").classList.toggle("hidden", !g.touch);
    if (g.touch) {
      $("#stick").style.transform = 'translate(' + g.touch.ox + 'px,' + g.touch.oy + 'px)';
      $("#stick i").style.transform = 'translate(' + g.input.dx * 30 + 'px,' + g.input.dy * 30 + 'px)';
    }

    const hot = g.overdrive > 0;
    $("#charge").classList.toggle("hot", hot);
    write("#combo-num", hot ? Math.ceil(g.overdrive) + "s" : g.combo + "×");
    write("#combo-label", hot ? "Overdrive" : "Chain");
    fill("#combo-fill", hot ? g.overdrive / CFG.overdrive.duration : g.comboTimer / g.chainWindow);
    const surge = g.surgeCharge + "/" + b.surgeMax;
    if (surge !== this.lastSurge) {
      this.lastSurge = surge;
      $("#surge-pips").innerHTML = Array.from({length: b.surgeMax}, (_, i) => '<i class="' + (i < g.surgeCharge ? "lit" : "") + '"></i>').join("");
      $("#surge-pips").ariaLabel = surge;
    }

    const boss = g.enemies.find(e => e.boss);
    const timer = $("#boss-timer");
    timer.classList.toggle("hidden", !boss && g.bossTimer > 15);
    $("#boss-track").classList.toggle("hidden", !boss);
    if (boss) {
      write("#boss-text", boss.def.name + (boss.phase === 2 ? " II" : ""));
      write("#guard-count", boss.guard ? "Dodge " + (GUARD - boss.guard) + "/" + GUARD : "Guard broken");
      fill("#boss-fill", boss.hp / boss.maxHp);
      $("#guard-fill").style.clipPath = "inset(0 " + (100 - 100 * boss.guardHp / boss.maxHp) + "% 0 0)";
      timer.classList.toggle("guard-only", boss.fullyGuarded);
      $("#boss-fill").style.backgroundColor = boss.def.color;
    } else if (g.bossTimer <= 15) {
      write("#guard-count", "");
      timer.classList.remove("guard-only");
      const next = nextBoss(g);
      // On the web, load only the next reveal during the warning countdown.
      if (g.intros && this.upcoming !== next && typeof Image !== "undefined" && !$("#arena-art")) {
        this.upcoming = next;
        this.scene = new Image();
        this.scene.src = "./img/" + next.id + ".png";
      }
      write("#boss-text", next.name + " in " + Math.ceil(g.bossTimer) + "s");
    }
    const ev = g.eventActive;
    $("#event-chip").classList.toggle("hidden", !ev);
    if (ev) {
      $("#event-chip").style.color = ev.color;
      write("#event-chip", ev.name + " · " + Math.ceil(ev.left) + "s");
    }
  },

  updateAbilities(g) {
    const kit = UPGRADES.filter(u => u.ability && g.build.has(u.id));
    const count = g.build.combosForged.size;
    $("#abilities").innerHTML = kit.map(u =>
      '<span title="' + u.name + '">' + icon(u.id) + '<b>' + g.build.level(u.id) + '</b></span>'
    ).join("") + (count ? '<span title="Evolutions">' + icon("star") + '<b>' + count + '</b></span>' : "");
  },

  levelup(choices, g) {
    const box = $("#levelup-cards");
    box.innerHTML = "";
    choices.forEach((c, idx) => {
      const level = g.build.level(c.id) + 1;
      const link = g.build.linkFor(c);
      const description = level > 1 && nextRank[c.id] ? nextRank[c.id] : c.desc;
      const type = c.requires ? "Evolution" : c.ability ? (level === 1 ? "New ability" : "Ability") : "Upgrade";
      const combo = c.requires ? c.requires.map(id => UPGRADE_MAP[id].name).join(" + ") : "";
      let hint = "";
      if (link) {
        hint = link.ready
          ? (g.build.has(c.id) ? "Ready" : "Unlocks") + " · " + link.combo.name
          : "Pair with " + link.partner.name;
      }
      const card = document.createElement("button");
      card.className = "card" + (c.requires ? " gold" : c.ability ? " ability" : "");
      card.innerHTML =
        '<kbd class="desktop">' + (idx + 1) + '</kbd>' +
        '<span class="art">' + icon(c.id) + '</span>' +
        '<span class="tag">' + type + (c.requires ? "" : " · Lv " + level) + '</span>' +
        '<b>' + c.name + '</b><span class="desc">' + description + '</span>' +
        (combo || hint ? '<span class="pair' + (link?.ready ? " ready" : "") + '">' + (combo || hint) + '</span>' : "");
      card.addEventListener("click", () => { if (g.state === "levelup") g.choose(c); });
      box.appendChild(card);
    });
    const healing = Math.ceil(Math.min(g.build.s.levelHeal, g.build.s.maxHp - g.player.hp));
    const extra = g.pendingLevelUps > 1 ? g.pendingLevelUps + " picks left" : healing ? "+" + healing + " HP" : "Time paused";
    write("#lu-level", "Level " + (g.level - g.pendingLevelUps + 1) + " · " + extra);
    write("#lu-title", choices.some(c => c.requires) ? "Evolution ready" : "Choose a forge");
    write("#reroll-count", g.build.rerolls);
    $("#btn-reroll").disabled = !g.build.rerolls || choices.length < 3;
    show("levelup");
  },
  hideLevelup() { show("play"); },

  showPause() {
    write("#pause-summary", "Level " + game.level + " · " + timeFmt(game.time) + " · " + fmt(game.score) + " score");
    const kit = UPGRADES.filter(u => u.ability && game.build.has(u.id));
    $("#pause-kit").innerHTML = kit.map(u => '<span>' + icon(u.id) + u.name + " " + game.build.level(u.id) + "</span>").join("");
    write("#btn-quit", "Abandon run");
    show("pause");
  },
  hidePause() { show("play"); },

  showGameOver(data) {
    write("#over-reason", data.reason);
    for (const [field, value] of Object.entries({
      time: timeFmt(data.time), level: data.level, kills: data.kills, score: Math.round(data.score).toLocaleString("en-US"),
      combo: data.combo + "×", surges: data.surges, drives: game.drives, bosses: game.bossesSlain, dust: "+" + data.dust,
    })) write("#over-" + field, value);
    $("#new-best").classList.toggle("hidden", !data.isBest);
    show("gameover");
  },

  showMenu() {
    write("#menu-best", fmt(meta.best.score));
    write("#menu-best-time", timeFmt(meta.best.time));
    write("#menu-stardust", meta.stardust);
    $("#shop-ready-dot").classList.toggle("hidden", !META_UPGRADES.some(m => meta.canBuy(m.id)));
    selectStarter();
    show("menu");
  },

  shopGroup: FOUNDRY_GROUPS[0],
  renderShop(bought = "") {
    write("#shop-balance", meta.stardust.toLocaleString("en-US"));
    let owned = 0, capacity = 0;
    const groups = $("#shop-groups");
    groups.innerHTML = "";
    for (const group of FOUNDRY_GROUPS) {
      const items = META_UPGRADES.filter(m => m.group === group);
      const ranks = items.reduce((sum, m) => sum + meta.level(m.id), 0);
      const cap = items.reduce((sum, m) => sum + m.maxLevel, 0);
      owned += ranks;
      capacity += cap;
      const affordable = items.some(m => meta.canBuy(m.id));
      const button = document.createElement("button");
      button.ariaPressed = String(group === this.shopGroup);
      button.ariaLabel = group + ", " + ranks + " of " + cap + " ranks" + (affordable ? ", upgrade available" : "");
      button.className = affordable ? "ready" : "";
      button.innerHTML = group + '<span>' + ranks + '/' + cap + '</span><i style="width:' + (100 * ranks / cap) + '%"></i>';
      button.addEventListener("click", () => {
        if (this.shopGroup === group) return;
        this.shopGroup = group;
        this.openShop();
        $("#shop-groups [aria-pressed=true]").focus?.({ preventScroll: true });
      });
      groups.appendChild(button);
    }
    if (owned === capacity) write("#shop-hint", "Foundry complete · All " + owned + " ranks forged!");
    else if (owned) write("#shop-hint", owned + " / " + capacity + " permanent ranks forged");
    else write("#shop-hint", meta.stardust ? "Upgrades last across all runs." : "Earn Star Dust by finishing a run.");
    const box = $("#shop-items");
    const scroll = box.scrollTop;
    box.innerHTML = "";
    for (const m of META_UPGRADES) {
      if (m.group !== this.shopGroup) continue;
      const lvl = meta.level(m.id), maxed = meta.maxed(m.id);
      const item = document.createElement("div");
      item.className = "item" + (maxed ? " maxed" : "") + (m.id === bought ? " bought" : "");
      item.innerHTML = '<div class="item-title">' + icon(m.id) + m.name + '<span>' + lvl + "/" + m.maxLevel + '</span></div>' +
        '<p>' + m.desc + '</p>';
      const buy = document.createElement("button");
      buy.className = "buy";
      buy.innerHTML = maxed ? "Maxed" : icon("star", false) + meta.cost(m.id).toLocaleString("en-US");
      buy.ariaLabel = maxed ? m.name + " maxed" : "Buy " + m.name + " for " + meta.cost(m.id) + " Star Dust";
      buy.disabled = !meta.canBuy(m.id);
      buy.addEventListener("click", () => {
        if (!meta.buy(m.id)) return;
        Audio.sfx(meta.maxed(m.id) ? "mastered" : "buy");
        this.renderShop(m.id);
      });
      item.appendChild(buy); box.appendChild(item);
      if (m.id === bought) buy.focus?.({preventScroll:true});
    }
    box.scrollTop = scroll;
  },
  openShop() {
    show("shop");
    this.renderShop();
    $("#shop-items").scrollTop = 0;
    Audio.sfx("ui");
  },
  closeShop() {
    if (game.state === "gameover") show("gameover");
    else this.showMenu();
    Audio.sfx("ui");
  },

  bossIntro(def, hint) {
    show("intro");
    $("#intro").dataset.boss = def.id;
    write("#intro-count", "Boss " + String(game.bossesSlain + 1).padStart(2, "0"));
    write("#intro-name", def.name);
    write("#intro-hint", hint);
  },
  hideIntro() { show("play"); },
  toggleMute() {
    Audio.setMuted(!Audio.isMuted());
    syncSettings();
    Audio.sfx("ui");
  },

  toast(html) {
    const t = $("#toast");
    t.innerHTML = html;
    t.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.add("hidden"), 2200);
  },
};
game.ui = ui;

function beginRun() {
  show("play");
  game.startRun(STARTERS[starter]);
}
const onClick = (selector, fn) => $(selector).addEventListener("click", fn);
onClick("#btn-start", beginRun);
onClick("#btn-restart", beginRun);
onClick("#prev", () => selectStarter(-1));
onClick("#next", () => selectStarter(1));
onClick("#btn-help", () => { show("help"); Audio.sfx("ui"); });
onClick("#btn-help-close", () => ui.showMenu());
onClick("#btn-pause", () => game.togglePause());
onClick("#btn-mute", () => ui.toggleMute());
onClick("#menu-mute", () => ui.toggleMute());
onClick("#sound-setting", () => ui.toggleMute());
onClick("#scenes-setting", () => { game.intros = !game.intros; syncSettings(); Audio.sfx("ui"); });
onClick("#motion-setting", () => { game.reducedMotion = !game.reducedMotion; syncSettings(); Audio.sfx("ui"); });
onClick("#btn-resume", () => game.resume());
onClick("#btn-quit", () => {
  if ($("#btn-quit").textContent === "Confirm abandon") game.toMenu();
  else write("#btn-quit", "Confirm abandon");
});
onClick("#btn-home", () => game.toMenu());
onClick("#btn-shop", () => ui.openShop());
onClick("#btn-shop-from-over", () => ui.openShop());
onClick("#btn-shop-close", () => ui.closeShop());
onClick("#btn-reroll", () => game.rerollChoices());
onClick("#intro", () => game.finishIntro());
$("#btn-dash").addEventListener("pointerdown", e => { e.preventDefault(); game.dash(); });
onClick("#btn-dash", e => { if (!e.detail) game.dash(); });

if (!document.fullscreenEnabled) $("#btn-full").classList.add("hidden");
onClick("#btn-full", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { $("#btn-full").classList.add("hidden"); }
});
document.addEventListener("fullscreenchange", () => {
  const full = !!document.fullscreenElement;
  $("#btn-full").innerHTML = icon(full ? "shrink" : "expand", false);
  $("#btn-full").title = $("#btn-full").ariaLabel = full ? "Exit fullscreen" : "Fullscreen";
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) game.pause();
});

window.addEventListener("keydown", e => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (game.state === "intro" && ["Enter", " ", "Escape"].includes(e.key)) {
    e.preventDefault(); game.finishIntro(); return;
  }
  if (e.key === "Escape") {
    if (visible("shop")) ui.closeShop();
    else if (visible("help")) ui.showMenu();
    else if (visible("gameover")) game.toMenu();
    return;
  }
  if (visible("menu")) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") selectStarter(e.key === "ArrowLeft" ? -1 : 1);
    if (["Enter", " "].includes(e.key) && e.target.tagName !== "BUTTON") { e.preventDefault(); beginRun(); }
  } else if (game.state === "levelup") {
    if (["1", "2", "3"].includes(e.key)) {
      e.preventDefault();
      const pick = game.currentChoices[Number(e.key) - 1];
      if (pick) game.choose(pick);
    } else if (e.key.toLowerCase() === "r") { e.preventDefault(); game.rerollChoices(); }
  }
});

for (const el of document.querySelectorAll("[data-icon]")) {
  el.innerHTML = icon(el.dataset.icon, ["star", "sword", "heart", "chain", "orbit"].includes(el.dataset.icon));
}
for (let i = 0; i < 36; i++) {
  const spark = document.createElement("span");
  spark.style.cssText = 'left:' + (38 + Math.random() * 60) + '%;top:' + (66 + Math.random() * 40) + '%;animation-delay:-' + Math.random() * 6 + 's;animation-duration:' + (2.5 + Math.random() * 4) + 's';
  $(".embers").appendChild(spark);
}
syncSettings();
ui.showMenu();
window.__starsmithDebug = { game, ui, meta, audio: Audio };
