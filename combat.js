'use strict';

function performAttack(attacker, target) {
  attacker.attackTimer = attacker.def.cooldown || 1;
  attacker.attackAnim = 0.22;
  var pdef = attacker.def.projectile;
  if (pdef || attacker.type === 'mage' || attacker.type === 'archer' || attacker.type === 'boss' || attacker.type === 'sarcher') {
    spawnProjectile(attacker, target);
  } else {
    damageEntity(target, getDamage(attacker), attacker);
    createEffect(target.mesh.position.clone().setY(1.2), 0xffffff, 0.7, 0.15);
  }
}

function spawnProjectile(attacker, target) {
  var baseP = attacker.def.projectile || { speed:22, color:0xffffff };
  var pdef = Object.assign({}, baseP);
  if (attacker.type === 'mage') {
    pdef.splash = (pdef.splash || 0) + state.magicLevel * 0.12;
    pdef.slowTime = (pdef.slowTime || 0) + state.magicLevel * 0.08;
  }
  var mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    new THREE.MeshBasicMaterial({ color: pdef.color || 0xffffff })
  );
  mesh.position.copy(attacker.mesh.position);
  mesh.position.y += 2.1;
  scene.add(mesh);
  entities.projectiles.push({
    mesh: mesh, target: target, speed: pdef.speed || 22,
    damage: getDamage(attacker),
    splash: pdef.splash || 0,
    slow: pdef.slow || 0,
    slowTime: pdef.slowTime || 0,
    source: attacker, alive: true
  });
}

function spawnTowerProjectile(building, target, damage) {
  var mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd24d })
  );
  mesh.position.copy(building.mesh.position);
  mesh.position.y += 3.5;
  scene.add(mesh);
  entities.projectiles.push({
    mesh: mesh, target: target, speed:30, damage: damage,
    splash:0, slow:0, slowTime:0,
    source: building, alive: true
  });
}

function hitProjectile(p) {
  if (p.target && p.target.alive) damageEntity(p.target, p.damage, p.source);
  if (p.slow && p.target && p.target.side === 'enemy') p.target.slowTimer = Math.max(p.target.slowTimer, p.slowTime);
  if (p.splash > 0) {
    var targets = (p.target && p.target.side === 'enemy') ? entities.enemies : entities.units.concat(entities.buildings);
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (t !== p.target && t.alive && distance2D(t.mesh.position, p.mesh.position) <= p.splash) {
        damageEntity(t, p.damage * 0.45, p.source);
        if (p.slow && t.side === 'enemy') t.slowTimer = Math.max(t.slowTimer, p.slowTime);
      }
    }
    createEffect(p.mesh.position.clone(), p.source && p.source.side === 'player' ? 0xd9a7ff : 0xff6666, p.splash, 0.3, 5);
  } else {
    createEffect(p.mesh.position.clone(), 0xffffff, 0.8, 0.18);
  }
}

function damageEntity(ent, amount, source) {
  if (!ent || !ent.alive || ent.dying) return;
  var dmg = amount;
  if (ent.side === 'player') {
    dmg *= Math.pow(0.93, state.armorLevel);
    if (ent.kind === 'building') dmg *= 0.96;
  }
  ent.hp -= dmg;
  ent.flash = 0.12;
  if (ent.hp <= 0) killEntity(ent, source);
}

function killEntity(ent, source) {
  if (!ent.alive) return;
  ent.alive = false;
  ent.dying = true;
  ent.deathTimer = 0.38;
  createDeathEffect(ent.mesh.position.clone(), ent.def.color || 0xffffff);
  if (ent.side === 'enemy' && ent.kind === 'unit') {
    state.gold += ent.reward || 5;
    spawnFloatingText(ent.mesh.position, '+' + (ent.reward || 5) + '🪙', '#fbbf24');
    if (hero && source && (source === hero || source.side === 'player')) {
      gainHeroXP(Math.floor((ent.reward || 5) * 0.5));
    }
  }
  if (ent.side === 'player' && ent.kind === 'building') {
    state.lives--;
    recalcResources();
    if (ent.type === 'hq' || state.lives <= 0) gameOver(false);
  }
  if (ent.selected) {
    ent.selected = false;
    selected = selected.filter(function(e) { return e !== ent; });
    if (ent.mesh.userData.ring) ent.mesh.userData.ring.visible = false;
    updateActions();
    updateBuildPanel();
  }
}

function gameOver(win) {
  state.gameOver = true;
  document.getElementById('gameover').style.display = 'flex';
  document.getElementById('goTitle').innerText = win ? '🏆 Победа!' : '💀 Поражение';
  document.getElementById('goText').innerText = win
    ? 'Вы пережили 20 волн! Отличная стратегия.'
    : 'Ваша база пала на волне ' + state.wave + '.';
}

function getDamage(attacker) {
  if (attacker.side === 'player') {
    var d = attacker.def.damage * (1 + state.attackLevel * 0.16);
    if (attacker.type === 'mage') d *= (1 + state.magicLevel * 0.24);
    if (attacker.type === 'archer') d *= (1 + state.attackLevel * 0.05);
    if (attacker.isHero && heroBerserkTimer > 0) d *= 1.8;
    return d;
  }
  return attacker.damage || attacker.def.damage;
}

function getRange(u) {
  var r = u.def.range || 1.5;
  if (u.side === 'player' && u.type === 'mage') r += state.magicLevel * 0.35;
  if (u.side === 'player' && u.type === 'archer') r += state.attackLevel * 0.12;
  if (u.isHero) r = u.range || r;
  return r;
}

function updateProjectiles(dt) {
  for (var i = 0; i < entities.projectiles.length; i++) {
    var p = entities.projectiles[i];
    if (!p.alive) continue;
    if (!p.target || !p.target.alive) { p.alive = false; scene.remove(p.mesh); continue; }
    var dest = p.target.mesh.position.clone();
    dest.y += 1.2;
    var dir = dest.sub(p.mesh.position);
    var dist = dir.length();
    if (dist < 0.8) {
      hitProjectile(p);
      p.alive = false; scene.remove(p.mesh);
    } else {
      p.mesh.position.addScaledVector(dir.normalize(), p.speed * dt);
      p.mesh.rotation.x += dt * 15;
      p.mesh.rotation.y += dt * 10;
      var pulse = 1 + Math.sin(state.time * 30) * 0.15;
      p.mesh.scale.setScalar(pulse);
    }
  }
  entities.projectiles = entities.projectiles.filter(function(p) { return p.alive; });
}