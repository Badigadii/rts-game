'use strict';

function bindInput() {
  renderer.domElement.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  renderer.domElement.addEventListener('contextmenu', function(e) { e.preventDefault(); });
  renderer.domElement.addEventListener('wheel', onWheel, { passive:false });
  minimapCanvas.addEventListener('mousedown', onMinimapDown);
  minimapCanvas.addEventListener('mousemove', onMinimapMove);
  minimapCanvas.addEventListener('mouseup', onMinimapUp);
  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDown);
  document.getElementById('startWave').onclick = startWave;
  document.getElementById('restart').onclick = function() { location.reload(); };
}

function onMouseDown(e) {
  if (e.target !== renderer.domElement || state.gameOver) return;
  drag.active = true;
  drag.button = e.button;
  drag.startX = e.clientX; drag.startY = e.clientY;
  drag.currentX = e.clientX; drag.currentY = e.clientY;
  drag.lastX = e.clientX; drag.lastY = e.clientY;
  drag.moved = false;
  if (e.button === 1) e.preventDefault();
  if (e.button === 0 && !buildType) selStart = { x: e.clientX, y: e.clientY };
}

function onMouseMove(e) {
  if (buildType && ghost) updateGhost(e);
  if (!drag.active) return;
  drag.currentX = e.clientX; drag.currentY = e.clientY;
  var dxTotal = drag.currentX - drag.startX;
  var dyTotal = drag.currentY - drag.startY;
  if (Math.abs(dxTotal) + Math.abs(dyTotal) > 5) drag.moved = true;
  if (drag.button === 1) {
    var dx = e.clientX - drag.lastX;
    var dy = e.clientY - drag.lastY;
    cam.theta -= dx * 0.005;
    cam.phi = THREE.MathUtils.clamp(cam.phi - dy * 0.005, 0.35, 1.35);
    drag.lastX = e.clientX; drag.lastY = e.clientY;
    updateCamera();
  } else if (drag.button === 0 && !buildType && selStart) {
    updateSelBox(e);
  }
}

function onMouseUp(e) {
  if (!drag.active) return;
  var moved = drag.moved;
  var button = drag.button;
  drag.active = false; drag.button = -1;
  if (button === 0) {
    if (buildType) { if (!moved) tryPlaceBuild(e); return; }
    if (moved) { selectInRect(getRect(), e.shiftKey); hideSelBox(); }
    else leftClick(e);
  } else if (button === 2) {
    if (buildType) { stopBuild(); msg('Строительство отменено'); }
    else if (!moved) rightClick(e);
  }
}

function onWheel(e) {
  e.preventDefault();
  cam.dist = THREE.MathUtils.clamp(cam.dist + e.deltaY * 0.05, 22, 140);
  updateCamera();
}

function onKeyDown(e) {
  if (e.key === 'Escape') {
    if (buildType) { stopBuild(); msg('Строительство отменено'); }
    else if (hero && hero.pendingSkill) { hero.pendingSkill = null; msg('Скилл отменён'); }
    else clearSelection();
  }
  if (hero && !state.gameOver) {
    if (e.key === 'q' || e.key === 'Q') { e.preventDefault(); activateSkill('q'); }
    if (e.key === 'w' || e.key === 'W') { e.preventDefault(); activateSkill('w'); }
    if (e.key === 'e' || e.key === 'E') { e.preventDefault(); activateSkill('e'); }
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); activateSkill('r'); }
  }
}

function onResize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  resizeFog();
}

function resizeFog() {
  fogCanvas.width = innerWidth;
  fogCanvas.height = innerHeight;
}

function leftClick(e) {
  if (hero && hero.pendingSkill) {
    var target = null;
    if (hero.pendingSkill === 'q') {
      target = pickEnemyAt(e);
      if (!target) { msg('⚡ Нужно выбрать врага!'); return; }
    } else if (hero.pendingSkill === 'w') {
      target = pickPlayerEntity(e);
      if (!target) { msg('💚 Нужно выбрать союзника!'); return; }
    }
    useSkillOnTarget(target);
    return;
  }
  var ent = pickPlayerEntity(e);
  if (ent) selectEntity(ent, e.shiftKey);
  else if (!e.shiftKey) clearSelection();
}

function rightClick(e) {
  var point = pickGround(e);
  if (!point) return;
  var enemy = pickEnemyAt(e);
  var units = selected.filter(function(s) { return s.kind === 'unit' && s.side === 'player' && s.alive; });
  var workers = units.filter(function(u) { return u.type === 'worker'; });
  var fighters = units.filter(function(u) { return u.type !== 'worker'; });
  if (enemy) {
    fighters.forEach(function(u) { u.targetEnt = enemy; u.targetPos = null; });
    createMoveMarker(enemy.mesh.position, 0xff3355);
    return;
  }
  var building = pickBuildingAt(e);
  if (building && workers.length > 0 && building.hp < building.maxHp) {
    workers.forEach(function(w) {
      w.currentTask = 'repair';
      w.repairTarget = building;
      w.targetPos = null;
      w.targetEnt = null;
    });
    msg('🔧 Рабочие чинят ' + B[building.type].name);
    createMoveMarker(building.mesh.position, 0x7CFC00);
    return;
  }
  if (fighters.length) moveUnitsToPoint(fighters, point);
  if (workers.length) {
    workers.forEach(function(w) {
      w.targetPos = point.clone();
      w.targetEnt = null;
      w.currentTask = null;
      w.buildTarget = null;
      w.repairTarget = null;
    });
  }
  createMoveMarker(point, 0x7cfc00);
}

function moveUnitsToPoint(units, point) {
  var n = units.length;
  var cols = Math.ceil(Math.sqrt(n));
  units.forEach(function(u, i) {
    var cx = i % cols;
    var cy = Math.floor(i / cols);
    var ox = (cx - (cols-1)/2) * 1.7;
    var oz = (cy - (cols-1)/2) * 1.7;
    u.targetPos = new THREE.Vector3(point.x + ox, 0, point.z + oz);
    u.targetEnt = null;
  });
  createMoveMarker(point, 0x7cfc00);
}

function pickGround(e) {
  setMouse(e);
  raycaster.setFromCamera(mouse, camera);
  var hits = raycaster.intersectObject(ground);
  return hits.length ? hits[0].point.clone() : null;
}

function pickPlayerEntity(e) {
  setMouse(e);
  raycaster.setFromCamera(mouse, camera);
  var objs = [];
  for (var i = 0; i < entities.units.length; i++) {
    var e = entities.units[i];
    if (e.alive && !e.dying && e.side === 'player') objs.push(e.mesh);
  }
  for (var i = 0; i < entities.buildings.length; i++) {
    var e = entities.buildings[i];
    if (e.alive && !e.dying && e.side === 'player') objs.push(e.mesh);
  }
  var hits = raycaster.intersectObjects(objs, true);
  for (var i = 0; i < hits.length; i++) {
    var ent = getEntityFromObject(hits[i].object);
    if (ent && ent.side === 'player') return ent;
  }
  return null;
}

function pickEnemyAt(e) {
  setMouse(e);
  raycaster.setFromCamera(mouse, camera);
  var objs = [];
  for (var i = 0; i < entities.enemies.length; i++) {
    var e = entities.enemies[i];
    if (e.alive && !e.dying) objs.push(e.mesh);
  }
  var hits = raycaster.intersectObjects(objs, true);
  for (var i = 0; i < hits.length; i++) {
    var ent = getEntityFromObject(hits[i].object);
    if (ent && ent.side === 'enemy') return ent;
  }
  return null;
}

function pickBuildingAt(e) {
  setMouse(e);
  raycaster.setFromCamera(mouse, camera);
  var objs = [];
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (b.alive && !b.dying && b.side === 'player') objs.push(b.mesh);
  }
  var hits = raycaster.intersectObjects(objs, true);
  for (var i = 0; i < hits.length; i++) {
    var ent = getEntityFromObject(hits[i].object);
    if (ent && ent.side === 'player' && ent.kind === 'building') return ent;
  }
  return null;
}

function getEntityFromObject(obj) {
  while (obj) {
    if (obj.userData && obj.userData.entity) return obj.userData.entity;
    obj = obj.parent;
  }
  return null;
}

function setMouse(e) {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / innerHeight) * 2 + 1;
}

function updateSelBox(e) {
  var box = document.getElementById('selbox');
  var x = Math.min(selStart.x, e.clientX);
  var y = Math.min(selStart.y, e.clientY);
  var w = Math.abs(e.clientX - selStart.x);
  var h = Math.abs(e.clientY - selStart.y);
  box.style.display = 'block';
  box.style.left = x + 'px'; box.style.top = y + 'px';
  box.style.width = w + 'px'; box.style.height = h + 'px';
}

function hideSelBox() { document.getElementById('selbox').style.display = 'none'; }

function getRect() {
  var x = Math.min(drag.startX, drag.currentX);
  var y = Math.min(drag.startY, drag.currentY);
  var w = Math.abs(drag.currentX - drag.startX);
  var h = Math.abs(drag.currentY - drag.startY);
  return { x: x, y: y, w: w, h: h };
}

function selectInRect(rect, additive) {
  if (!additive) clearSelectionNoUpdate();
  var any = false;
  for (var i = 0; i < entities.units.length; i++) {
    var u = entities.units[i];
    if (!u.alive || u.side !== 'player') continue;
    var s = toScreen(u.mesh.position);
    if (s.x >= rect.x && s.x <= rect.x + rect.w && s.y >= rect.y && s.y <= rect.y + rect.h) {
      selectEntity(u, true, false);
      any = true;
    }
  }
  if (!any && !additive) clearSelectionNoUpdate();
  updateActions();
  updateBuildPanel();
}

var minimapDragging = false;

function onMinimapDown(e) { minimapDragging = true; moveCameraFromMinimap(e); }
function onMinimapMove(e) { if (minimapDragging) moveCameraFromMinimap(e); }
function onMinimapUp(e) { minimapDragging = false; }

function moveCameraFromMinimap(e) {
  var rect = minimapCanvas.getBoundingClientRect();
  var x = e.clientX - rect.left;
  var y = e.clientY - rect.top;
  var W = 200, H = 200;
  var scale = W / (MAP * 2 + 20);
  var worldX = x / scale - MAP - 10;
  var worldZ = y / scale - MAP - 10;
  cam.target.x = THREE.MathUtils.clamp(worldX, -MAP, MAP);
  cam.target.z = THREE.MathUtils.clamp(worldZ, -MAP, MAP);
  updateCamera();
}