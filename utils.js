'use strict';

function defaultState() {
  return {
    gold:250, energy:0, maxEnergy:10, energyRegen:1,
    lives:10, wave:1, waveActive:false,
    enemiesToSpawn:[], spawnTimer:0,
    attackLevel:0, armorLevel:0, miningLevel:0, magicLevel:0, energyLevel:0, guardLevel:0,
    time:0, gameOver:false,
    heroXP:0, heroLevel:1, heroNextXP:100,
    heroStr:10, heroAgi:8, heroInt:6,
    heroHP:180, heroMaxHP:180, heroMP:50, heroMaxMP:50
  };
}

function distance2D(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }

function lerpAngle(a, b, t) {
  var diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

function clampMap(pos) {
  pos.x = THREE.MathUtils.clamp(pos.x, -MAP, MAP);
  pos.z = THREE.MathUtils.clamp(pos.z, -MAP, MAP);
}

function upgradeCost(base, level) { return Math.floor(base * Math.pow(1.55, level)); }

function canAfford(gold, energy) { return state.gold >= gold && state.energy >= energy; }

function msg(text, ms) {
  ms = ms || 1400;
  var el = document.getElementById('msg');
  el.innerText = text; el.style.display = 'block';
  msgTimer = ms / 1000;
}

function spawnFloatingText(pos3D, text, color) {
  var screen = toScreen(pos3D);
  var el = document.createElement('div');
  el.className = 'floating-text';
  el.innerText = text;
  el.style.color = color;
  document.getElementById('ui').appendChild(el);
  floatingTexts.push({
    element: el,
    pos: { x: screen.x, y: screen.y },
    life: 1.2, max: 1.2
  });
}

function toScreen(pos) {
  var v = pos.clone ? pos.clone() : new THREE.Vector3(pos.x || 0, pos.y || 0, pos.z || 0);
  v.y += 2; 
  v.project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * innerWidth,
    y: (-v.y * 0.5 + 0.5) * innerHeight
  };
}

function worldToScreen(pos) {
  var v = pos.clone ? pos.clone() : new THREE.Vector3(pos.x || 0, pos.y || 0, pos.z || 0);
  v.y += 0.5;
  v.project(camera);
  if (v.z > 1) return null;
  return {
    x: (v.x * 0.5 + 0.5) * innerWidth,
    y: (-v.y * 0.5 + 0.5) * innerHeight
  };
}

function mat(color, opts) {
  opts = opts || {};
  return new THREE.MeshLambertMaterial(Object.assign({ color: color }, opts));
}

function makeEmojiSprite(emoji, scale) {
  scale = scale || 2;
  if (!spriteCache[emoji]) {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var ctx = c.getContext('2d');
    ctx.font = '100px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 64);
    spriteCache[emoji] = new THREE.CanvasTexture(c);
  }
  var material = new THREE.SpriteMaterial({ map: spriteCache[emoji], transparent:true });
  var s = new THREE.Sprite(material);
  s.scale.set(scale, scale, 1);
  s.raycast = function(){};
  return s;
}

function createSelectionRing(radius, color) {
  var geo = new THREE.RingGeometry(radius * 1.15, radius * 1.45, 28);
  var material = new THREE.MeshBasicMaterial({
    color: color, transparent:true, opacity:0.85, side: THREE.DoubleSide
  });
  var mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI/2;
  mesh.position.y = 0.06;
  mesh.visible = false;
  mesh.raycast = function(){};
  return mesh;
}