'use strict';

// === ЗДАНИЯ ===
const B = {
  hq:        { name:'Штаб',           icon:'🏰', cost:0,   hp:2200, size:3.4, radius:3.1, color:0x3a7bd5, sight:18 },
  mine:      { name:'Шахта',          icon:'⛏️', cost:80,  hp:550,  size:2.2, radius:2.0, color:0xd4af37, sight:10 },
  barracks:  { name:'Казарма',        icon:'🏛️', cost:120, hp:950,  size:2.8, radius:2.4, color:0xc0392b, sight:10 },
  tower:     { name:'Башня мага',     icon:'🔮', cost:150, hp:680,  size:2.2, radius:2.0, color:0x8e44ad, sight:12 },
  guard:     { name:'Стражевая башня',icon:'🗼', cost:100, hp:780,  size:1.9, radius:1.6, color:0x7f8c8d, sight:14,
               attack:{ range:15, damage:20, cooldown:0.95 } },
  generator: { name:'Генератор',      icon:'⚡', cost:60,  hp:360,  size:1.8, radius:1.5, color:0xf1c40f, sight:8 },
  wall:      { name:'Стена',          icon:'🧱', cost:15,  hp:400,  size:1.0, radius:0.5, color:0x6b7280, sight:5 }
};

// === ЮНИТЫ ИГРОКА ===
const U = {
  worker: {
    name:'Рабочий', icon:'👷', cost:40, energy:1,
    hp:90, damage:5, range:1.2, speed:4.8, cooldown:0.9, radius:0.6, color:0xf39c12,
    buildTime: 5.0, repairRate: 40
  },
  soldier: {
    name:'Солдат', icon:'⚔️', cost:50, energy:1,
    hp:150, damage:16, range:1.9, speed:4.7, cooldown:0.72, radius:0.7, color:0xe74c3c
  },
  archer: {
    name:'Лучник', icon:'🏹', cost:75, energy:2,
    hp:90, damage:18, range:8.5, speed:4.3, cooldown:1.05, radius:0.65, color:0x2ecc71,
    projectile:{ speed:28, color:0xd1ffd6 }
  },
  knight: {
    name:'Рыцарь', icon:'🛡️', cost:120, energy:3,
    hp:340, damage:26, range:2.1, speed:3.5, cooldown:0.95, radius:0.9, color:0x3498db
  },
  mage: {
    name:'Маг', icon:'🔮', cost:110, energy:4,
    hp:85, damage:34, range:9.8, speed:3.9, cooldown:1.3, radius:0.7, color:0x9b59b6,
    projectile:{ speed:21, color:0xd9a7ff, splash:2.5, slow:0.35, slowTime:1.5 }
  }
};

// === ВРАГИ ===
const E = {
  slime:   { name:'Слизень',       icon:'🟢', hp:70,   damage:8,  range:1.5, speed:2.7,  cooldown:1.0,  radius:0.7,  color:0x2ecc71, reward:8, ai:'swarm' },
  wolf:    { name:'Волк',          icon:'🐺', hp:58,   damage:11, range:1.6, speed:5.5,  cooldown:0.65, radius:0.65, color:0x95a5a6, reward:10, ai:'flanker' },
  bandit:  { name:'Разбойник',     icon:'🗡️', hp:130,  damage:16, range:1.8, speed:3.9,  cooldown:0.85, radius:0.75, color:0xe67e22, reward:14, ai:'raider' },
  sarcher: { name:'Скелет-лучник', icon:'💀', hp:80,   damage:15, range:9.0, speed:3.2,  cooldown:1.2,  radius:0.65, color:0xecf0f1, reward:16, ai:'ranged',
             projectile:{ speed:22, color:0xff9f43 } },
  golem:   { name:'Голем',         icon:'🗿', hp:460,  damage:36, range:2.3, speed:2.05, cooldown:1.3,  radius:1.15, color:0x7f8c8d, reward:35, ai:'tank' },
  boss:    { name:'Босс',          icon:'🐲', hp:2000, damage:62, range:3.2, speed:2.7,  cooldown:1.15, radius:1.9,  color:0x8e44ad, reward:300, ai:'boss',
             projectile:{ speed:19, color:0xff4dff, splash:3.4 } }
};

// === ГЕРОЙ ===
const HERO = {
  name: 'Паладин', icon: '🦸',
  baseHp: 180, baseMp: 50, baseDamage: 22, baseRange: 2.2, baseSpeed: 4.2, baseCooldown: 0.8, radius: 0.8, color: 0xffd700,
  skills: {
    q: { name: 'Удар молнии', icon: '⚡', cd: 6, mp: 15, damage: 40, range: 10, type: 'target' },
    w: { name: 'Исцеление', icon: '💚', cd: 8, mp: 20, heal: 60, range: 8, type: 'target' },
    e: { name: 'Берсерк', icon: '🔥', cd: 12, mp: 25, duration: 5, speedMul: 1.5, damageMul: 1.8, type: 'self' },
    r: { name: 'Апокалипсис', icon: '💀', cd: 30, mp: 60, damage: 120, range: 12, splash: 5, type: 'self' }
  }
};

// === ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ===
const MAP = 82;
let scene, camera, renderer, raycaster, clock, ground;
let fogCanvas, fogCtx, minimapCanvas, minimapCtx;
const mouse = new THREE.Vector2();
const cam = { target: new THREE.Vector3(0,0,0), theta:0.8, phi:0.88, dist:68 };

let state, entities, selected, idCounter = 0;
let buildType = null, ghost = null, builderUnit = null;
let drag = { active:false, button:-1, startX:0, startY:0, currentX:0, currentY:0, lastX:0, lastY:0, moved:false };
let selStart = null;
let uiTimer = 0, msgTimer = 0;
const spriteCache = {};
const floatingTexts = [];
let trainBatch = 1;

// Стена
let wallMode = false;
let wallStart = null;
let wallPreviewLine = null;

// Герой
let hero = null;
let heroSkillsCD = { q:0, w:0, e:0, r:0 };
let heroBerserkTimer = 0;