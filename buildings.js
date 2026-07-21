'use strict';

function spawnBuilding(type, x, z, side) {
  var def = B[type];
  var mesh = createBuildingMesh(type, side);
  mesh.position.set(x, 0, z);
  scene.add(mesh);
  var ent = createEntity('building', type, side, def);
  ent.mesh = mesh;
  mesh.userData.entity = ent;
  entities.buildings.push(ent);
  if (side === 'player') recalcResources();
  createEffect(new THREE.Vector3(x, 0, z), def.color, 1.5, 0.35);
  return ent;
}

function canPlaceBuilding(type, x, z) {
  if (Math.abs(x) > MAP || Math.abs(z) > MAP) return false;
  if (state.gold < B[type].cost) return false;
  var rad = B[type].radius;
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (!b.alive) continue;
    var d = Math.hypot(b.mesh.position.x - x, b.mesh.position.z - z);
    if (d < b.radius + rad + 0.7) return false;
  }
  for (var i = 0; i < entities.buildSites.length; i++) {
    var s = entities.buildSites[i];
    if (!s.alive) continue;
    var d = Math.hypot(s.pos.x - x, s.pos.z - z);
    if (d < B[s.type].radius + rad + 0.7) return false;
  }
  return true;
}

function startBuild(type) {
  if (state.gameOver) return;
  if (type === 'wall') {
    wallMode = true;
    wallStart = null;
    buildType = 'wall';
    msg('🧱 Режим стены: ЛКМ — начало, ЛКМ — конец, ПКМ — отмена');
    document.getElementById('wallPreview').style.display = 'block';
    document.getElementById('wallPreview').innerText = 'Стена: выберите начальную точку';
    return;
  }
  if (state.gold < B[type].cost) { msg('Недостаточно золота 🪙'); return; }
  buildType = type;
  if (ghost) scene.remove(ghost);
  ghost = createBuildingMesh(type, 'player');
  ghost.traverse(function(o) {
    if (o.isMesh) {
      o.material = o.material.clone();
      o.material.transparent = true;
      o.material.opacity = 0.45;
      o.material.depthWrite = false;
    }
    if (o.isSprite) o.material.opacity = 0.45;
  });
  scene.add(ghost);
  msg(B[type].icon + ' ' + B[type].name + ': ЛКМ — поставить, ПКМ — отмена', 1600);
}

function stopBuild() {
  if (ghost) { scene.remove(ghost); ghost = null; }
  buildType = null;
  builderUnit = null;
  wallMode = false;
  wallStart = null;
  if (wallPreviewLine) { scene.remove(wallPreviewLine); wallPreviewLine = null; }
  document.getElementById('wallPreview').style.display = 'none';
}

function updateGhost(e) {
  if (wallMode) {
    updateWallPreview(e);
    return;
  }
  var p = pickGround(e);
  if (!p) return;
  p.x = THREE.MathUtils.clamp(p.x, -MAP, MAP);
  p.z = THREE.MathUtils.clamp(p.z, -MAP, MAP);
  ghost.position.set(p.x, 0, p.z);
  var valid = canPlaceBuilding(buildType, p.x, p.z);
  ghost.traverse(function(o) {
    if (o.isMesh && o.material && o.material.color) o.material.color.set(valid ? 0x33ff88 : 0xff3355);
  });
}

function updateWallPreview(e) {
  var p = pickGround(e);
  if (!p || !wallStart) return;
  p.x = THREE.MathUtils.clamp(p.x, -MAP, MAP);
  p.z = THREE.MathUtils.clamp(p.z, -MAP, MAP);
  
  if (wallPreviewLine) scene.remove(wallPreviewLine);
  
  var dx = p.x - wallStart.x;
  var dz = p.z - wallStart.z;
  var dist = Math.hypot(dx, dz);
  var segments = Math.max(1, Math.floor(dist / 1.0));
  var cost = segments * B.wall.cost;
  var valid = state.gold >= cost;
  
  var points = [];
  for (var i = 0; i <= segments; i++) {
    var t = i / segments;
    points.push(new THREE.Vector3(
      wallStart.x + dx * t,
      0.5,
      wallStart.z + dz * t
    ));
  }
  var geo = new THREE.BufferGeometry().setFromPoints(points);
  var matLine = new THREE.LineBasicMaterial({ 
    color: valid ? 0x33ff88 : 0xff3355,
    linewidth: 3
  });
  wallPreviewLine = new THREE.Line(geo, matLine);
  scene.add(wallPreviewLine);
  
  document.getElementById('wallPreview').innerText = 
    '🧱 Стена: ' + segments + ' сегм. | 🪙' + cost + ' | ЛКМ — подтвердить';
}

function tryPlaceBuild(e) {
  if (wallMode) {
    tryPlaceWall(e);
    return;
  }
  var p = pickGround(e);
  if (!p) return;
  p.x = THREE.MathUtils.clamp(p.x, -MAP, MAP);
  p.z = THREE.MathUtils.clamp(p.z, -MAP, MAP);
  if (!canPlaceBuilding(buildType, p.x, p.z)) { msg('Здесь нельзя построить'); return; }
  
  var type = buildType; // <-- СОХРАНЯЕМ тип до сброса
  
  var site = {
    id: ++idCounter, type: type,
    pos: { x: p.x, z: p.z },
    progress: 0, buildTime: builderUnit.def.buildTime,
    alive: true, builder: builderUnit,
    ghostMesh: ghost.clone()
  };
  site.ghostMesh.traverse(function(o) {
    if (o.isMesh && o.material) {
      o.material = o.material.clone();
      o.material.opacity = 0.3;
    }
  });
  scene.add(site.ghostMesh);
  entities.buildSites.push(site);
  builderUnit.currentTask = 'build';
  builderUnit.buildTarget = site;
  builderUnit.targetPos = null;
  builderUnit.targetEnt = null;
  state.gold -= B[type].cost;
  stopBuild();
  updateTop();
  updateBuildPanel();
  msg('👷 Рабочий идёт строить ' + B[type].name);
}
function tryPlaceWall(e) {
  var p = pickGround(e);
  if (!p) return;
  p.x = THREE.MathUtils.clamp(p.x, -MAP, MAP);
  p.z = THREE.MathUtils.clamp(p.z, -MAP, MAP);
  
  if (!wallStart) {
    wallStart = { x: p.x, z: p.z };
    msg('🧱 Начало стены установлено. ЛКМ — конец, ПКМ — отмена');
    document.getElementById('wallPreview').innerText = 'Стена: выберите конечную точку';
    return;
  }
  
  var dx = p.x - wallStart.x;
  var dz = p.z - wallStart.z;
  var dist = Math.hypot(dx, dz);
  var segments = Math.max(1, Math.floor(dist / 1.0));
  var totalCost = segments * B.wall.cost;
  
  if (state.gold < totalCost) { msg('Недостаточно золота! Нужно ' + totalCost + '🪙'); return; }
  
  var wallSegments = [];
  for (var i = 0; i <= segments; i++) {
    var t = i / segments;
    wallSegments.push({
      x: wallStart.x + dx * t,
      z: wallStart.z + dz * t
    });
  }
  
  var site = {
    id: ++idCounter, type: 'wall',
    pos: { x: wallStart.x, z: wallStart.z },
    wallSegments: wallSegments,
    progress: 0, buildTime: builderUnit.def.buildTime * (1 + segments * 0.1),
    alive: true, builder: builderUnit
  };
  entities.buildSites.push(site);
  builderUnit.currentTask = 'build';
  builderUnit.buildTarget = site;
  builderUnit.targetPos = null;
  builderUnit.targetEnt = null;
  state.gold -= totalCost;
  
  if (wallPreviewLine) { scene.remove(wallPreviewLine); wallPreviewLine = null; }
  wallMode = false;
  wallStart = null;
  buildType = null;
  builderUnit = null;
  document.getElementById('wallPreview').style.display = 'none';
  
  updateTop();
  updateBuildPanel();
  msg('👷 Строим стену из ' + segments + ' сегментов за ' + totalCost + '🪙');
}

function updateBuildSites(dt) {
  for (var i = 0; i < entities.buildSites.length; i++) {
    var site = entities.buildSites[i];
    if (!site.alive) continue;
    site.progress += dt;
    if (site.progress >= site.buildTime) completeBuild(site);
  }
  entities.buildSites = entities.buildSites.filter(function(s) { return s.alive; });
}

function completeBuild(site) {
  site.alive = false;
  if (site.ghostMesh) scene.remove(site.ghostMesh);
  
  if (site.type === 'wall') {
    var segs = site.wallSegments || [];
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      var b = spawnBuilding('wall', seg.x, seg.z, 'player');
      b.isWall = true;
      entities.walls.push(b);
      createEffect(new THREE.Vector3(seg.x, 0, seg.z), 0x7CFC00, 1.0, 0.3);
    }
  } else {
    var b = spawnBuilding(site.type, site.pos.x, site.pos.z, 'player');
    createEffect(new THREE.Vector3(site.pos.x, 0, site.pos.z), 0x7CFC00, 2.0, 0.5);
  }
  
  var pos = site.pos || new THREE.Vector3((site.wallSegments || [])[0].x, 0, (site.wallSegments || [])[0].z);
  spawnFloatingText(pos, '✅ Готово', '#22c55e');
  if (site.builder && site.builder.alive) {
    site.builder.building = null;
    site.builder.currentTask = null;
  }
}

function updateBuildings(dt) {
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (!b.alive || b.dying) continue;
    b.anim += dt;
    if (b.flash > 0) b.flash -= dt;
    animateBuilding(b, dt);
    if (b.side === 'player' && b.type === 'guard') {
      b.attackTimer = (b.attackTimer || 0) - dt;
      if (b.attackTimer <= 0) {
        var range = B.guard.attack.range + state.guardLevel * 1.3;
        var target = findNearestEnemyAround(b.mesh.position, range);
        if (target) {
          b.attackTimer = B.guard.attack.cooldown * Math.pow(0.97, state.guardLevel);
          var damage = B.guard.attack.damage * (1 + state.guardLevel * 0.28);
          spawnTowerProjectile(b, target, damage);
          b.attackAnim = 0.12;
        }
      }
    }
  }
}

function recalcResources() {
  var max = 10 + state.energyLevel * 6;
  var regen = 1 + state.energyLevel * 0.8;
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (b.alive && b.side === 'player' && b.type === 'generator') {
      max += 12; regen += 3;
    }
  }
  state.maxEnergy = max;
  state.energyRegen = regen;
  if (state.energy > state.maxEnergy) state.energy = state.maxEnergy;
}