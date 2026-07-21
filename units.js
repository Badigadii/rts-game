'use strict';

function spawnUnit(type, x, z, side) {
  var def;
  if (type === 'hero') {
    def = HERO;
  } else {
    def = side === 'enemy' ? E[type] : U[type];
  }
  if (!def) {
    console.error('Unknown unit type:', type, 'side:', side);
    return null;
  }
  var mesh = createUnitMesh(type, side, def);
  mesh.position.set(x, 0, z);
  scene.add(mesh);
  var ent = createEntity('unit', type, side, def);
  ent.mesh = mesh;
  mesh.userData.entity = ent;
  if (side === 'player') entities.units.push(ent);
  else entities.enemies.push(ent);
  return ent;
}

function createEntity(kind, type, side, def) {
  return {
    id: ++idCounter, kind: kind, type: type, side: side, def: def,
    hp: def.hp, maxHp: def.hp,
    alive: true, dying: false, deathTimer: 0,
    targetPos: null, targetEnt: null,
    attackTimer: 0, anim: Math.random() * 10,
    attackAnim: 0, flash: 0,
    slowTimer: 0, speedFactor: 1,
    radius: def.radius || def.size || 1,
    selected: false, reward: def.reward || 0,
    damage: def.damage || 0, rally: null,
    currentTask: null, buildTarget: null, repairTarget: null, building: false,
    aiType: 'basic', aiState: 'approach', aiTimer: 0, aiTarget: null
  };
}

function updateUnits(dt) {
  var all = entities.units.concat(entities.enemies);
  for (var i = 0; i < all.length; i++) {
    var u = all[i];
    if (!u.alive || u.dying) continue;
    updateUnit(u, dt);
  }
}

function updateUnit(u, dt) {
  u.anim += dt;
  if (u.attackTimer > 0) u.attackTimer -= dt;
  if (u.attackAnim > 0) u.attackAnim -= dt;
  if (u.flash > 0) u.flash -= dt;
  if (u.slowTimer > 0) { u.slowTimer -= dt; u.speedFactor = 0.55; }
  else u.speedFactor = 1;
  if (u.targetEnt && (!u.targetEnt.alive || u.targetEnt.dying)) u.targetEnt = null;

  if (u.type === 'worker' && u.side === 'player') {
    if (handleWorkerTask(u, dt)) { animateUnit(u, dt, false); return; }
  }

  if (u.side === 'enemy') {
    enemyAI(u, dt);
  } else {
    playerUnitAI(u);
  }

  var moveTarget = null, stopRange = 0.4;
  if (u.targetEnt) {
    moveTarget = u.targetEnt.mesh.position;
    var range = getRange(u);
    stopRange = Math.max(0.2, range + (u.targetEnt.radius || 0) * 0.85 - 0.25);
  } else if (u.targetPos) {
    moveTarget = u.targetPos;
    stopRange = 0.4;
  }

  var moved = false;
  if (moveTarget) {
    var dx = moveTarget.x - u.mesh.position.x;
    var dz = moveTarget.z - u.mesh.position.z;
    var dist = Math.hypot(dx, dz);
    if (dist > stopRange) {
      var speed = (u.speed || u.def.speed) * u.speedFactor;
      if (u.isHero && heroBerserkTimer > 0) speed *= 1.5;
      var step = Math.min(dist, speed * dt);
      var nx = dx / dist, nz = dz / dist;

      if (u.side === 'enemy') {
        var avoid = avoidObstacles(u.mesh.position, nx, nz, u.radius);
        nx = avoid.x;
        nz = avoid.z;
      }

      u.mesh.position.x += nx * step;
      u.mesh.position.z += nz * step;
      var targetRot = Math.atan2(nx, nz);
      u.mesh.rotation.y = lerpAngle(u.mesh.rotation.y, targetRot, dt * 8);
      moved = true;
      clampMap(u.mesh.position);
    } else {
      if (!u.targetEnt) u.targetPos = null;
    }
  }

  if (u.targetEnt && u.attackTimer <= 0) {
    var d = distance2D(u.mesh.position, u.targetEnt.mesh.position);
    var range = getRange(u) + (u.targetEnt.radius || 0) * 0.85;
    if (d <= range) performAttack(u, u.targetEnt);
  }

  animateUnit(u, dt, moved);
}

function enemyAI(u, dt) {
  u.aiTimer -= dt;

  switch(u.aiType) {
    case 'swarm':
      if (!u.targetEnt || !u.targetEnt.alive) {
        u.targetEnt = findNearestTarget(u, 'player', 9999);
      }
      break;

    case 'flanker':
      if (!u.targetEnt || !u.targetEnt.alive || u.aiTimer <= 0) {
        var workers = entities.units.filter(function(e) { return e.alive && e.type === 'worker'; });
        if (workers.length > 0 && Math.random() < 0.6) {
          u.targetEnt = workers[Math.floor(Math.random() * workers.length)];
        } else {
          u.targetEnt = findWeakestTarget(u, 'player');
        }
        u.aiTimer = 2 + Math.random() * 2;
      }
      break;

    case 'raider':
      if (!u.targetEnt || !u.targetEnt.alive || u.aiTimer <= 0) {
        var priority = ['generator', 'mine', 'barracks', 'tower', 'guard', 'hq'];
        var target = null;
        for (var i = 0; i < priority.length; i++) {
          var type = priority[i];
          var buildings = entities.buildings.filter(function(b) { return b.alive && b.type === type; });
          if (buildings.length > 0) {
            target = buildings.reduce(function(a, b) {
              return distance2D(u.mesh.position, a.mesh.position) < distance2D(u.mesh.position, b.mesh.position) ? a : b;
            });
            break;
          }
        }
        u.targetEnt = target || findNearestTarget(u, 'player', 9999);
        u.aiTimer = 3 + Math.random() * 2;
      }
      break;

    case 'ranged':
      if (!u.targetEnt || !u.targetEnt.alive) {
        u.targetEnt = findNearestTarget(u, 'player', 9999);
      }
      if (u.targetEnt) {
        var d = distance2D(u.mesh.position, u.targetEnt.mesh.position);
        var preferredRange = 7;
        if (d < preferredRange - 1) {
          var dx = u.mesh.position.x - u.targetEnt.mesh.position.x;
          var dz = u.mesh.position.z - u.targetEnt.mesh.position.z;
          var dist = Math.hypot(dx, dz);
          if (dist > 0.1) {
            u.targetPos = new THREE.Vector3(
              u.mesh.position.x + (dx/dist) * 3,
              0,
              u.mesh.position.z + (dz/dist) * 3
            );
            u.targetEnt = null;
          }
        }
      }
      break;

    case 'tank':
      if (!u.targetEnt || !u.targetEnt.alive) {
        var buildings = entities.buildings.filter(function(b) { return b.alive && b.side === 'player'; });
        if (buildings.length > 0 && Math.random() < 0.7) {
          u.targetEnt = buildings.reduce(function(a, b) {
            return distance2D(u.mesh.position, a.mesh.position) < distance2D(u.mesh.position, b.mesh.position) ? a : b;
          });
        } else {
          u.targetEnt = findNearestTarget(u, 'player', 9999);
        }
      }
      break;

    case 'boss':
      if (!u.targetEnt || !u.targetEnt.alive || u.aiTimer <= 0) {
        u.targetEnt = findWeakestTarget(u, 'player');
        u.aiTimer = 3 + Math.random() * 2;
      }
      if (!u.summonTimer) u.summonTimer = 10;
      u.summonTimer -= dt;
      if (u.summonTimer <= 0) {
        u.summonTimer = 10 + Math.random() * 5;
        for (var i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
          var angle = Math.random() * Math.PI * 2;
          var r = 3 + Math.random() * 2;
          var x = u.mesh.position.x + Math.cos(angle) * r;
          var z = u.mesh.position.z + Math.sin(angle) * r;
          var minion = spawnUnit('slime', x, z, 'enemy');
          minion.hp = minion.maxHp = 50 + state.wave * 5;
          minion.damage = 6 + Math.floor(state.wave * 0.5);
          minion.reward = 5 + Math.floor(state.wave * 0.5);
          minion.aiType = 'swarm';
          createSpawnEffect(new THREE.Vector3(x, 0, z), 0xff00ff);
        }
        spawnFloatingText(u.mesh.position, '🐲 Призыв!', '#ff00ff');
      }
      break;

    default:
      if (!u.targetEnt || !u.targetEnt.alive) {
        u.targetEnt = findNearestTarget(u, 'player', 9999) || getHQ();
      }
  }

  if (!u.targetEnt) u.targetPos = new THREE.Vector3(0,0,0);
}

function avoidObstacles(pos, nx, nz, radius) {
  var avoidX = nx, avoidZ = nz;
  var minDist = 999;
  var closestObs = null;

  var allObs = entities.obstacles.slice();
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (b.alive && b.side === 'player') {
      allObs.push({ x: b.mesh.position.x, z: b.mesh.position.z, radius: b.radius + 1 });
    }
  }
  for (var i = 0; i < entities.walls.length; i++) {
    var w = entities.walls[i];
    if (w.alive) {
      allObs.push({ x: w.mesh.position.x, z: w.mesh.position.z, radius: w.radius + 0.5 });
    }
  }

  for (var i = 0; i < allObs.length; i++) {
    var obs = allObs[i];
    var dx = obs.x - pos.x;
    var dz = obs.z - pos.z;
    var dist = Math.hypot(dx, dz);
    var minDistReq = obs.radius + radius + 0.5;

    if (dist < minDistReq && dist < minDist) {
      minDist = dist;
      closestObs = obs;
    }
  }

  if (closestObs) {
    var dx = closestObs.x - pos.x;
    var dz = closestObs.z - pos.z;
    var dist = Math.hypot(dx, dz);
    
    var perpX = -dz / dist;
    var perpZ = dx / dist;

    var dot = nx * perpX + nz * perpZ;
    var sign = dot > 0 ? 1 : -1;

    var avoidStrength = Math.max(0, 1 - dist / (closestObs.radius + radius + 2));
    avoidX = nx + sign * perpX * avoidStrength * 2;
    avoidZ = nz + sign * perpZ * avoidStrength * 2;

    var len = Math.hypot(avoidX, avoidZ);
    if (len > 0.001) {
      avoidX /= len;
      avoidZ /= len;
    }
  }

  return { x: avoidX, z: avoidZ };
}

function findWeakestTarget(ent, targetSide) {
  var pos = ent.mesh.position;
  var best = null, bestHp = Infinity;
  var targets = targetSide === 'enemy' ? entities.enemies : entities.units.concat(entities.buildings);
  for (var i = 0; i < targets.length; i++) {
    var t = targets[i];
    if (!t.alive || t.dying || t.side !== targetSide) continue;
    if (t.hp < bestHp) {
      bestHp = t.hp;
      best = t;
    }
  }
  return best;
}

function findNearestTarget(ent, targetSide, range) {
  var pos = ent.mesh.position;
  var best = null, bd = range;
  var targets = targetSide === 'enemy' ? entities.enemies : entities.units.concat(entities.buildings);
  for (var i = 0; i < targets.length; i++) {
    var t = targets[i];
    if (!t.alive || t.dying || t.side !== targetSide) continue;
    var d = distance2D(pos, t.mesh.position);
    if (d <= bd) { bd = d; best = t; }
  }
  return best;
}

function findNearestEnemyAround(pos, range) {
  var best = null, bd = range;
  for (var i = 0; i < entities.enemies.length; i++) {
    var e = entities.enemies[i];
    if (!e.alive || e.dying) continue;
    var d = distance2D(pos, e.mesh.position);
    if (d <= bd) { bd = d; best = e; }
  }
  return best;
}

function getHQ() {
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (b.side === 'player' && b.type === 'hq' && b.alive) return b;
  }
  return null;
}

function playerUnitAI(u) {
  if (u.targetEnt) return;
  var aggro = u.def.range > 5 ? 14 : 10;
  var searchRange = u.targetPos ? aggro * 0.55 : aggro;
  var t = findNearestTarget(u, 'enemy', searchRange);
  if (t) u.targetEnt = t;
}

function handleWorkerTask(u, dt) {
  if (u.currentTask === 'build' && u.buildTarget) {
    var site = u.buildTarget;
    if (!site.alive) { u.buildTarget = null; u.currentTask = null; return false; }
    var d = distance2D(u.mesh.position, site.pos);
    if (d > 2.0) {
      var dx = site.pos.x - u.mesh.position.x;
      var dz = site.pos.z - u.mesh.position.z;
      var dist = Math.hypot(dx, dz);
      var step = Math.min(dist, u.def.speed * u.speedFactor * dt);
      u.mesh.position.x += (dx/dist) * step;
      u.mesh.position.z += (dz/dist) * step;
      u.mesh.rotation.y = lerpAngle(u.mesh.rotation.y, Math.atan2(dx, dz), dt * 8);
      return true;
    } else {
      u.building = true;
      u.anim += dt * 2;
      return true;
    }
  }
  if (u.currentTask === 'repair' && u.repairTarget) {
    var b = u.repairTarget;
    if (!b.alive || b.hp >= b.maxHp) { u.repairTarget = null; u.currentTask = null; return false; }
    var d = distance2D(u.mesh.position, b.mesh.position);
    if (d > b.radius + 1.0) {
      var dx = b.mesh.position.x - u.mesh.position.x;
      var dz = b.mesh.position.z - u.mesh.position.z;
      var dist = Math.hypot(dx, dz);
      var step = Math.min(dist, u.def.speed * u.speedFactor * dt);
      u.mesh.position.x += (dx/dist) * step;
      u.mesh.position.z += (dz/dist) * step;
      u.mesh.rotation.y = lerpAngle(u.mesh.rotation.y, Math.atan2(dx, dz), dt * 8);
      return true;
    } else {
      u.building = true;
      u.anim += dt * 2;
      b.hp = Math.min(b.maxHp, b.hp + u.def.repairRate * dt);
      b.flash = 0.05;
      if (Math.random() < dt * 2) createEffect(b.mesh.position.clone().setY(1.5), 0x7CFC00, 0.5, 0.3);
      return true;
    }
  }
  return false;
}

function separateUnits(dt) {
  var all = [];
  for (var i = 0; i < entities.units.length; i++) if (entities.units[i].alive && !entities.units[i].dying) all.push(entities.units[i]);
  for (var i = 0; i < entities.enemies.length; i++) if (entities.enemies[i].alive && !entities.enemies[i].dying) all.push(entities.enemies[i]);
  for (var i = 0; i < all.length; i++) {
    for (var j = i + 1; j < all.length; j++) {
      var a = all[i], b = all[j];
      var dx = b.mesh.position.x - a.mesh.position.x;
      var dz = b.mesh.position.z - a.mesh.position.z;
      var d = Math.hypot(dx, dz);
      var min = a.radius + b.radius;
      if (d > 0.001 && d < min) {
        var push = (min - d) * 0.5;
        var nx = dx / d, nz = dz / d;
        a.mesh.position.x -= nx * push;
        a.mesh.position.z -= nz * push;
        b.mesh.position.x += nx * push;
        b.mesh.position.z += nz * push;
      }
    }
  }
}