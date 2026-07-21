'use strict';

function updateTop() {
  document.getElementById('gold').innerText = Math.floor(state.gold);
  document.getElementById('energy').innerText = Math.floor(state.energy) + '/' + state.maxEnergy;
  document.getElementById('lives').innerText = state.lives;
  document.getElementById('wave').innerText = state.wave;
  var btn = document.getElementById('startWave');
  btn.disabled = state.waveActive || state.gameOver;
  btn.innerText = state.waveActive ? '🌊 Идёт волна' : '▶️ Начать волну';
}

function updateBuildPanel() {
  var panel = document.getElementById('buildPanel');
  var cont = document.getElementById('buildButtons');
  var worker = selected.find(function(e) { return e.kind === 'unit' && e.type === 'worker' && e.alive; });
  if (!worker) { panel.style.display = 'none'; return; }
  panel.style.display = 'block';
  cont.innerHTML = '';
  ['mine', 'barracks', 'tower', 'guard', 'generator', 'wall'].forEach(function(type) {
    var def = B[type];
    var disabled = state.gold < def.cost;
    var btn = document.createElement('div');
    btn.className = 'build-btn';
    btn.innerHTML = `
      <div class="build-icon">${def.icon}</div>
      <div class="build-name">${def.name}</div>
      <div class="build-cost">🪙 ${def.cost}</div>
    `;
    if (disabled) btn.style.opacity = '0.5';
    btn.onclick = function() {
      builderUnit = worker;
      startBuild(type);
    };
    cont.appendChild(btn);
  });
}

function updateActions() {
  var panel = document.getElementById('actions');
  var title = document.getElementById('actionTitle');
  var cont = document.getElementById('actionButtons');
  if (!panel) return;
  var playerSel = selected.filter(function(e) { return e.side === 'player' && e.alive; });
  if (playerSel.length === 0) { panel.style.display = 'none'; cont.innerHTML = ''; return; }
  panel.style.display = 'block'; cont.innerHTML = '';
  if (playerSel.length === 1) {
    var ent = playerSel[0];
    if (ent.kind === 'building') {
      var def = B[ent.type];
      title.innerHTML = def.icon + ' ' + def.name;
      addBuildingActions(ent, cont);
    } else {
      var def = ent.def;
      title.innerHTML = def.icon + ' ' + def.name;
      if (ent.type === 'worker') {
        cont.appendChild(actionButton('🔧 Чинить ближайшее здание', function() {
          var damaged = null;
          for (var i = 0; i < entities.buildings.length; i++) {
            var b = entities.buildings[i];
            if (b.alive && b.side === 'player' && b.hp < b.maxHp) { damaged = b; break; }
          }
          if (damaged) { ent.currentTask = 'repair'; ent.repairTarget = damaged; msg('🔧 Иду чинить'); }
          else msg('Нет повреждённых зданий');
        }, false));
      }
      cont.appendChild(actionButton('⛔ Стоп', function() {
        ent.targetPos = null; ent.targetEnt = null;
        ent.currentTask = null; ent.buildTarget = null; ent.repairTarget = null;
      }, false));
    }
  } else {
    var units = playerSel.filter(function(e) { return e.kind === 'unit'; });
    title.innerHTML = units.length ? '🎖️ Отряд: ' + units.length : 'Выбрано: ' + playerSel.length;
    if (units.length) {
      cont.appendChild(actionButton('⛔ Стоп', function() {
        units.forEach(function(u) {
          u.targetPos = null; u.targetEnt = null;
          u.currentTask = null; u.buildTarget = null; u.repairTarget = null;
        });
        msg('Отряд остановлен');
      }, false));
      cont.appendChild(actionButton('🎯 Атаковать ближайших', function() {
        units.forEach(function(u) { u.targetEnt = findNearestTarget(u, 'enemy', 1200); });
        msg('Атака!');
      }, false));
    }
  }
}

function addBuildingActions(b, cont) {
  if (b.type === 'hq') {
    cont.appendChild(upgradeButton('🛡️ Броня', 'armorLevel', 80, 10, 2 + state.armorLevel, null));
    cont.appendChild(upgradeButton('⛏️ Добыча', 'miningLevel', 70, 10, 2 + state.miningLevel, null));
    cont.appendChild(actionButton('❤️ Ремонт штаба', function() { repairBuilding(b); }, !canAfford(60, 0) || b.hp >= b.maxHp, '🪙60'));
    cont.appendChild(trainButton('worker', b));
  }
  if (b.type === 'barracks') {
    cont.appendChild(trainButton('soldier', b));
    cont.appendChild(trainButton('archer', b));
    cont.appendChild(trainButton('knight', b));
    cont.appendChild(upgradeButton('⚔️ Атака', 'attackLevel', 90, 10, 2 + state.attackLevel, null));
  }
  if (b.type === 'tower') {
    cont.appendChild(trainButton('mage', b));
    cont.appendChild(upgradeButton('✨ Магия', 'magicLevel', 110, 10, 3 + state.magicLevel, null));
    cont.appendChild(upgradeButton('⚡ Энергия', 'energyLevel', 70, 10, 2 + state.energyLevel, recalcResources));
  }
  if (b.type === 'mine') cont.appendChild(upgradeButton('⛏️ Добыча', 'miningLevel', 70, 10, 2 + state.miningLevel, null));
  if (b.type === 'generator') cont.appendChild(upgradeButton('⚡ Энергия', 'energyLevel', 70, 10, 2 + state.energyLevel, recalcResources));
  if (b.type === 'guard') cont.appendChild(upgradeButton('🗼 Урон/дальность', 'guardLevel', 80, 10, 2 + state.guardLevel, null));
  cont.appendChild(actionButton('🧨 Снести здание', function() { sellBuilding(b); }, b.type === 'hq', 'возврат 40%'));
}

function actionButton(html, onClick, disabled, cost) {
  var btn = document.createElement('div');
  btn.className = 'action-btn';
  btn.innerHTML = '<span>' + html + '</span>' + (cost ? '<span class="action-cost">' + cost + '</span>' : '');
  if (disabled) btn.style.opacity = '0.4';
  btn.onclick = onClick;
  return btn;
}

function trainButton(type, b) {
  var def = U[type];
  var totalCost = def.cost * trainBatch;
  var totalEnergy = def.energy * trainBatch;
  var disabled = !canAfford(totalCost, totalEnergy);
  
  var btn = document.createElement('div');
  btn.className = 'action-btn';
  btn.innerHTML = '<span>' + def.icon + ' ' + def.name + ' x' + trainBatch + '</span><span class="action-cost">🪙' + totalCost + ' ⚡' + totalEnergy + '</span>';
  if (disabled) btn.style.opacity = '0.4';
  btn.onclick = function() { trainUnitBatch(type, b, trainBatch); };
  
  if (!document.querySelector('.batch-controls')) {
    var batchDiv = document.createElement('div');
    batchDiv.className = 'batch-controls';
    batchDiv.innerHTML = `
      <button class="batch-btn ${trainBatch === 1 ? 'active' : ''}" onclick="setTrainBatch(1)">x1</button>
      <button class="batch-btn ${trainBatch === 5 ? 'active' : ''}" onclick="setTrainBatch(5)">x5</button>
      <button class="batch-btn ${trainBatch === 10 ? 'active' : ''}" onclick="setTrainBatch(10)">x10</button>
    `;
    document.getElementById('actionButtons').appendChild(batchDiv);
  }
  
  return btn;
}

window.setTrainBatch = function(n) {
  trainBatch = n;
  updateActions();
};

function trainUnitBatch(type, b, count) {
  if (state.gameOver) return;
  var def = U[type];
  var totalCost = def.cost * count;
  var totalEnergy = def.energy * count;
  
  if (!canAfford(totalCost, totalEnergy)) {
    msg('Недостаточно ресурсов');
    return;
  }
  
  var trained = 0;
  for (var i = 0; i < count; i++) {
    if (!canAfford(def.cost, def.energy)) break;
    
    state.gold -= def.cost;
    state.energy -= def.energy;
    var pos = getSpawnPos(b);
    var u = spawnUnit(type, pos.x, pos.z, 'player');
    if (b.rally) u.targetPos = b.rally.clone();
    createSpawnEffect(new THREE.Vector3(pos.x, 0, pos.z));
    trained++;
  }
  
  if (trained > 0) {
    msg(def.icon + ' Нанято ' + trained + ' ' + def.name + (trained > 1 ? 'ов' : '') + '!');
    updateTop();
    updateActions();
  }
}

function upgradeButton(label, key, base, max, energy, after) {
  var level = state[key];
  var cost = upgradeCost(base, level);
  var disabled = level >= max || !canAfford(cost, energy);
  var text = level >= max ? 'МАКС' : '🪙' + cost + ' ⚡' + energy;
  return actionButton(
    label + ' <span style="opacity:0.7">ур.' + level + '</span>',
    function() { buyUpgrade(key, base, max, energy, after); }, disabled, text
  );
}

function buyUpgrade(key, base, max, energy, after) {
  if (state.gameOver) return;
  var level = state[key];
  if (level >= max) return;
  var cost = upgradeCost(base, level);
  if (!canAfford(cost, energy)) { msg('Недостаточно ресурсов'); return; }
  state.gold -= cost; state.energy -= energy; state[key]++;
  if (after) after();
  msg('Улучшение установлено ⬆️');
  updateTop(); updateActions();
}

function repairBuilding(b) {
  if (b.hp >= b.maxHp) { msg('Здоровье полное'); return; }
  if (!canAfford(60, 0)) { msg('Недостаточно золота'); return; }
  state.gold -= 60;
  b.hp = Math.min(b.maxHp, b.hp + 500);
  msg('Отремонтировано 🔧');
  updateActions();
}

function sellBuilding(b) {
  if (b.type === 'hq') { msg('Нельзя снести Штаб'); return; }
  var refund = Math.floor(B[b.type].cost * 0.4);
  state.gold += refund;
  b.alive = false; b.dying = true; b.deathTimer = 0.25;
  recalcResources(); clearSelection();
  msg('🧨 Снесено, возврат 🪙' + refund);
}

function getSpawnPos(b) {
  var a = Math.random() * Math.PI * 2;
  var r = b.radius + 1.4;
  return { x: b.mesh.position.x + Math.cos(a) * r, z: b.mesh.position.z + Math.sin(a) * r };
}

function selectEntity(ent, additive, update) {
  if (update === undefined) update = true;
  if (!ent || ent.side !== 'player' || !ent.alive) return;
  if (!additive) clearSelectionNoUpdate();
  if (!ent.selected) {
    ent.selected = true;
    selected.push(ent);
    if (ent.mesh.userData.ring) ent.mesh.userData.ring.visible = true;
  }
  if (update) { updateActions(); updateBuildPanel(); }
}

function clearSelection() { clearSelectionNoUpdate(); updateActions(); updateBuildPanel(); }

function clearSelectionNoUpdate() {
  selected.forEach(function(e) {
    e.selected = false;
    if (e.mesh && e.mesh.userData.ring) e.mesh.userData.ring.visible = false;
  });
  selected = [];
}

function updateCamera() {
  var target = cam.target, theta = cam.theta, phi = cam.phi, dist = cam.dist;
  camera.position.set(
    target.x + dist * Math.sin(phi) * Math.sin(theta),
    target.y + dist * Math.cos(phi),
    target.z + dist * Math.sin(phi) * Math.cos(theta)
  );
  camera.lookAt(target);
}