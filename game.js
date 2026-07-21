'use strict';

function init() {
  state = defaultState();
  entities = { units:[], buildings:[], enemies:[], projectiles:[], effects:[], buildSites:[], obstacles:[], walls:[] };
  selected = [];

  var gameCanvas = document.getElementById('game');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c1327);
  scene.fog = new THREE.Fog(0x0c1327, 110, 240);
  camera = new THREE.PerspectiveCamera(60, innerWidth/innerHeight, 0.1, 1000);
  renderer = new THREE.WebGLRenderer({ canvas: gameCanvas, antialias:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  raycaster = new THREE.Raycaster();

  var hemi = new THREE.HemisphereLight(0xbfd4ff, 0x244022, 0.95);
  scene.add(hemi);
  var dir = new THREE.DirectionalLight(0xffffff, 0.85);
  dir.position.set(50, 90, 30);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  var sc = dir.shadow.camera;
  sc.left = -130; sc.right = 130; sc.top = 130; sc.bottom = -130;
  sc.near = 1; sc.far = 300;
  scene.add(dir);

  var groundGeo = new THREE.PlaneGeometry(220, 220);
  var groundMat = new THREE.MeshLambertMaterial({ color:0x1d5133 });
  ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI/2;
  ground.receiveShadow = true;
  scene.add(ground);

  var grid = new THREE.GridHelper(220, 88, 0x2a7f4f, 0x183b29);
  grid.position.y = 0.02;
  scene.add(grid);

  fogCanvas = document.getElementById('fog');
  fogCtx = fogCanvas.getContext('2d');
  resizeFog();
  minimapCanvas = document.getElementById('minimap');
  minimapCtx = minimapCanvas.getContext('2d');

  addDecorations();
  createInitialBase();
  bindInput();
  updateCamera();
  updateTop();
  clock = new THREE.Clock();
  animate();
}

function createInitialBase() {
  spawnBuilding('hq', 0, 0, 'player');
  var w = spawnUnit('worker', 5, 5, 'player');
  selectEntity(w, false);
  spawnUnit('soldier', 7, 3, 'player');
  spawnHero(-5, 5);
}

function addDecorations() {
  for (var i = 0; i < 110; i++) {
    var x = (Math.random()-0.5)*200;
    var z = (Math.random()-0.5)*200;
    if (Math.hypot(x,z) < 28) continue;
    if (Math.random() < 0.58) {
      var tree = new THREE.Group();
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.4,2.2,6), mat(0x6d4c41));
      trunk.position.y = 1.1;
      var crown = new THREE.Mesh(new THREE.ConeGeometry(1.45,3.4,7), mat(0x1e7d3c));
      crown.position.y = 3.5;
      tree.add(trunk, crown);
      tree.position.set(x,0,z);
      tree.rotation.y = Math.random()*Math.PI*2;
      tree.traverse(function(o) { if (o.isMesh) o.castShadow = true; });
      scene.add(tree);
      entities.obstacles.push({ x: x, z: z, radius: 1.5 });
    } else {
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(Math.random()*0.75+0.35), mat(0x6b7280));
      rock.position.set(x,0.3,z);
      rock.rotation.set(Math.random(),Math.random(),Math.random());
      rock.castShadow = true;
      scene.add(rock);
      entities.obstacles.push({ x: x, z: z, radius: rock.geometry.parameters.radius + 0.5 });
    }
  }
}

function animate() {
  requestAnimationFrame(animate);
  var dt = Math.min(clock.getDelta(), 0.05);
  if (!state.gameOver) {
    state.time += dt;
    updateResources(dt);
    updateSpawner(dt);
    updateBuildSites(dt);
    updateUnits(dt);
    updateBuildings(dt);
    separateUnits(dt);
    updateProjectiles(dt);
    updateEffects(dt);
    updateFloatingTexts(dt);
    updateHero(dt);
    cleanupDead(dt);
    uiTimer -= dt;
    if (uiTimer <= 0) {
      updateTop();
      updateBuildPanel();
      var actions = document.getElementById('actions');
      if (actions.style.display !== 'none') updateActions();
      uiTimer = 0.2;
    }
    if (msgTimer > 0) {
      msgTimer -= dt;
      if (msgTimer <= 0) document.getElementById('msg').style.display = 'none';
    }
  }
  renderer.render(scene, camera);
  drawFog();
  drawMinimap();
}

function updateResources(dt) {
  var hq = getHQ();
  var income = hq ? 2 : 0;
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (b.alive && b.side === 'player' && b.type === 'mine') {
      income += 8 * (1 + state.miningLevel * 0.35);
    }
  }
  state.gold += income * dt;
  state.energy = Math.min(state.maxEnergy, state.energy + state.energyRegen * dt);
}

function updateSpawner(dt) {
  if (!state.waveActive) return;
  if (state.enemiesToSpawn.length) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      var type = state.enemiesToSpawn.shift();
      spawnEnemy(type);
      state.spawnTimer = Math.max(0.35, 1.15 - state.wave * 0.03);
    }
  } else if (entities.enemies.filter(function(e) { return e.alive; }).length === 0) {
    endWave();
  }
}

function startWave() {
  if (state.waveActive || state.gameOver) return;
  state.waveActive = true;
  state.enemiesToSpawn = generateWave(state.wave);
  state.spawnTimer = 0.2;
  msg('🌊 Волна ' + state.wave + ' приближается!', 1600);
  updateTop();
}

function generateWave(w) {
  var list = [];
  var count = Math.floor(4 + w * 1.8);
  for (var i = 0; i < count; i++) list.push(pickEnemyType(w));
  if (w % 5 === 0) list.push('boss');
  return list;
}

function pickEnemyType(w) {
  var r = Math.random() * 100;
  if (w >= 6 && r < 10) return 'golem';
  if (w >= 4 && r < 28) return 'sarcher';
  if (w >= 3 && r < 48) return 'bandit';
  if (w >= 2 && r < 70) return 'wolf';
  return 'slime';
}

function spawnEnemy(type) {
  var base = E[type];
  var angle = Math.random() * Math.PI * 2;
  var r = MAP + 10;
  var x = Math.cos(angle) * r;
  var z = Math.sin(angle) * r;
  x = THREE.MathUtils.clamp(x, -MAP-12, MAP+12);
  z = THREE.MathUtils.clamp(z, -MAP-12, MAP+12);

  var ent = spawnUnit(type, x, z, 'enemy');
  var w = state.wave;
  var hpScale = 1 + (w-1) * 0.27 + (type === 'boss' ? w * 0.22 : 0);
  ent.hp = ent.maxHp = Math.round(base.hp * hpScale);
  ent.damage = Math.round(base.damage * (1 + (w-1) * 0.13));
  ent.speed = base.speed * (1 + Math.min(0.32, (w-1) * 0.013));
  ent.reward = (base.reward || 6) + w * 2;
  ent.aiType = base.ai || 'basic';
  ent.aiState = 'approach';
  ent.aiTimer = 0;
  ent.aiTarget = null;
  createSpawnEffect(ent.mesh.position.clone(), 0xff5555);
  return ent;
}

function endWave() {
  var completed = state.wave;
  state.waveActive = false;
  var reward = 60 + completed * 35;
  state.gold += reward;
  state.energy = Math.min(state.maxEnergy, state.energy + 6 + completed);
  if (completed % 5 === 0 && state.lives < 15) state.lives++;
  msg('✅ Волна ' + completed + ' отбита! +🪙' + reward, 2200);
  state.wave++;
  if (completed >= 20) gameOver(true);
  updateTop();
}

function cleanupDead(dt) {
  var keys = ['units','enemies','buildings'];
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var arr = entities[key];
    for (var i = 0; i < arr.length; i++) {
      var ent = arr[i];
      if (!ent.alive && ent.dying) {
        ent.deathTimer -= dt;
        var s = Math.max(0.01, ent.mesh.scale.x - dt * 3.2);
        ent.mesh.scale.setScalar(s);
        ent.mesh.position.y -= dt * 1.2;
        ent.mesh.rotation.z += dt * 2;
        if (ent.deathTimer <= 0) { ent.dying = false; scene.remove(ent.mesh); }
      }
    }
    entities[key] = arr.filter(function(e) { return e.alive || e.dying; });
  }
}

// Запуск
window.addEventListener('load', init);