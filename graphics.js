'use strict';

function createBuildingMesh(type, side) {
  var def = B[type];
  var g = new THREE.Group();
  var size = def.size;
  var h = 2.4;
  if (type === 'hq') {
    h = 3.4;
    var base = new THREE.Mesh(new THREE.BoxGeometry(size, h, size), mat(def.color));
    base.position.y = h/2; g.add(base);
    var roof = new THREE.Mesh(new THREE.ConeGeometry(size*0.85, 1.6, 4), mat(0x2c3e50));
    roof.position.y = h + 0.8; roof.rotation.y = Math.PI/4; g.add(roof);
    var sxArr = [-1,1], szArr = [-1,1];
    for (var i = 0; i < sxArr.length; i++) {
      for (var j = 0; j < szArr.length; j++) {
        var sx = sxArr[i], sz = szArr[j];
        var tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.45,h+1.2,8), mat(0x2c3e50));
        tower.position.set(sx*size*0.55, (h+1.2)/2, sz*size*0.55); g.add(tower);
        var cap = new THREE.Mesh(new THREE.ConeGeometry(0.55,1,8), mat(0x3498db));
        cap.position.set(sx*size*0.55, h+1.7, sz*size*0.55); g.add(cap);
      }
    }
    var flag = makeEmojiSprite('\ud83c\udff0', 2.5);
    flag.position.y = h + 3; g.add(flag);
    g.userData.flag = flag;
  } else if (type === 'mine') {
    h = 2.0;
    var base = new THREE.Mesh(new THREE.CylinderGeometry(size*0.55, size*0.7, h, 8), mat(def.color));
    base.position.y = h/2; g.add(base);
    var roof = new THREE.Mesh(new THREE.ConeGeometry(size*0.8, 1.2, 8), mat(0xb8860b));
    roof.position.y = h + 0.6; g.add(roof);
    var gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), mat(0xffd700, { emissive:0x554400 }));
    gem.position.y = h + 1.4; g.add(gem);
    g.userData.gem = gem;
    var icon = makeEmojiSprite('\u26cf\ufe0f', 2);
    icon.position.y = h + 2.4; g.add(icon);
  } else if (type === 'barracks') {
    h = 2.4;
    var base = new THREE.Mesh(new THREE.BoxGeometry(size, h, size*0.9), mat(def.color));
    base.position.y = h/2; g.add(base);
    var roof = new THREE.Mesh(new THREE.ConeGeometry(size*0.8, 1.3, 4), mat(0x7b241c));
    roof.rotation.y = Math.PI/4; roof.position.y = h + 0.65; g.add(roof);
    var banner = makeEmojiSprite('\ud83c\udfdb\ufe0f', 2.2);
    banner.position.y = h + 2.2; g.add(banner);
    g.userData.banner = banner;
  } else if (type === 'tower') {
    h = 4.2;
    var base = new THREE.Mesh(new THREE.CylinderGeometry(size*0.42, size*0.62, h, 10), mat(def.color));
    base.position.y = h/2; g.add(base);
    var crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65), mat(0xd9a7ff, { emissive:0x7722cc }));
    crystal.position.y = h + 0.8; g.add(crystal);
    g.userData.crystal = crystal;
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 8, 24), mat(0xf1c40f, { emissive:0x443300 }));
    ring.position.y = h + 0.8; ring.rotation.x = Math.PI/2; g.add(ring);
    g.userData.magicRing = ring;
    var icon = makeEmojiSprite('\ud83d\udd2e', 2.1);
    icon.position.y = h + 2.3; g.add(icon);
  } else if (type === 'guard') {
    h = 3.4;
    var base = new THREE.Mesh(new THREE.CylinderGeometry(size*0.5, size*0.65, h, 8), mat(def.color));
    base.position.y = h/2; g.add(base);
    var top = new THREE.Mesh(new THREE.CylinderGeometry(size*0.65, size*0.65, 0.5, 8), mat(0x5d6d7e));
    top.position.y = h + 0.25; g.add(top);
    var eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), mat(0xff5555, { emissive:0x551111 }));
    eye.position.set(0, h + 0.2, size*0.45); g.add(eye);
    g.userData.eye = eye;
    var icon = makeEmojiSprite('\ud83d\uddfc', 2);
    icon.position.y = h + 2; g.add(icon);
  } else if (type === 'generator') {
    h = 1.8;
    var base = new THREE.Mesh(new THREE.BoxGeometry(size, h, size), mat(def.color));
    base.position.y = h/2; g.add(base);
    var core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), mat(0xfff36b, { emissive:0x887700 }));
    core.position.y = h + 0.8; g.add(core);
    g.userData.core = core;
    var ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 8, 24), mat(0xf7dc6f));
    ring1.position.y = h + 0.8; g.add(ring1);
    g.userData.ring1 = ring1;
    var ring2 = ring1.clone();
    ring2.rotation.x = Math.PI/2; g.add(ring2);
    g.userData.ring2 = ring2;
    var icon = makeEmojiSprite('\u26a1', 2);
    icon.position.y = h + 2.2; g.add(icon);
  } else if (type === 'wall') {
    h = 1.8;
    var base = new THREE.Mesh(new THREE.BoxGeometry(1.0, h, 0.4), mat(def.color));
    base.position.y = h/2; g.add(base);
    var top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 0.5), mat(0x4b5563));
    top.position.y = h + 0.1; g.add(top);
    var icon = makeEmojiSprite('\ud83e\uddf1', 1.5);
    icon.position.y = h + 1.2; g.add(icon);
  } else {
    var base = new THREE.Mesh(new THREE.BoxGeometry(size, 2, size), mat(def.color));
    base.position.y = 1; g.add(base);
  }
  var ring = createSelectionRing(def.radius, 0x7cfc00);
  g.add(ring);
  g.userData.ring = ring;
  g.traverse(function(o) {
    if (o.isMesh) o.castShadow = true;
    if (o.isSprite) o.raycast = function(){};
  });
  return g;
}

function createUnitMesh(type, side, def) {
  var g = new THREE.Group();
  var color = def.color;
  var r = def.radius;
  if (side === 'enemy' && type === 'slime') {
    var body = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), mat(color, { transparent:true, opacity:0.85 }));
    body.scale.y = 0.75; body.position.y = r * 0.75; g.add(body);
    g.userData.body = body;
  } else if (side === 'enemy' && type === 'wolf') {
    var body = new THREE.Mesh(new THREE.BoxGeometry(r*1.6, r*0.8, r*2.2), mat(color));
    body.position.y = r; g.add(body);
    var head = new THREE.Mesh(new THREE.ConeGeometry(r*0.5, r*1.1, 8), mat(color));
    head.rotation.x = Math.PI/2; head.position.set(0, r*1.1, r*1.4); g.add(head);
    g.userData.body = body; g.userData.head = head;
  } else if (side === 'enemy' && type === 'golem') {
    var body = new THREE.Mesh(new THREE.BoxGeometry(r*1.5, r*2, r*1.2), mat(color));
    body.position.y = r * 1.2; g.add(body);
    var head = new THREE.Mesh(new THREE.BoxGeometry(r*0.8, r*0.6, r*0.8), mat(0x95a5a6));
    head.position.y = r * 2.4; g.add(head);
    g.userData.body = body; g.userData.head = head;
  } else if (side === 'enemy' && type === 'boss') {
    var body = new THREE.Mesh(new THREE.CylinderGeometry(r*0.8, r*1.1, r*2.6, 10), mat(color, { emissive:0x220033 }));
    body.position.y = r * 1.5; g.add(body);
    var head = new THREE.Mesh(new THREE.SphereGeometry(r*0.65, 10, 10), mat(0xff66ff));
    head.position.y = r * 3.1; g.add(head);
    var wingSides = [-1,1];
    for (var i = 0; i < wingSides.length; i++) {
      var s = wingSides[i];
      var wing = new THREE.Mesh(new THREE.BoxGeometry(r*1.8, 0.1, r*1.2), mat(0x551155));
      wing.position.set(s*r*1.4, r*2.2, 0); wing.rotation.z = s * 0.5; g.add(wing);
      g.userData['wing'+s] = wing;
    }
    g.userData.body = body; g.userData.head = head;
  } else if (type === 'worker') {
    var body = new THREE.Mesh(new THREE.CylinderGeometry(r*0.5, r*0.7, 1.3, 10), mat(color));
    body.position.y = 1.1; g.add(body);
    var head = new THREE.Mesh(new THREE.SphereGeometry(r*0.45, 10, 10), mat(0xffe0bd));
    head.position.y = 2.1; g.add(head);
    var helmet = new THREE.Mesh(new THREE.SphereGeometry(r*0.5, 10, 10, 0, Math.PI*2, 0, Math.PI/2), mat(0xffd700));
    helmet.position.y = 2.25; g.add(helmet);
    var pick = new THREE.Group();
    var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), mat(0x6d4c41));
    handle.position.y = 0.75; pick.add(handle);
    var headPick = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.15, 0.15), mat(0x95a5a6));
    headPick.position.y = 1.5; pick.add(headPick);
    pick.position.set(r*0.7, 1.0, 0);
    pick.rotation.z = -0.5;
    g.add(pick);
    g.userData.body = body; g.userData.head = head; g.userData.helmet = helmet; g.userData.pick = pick;
  } else {
    var body = new THREE.Mesh(new THREE.CylinderGeometry(r*0.5, r*0.7, 1.3, 10), mat(color));
    body.position.y = 1.1; g.add(body);
    var head = new THREE.Mesh(new THREE.SphereGeometry(r*0.45, 10, 10), mat(0xffe0bd));
    head.position.y = 2.1; g.add(head);
    var weaponColor = type === 'mage' ? 0xd9a7ff : type === 'archer' ? 0xd1ffd6 : type === 'knight' ? 0x85c1e9 : 0xdddddd;
    var weaponGeo = type === 'mage' ? new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6) : new THREE.BoxGeometry(0.12, 1.4, 0.12);
    var weapon = new THREE.Mesh(weaponGeo, mat(weaponColor, { emissive: type === 'mage' ? 0x552277 : 0x111111 }));
    weapon.position.set(r*0.75, 1.4, 0);
    weapon.rotation.z = -0.35;
    g.add(weapon);
    g.userData.body = body; g.userData.head = head; g.userData.weapon = weapon;
  }
  var icon = makeEmojiSprite(def.icon || (side === 'enemy' ? '\ud83d\udc7e' : '\ud83e\udd16'), 1.7);
  icon.position.y = 3.1; g.add(icon);
  var ring = createSelectionRing(def.radius, side === 'player' ? 0x7cfc00 : 0xff3355);
  ring.visible = false; g.add(ring);
  g.userData.ring = ring;
  g.traverse(function(o) {
    if (o.isMesh) o.castShadow = true;
    if (o.isSprite) o.raycast = function(){};
  });
  return g;
}

function animateUnit(u, dt, moved) {
  var bounceAmp = moved ? 0.16 : 0.05;
  var bounceFreq = moved ? 10 : 2.4;
  u.mesh.position.y = Math.abs(Math.sin(u.anim * bounceFreq)) * bounceAmp;
  var parts = u.mesh.userData;
  if (parts.body) {
    if (u.attackAnim > 0) parts.body.rotation.x = -0.4 * (u.attackAnim / 0.22);
    else if (u.building) parts.body.rotation.x = Math.sin(u.anim * 8) * 0.3;
    else parts.body.rotation.x = moved ? Math.sin(u.anim * 10) * 0.08 : Math.sin(u.anim * 1.5) * 0.03;
  }
  if (parts.weapon) {
    if (u.attackAnim > 0) parts.weapon.rotation.z = -1.35;
    else parts.weapon.rotation.z = -0.35 + Math.sin(u.anim * 2) * 0.06;
  }
  if (parts.pick) {
    if (u.building) {
      parts.pick.rotation.z = -0.5 + Math.sin(u.anim * 12) * 1.2;
      parts.pick.rotation.x = Math.sin(u.anim * 12) * 0.3;
    } else if (moved) parts.pick.rotation.z = -0.5 + Math.sin(u.anim * 6) * 0.3;
    else parts.pick.rotation.z = -0.5;
  }
  if (parts.head) parts.head.rotation.y = Math.sin(u.anim * 1.5) * 0.12;
  if (parts.wing1) {
    parts.wing1.rotation.z = 0.5 + Math.sin(u.anim * 4) * 0.3;
    parts.wing2.rotation.z = -0.5 - Math.sin(u.anim * 4) * 0.3;
  }
  if (!u.dying) {
    var scale = u.flash > 0 ? 1.12 : 1;
    u.mesh.scale.setScalar(scale);
    if (parts.body && parts.body.material) {
      if (u.flash > 0) {
        if (!parts.body.userData.origColor) parts.body.userData.origColor = parts.body.material.color.getHex();
        parts.body.material.color.setHex(0xff5555);
      } else if (parts.body.userData.origColor) parts.body.material.color.setHex(parts.body.userData.origColor);
    }
  }
}

function animateBuilding(b, dt) {
  var parts = b.mesh.userData;
  var t = b.anim;
  if (parts.crystal) { parts.crystal.rotation.y += dt * 2.4; parts.crystal.position.y = 5.0 + Math.sin(t * 2) * 0.18; }
  if (parts.magicRing) { parts.magicRing.rotation.z += dt * 1.8; parts.magicRing.rotation.x = Math.PI/2 + Math.sin(t * 1.3) * 0.25; }
  if (parts.core) { parts.core.rotation.y += dt * 3.2; parts.core.position.y = 2.6 + Math.sin(t * 3) * 0.12; }
  if (parts.ring1) parts.ring1.rotation.x += dt * 2.2;
  if (parts.ring2) parts.ring2.rotation.y += dt * 2.8;
  if (parts.gem) { parts.gem.rotation.y += dt * 2.2; parts.gem.position.y = 3.4 + Math.sin(t * 2.5) * 0.12; }
  if (parts.eye) parts.eye.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
  if (parts.flag) { parts.flag.position.x = Math.sin(t * 3) * 0.12; parts.flag.rotation.z = Math.sin(t * 2) * 0.1; }
  if (parts.banner) parts.banner.rotation.z = Math.sin(t * 2.5) * 0.08;
  if (!b.dying) b.mesh.scale.setScalar(b.flash > 0 ? 1.03 : 1);
}

function createEffect(pos, color, scale, life, rotSpeed) {
  scale = scale || 1;
  life = life || 0.35;
  rotSpeed = rotSpeed || 0;
  var geo = new THREE.RingGeometry(0.2, 0.45, 20);
  var material = new THREE.MeshBasicMaterial({
    color: color, transparent:true, opacity:0.9, side: THREE.DoubleSide
  });
  var mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI/2;
  mesh.position.copy(pos);
  if (mesh.position.y < 0.1) mesh.position.y = 0.1;
  scene.add(mesh);
  entities.effects.push({ mesh: mesh, life: life, max: life, scale: scale, rotSpeed: rotSpeed });
}

function createSpawnEffect(pos, color) {
  color = color || 0x88ff88;
  createEffect(pos, color, 1.2, 0.35, 3);
}

function createMoveMarker(point, color) {
  color = color || 0x7cfc00;
  createEffect(point.clone().setY(0.1), color, 1.2, 0.35);
}

function createDeathEffect(pos, color) {
  createEffect(pos.clone().setY(0.2), color, 1.5, 0.4, 4);
  for (var i = 0; i < 5; i++) {
    var p = pos.clone();
    p.x += (Math.random() - 0.5) * 1.5;
    p.z += (Math.random() - 0.5) * 1.5;
    p.y += Math.random() * 1.5;
    createEffect(p, color, 0.5, 0.5 + Math.random() * 0.3);
  }
}

function updateEffects(dt) {
  for (var i = 0; i < entities.effects.length; i++) {
    var fx = entities.effects[i];
    fx.life -= dt;
    var t = 1 - fx.life / fx.max;
    fx.mesh.scale.setScalar(1 + t * fx.scale * 4);
    fx.mesh.material.opacity = Math.max(0, 1 - t);
    if (fx.rotSpeed) fx.mesh.rotation.z += fx.rotSpeed * dt;
  }
  entities.effects = entities.effects.filter(function(fx) {
    if (fx.life <= 0) { scene.remove(fx.mesh); return false; }
    return true;
  });
}

function updateFloatingTexts(dt) {
  for (var i = 0; i < floatingTexts.length; i++) {
    var ft = floatingTexts[i];
    ft.life -= dt;
    ft.pos.y -= dt * 30;
    ft.element.style.left = ft.pos.x + 'px';
    ft.element.style.top = ft.pos.y + 'px';
  }
  var toRemove = [];
  for (var i = 0; i < floatingTexts.length; i++) {
    if (floatingTexts[i].life <= 0) {
      floatingTexts[i].element.remove();
      toRemove.push(i);
    }
  }
  for (var i = toRemove.length - 1; i >= 0; i--) floatingTexts.splice(toRemove[i], 1);
}