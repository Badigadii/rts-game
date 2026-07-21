'use strict';

function spawnHero(x, z) {
  hero = spawnUnit('hero', x, z, 'player');
  hero.isHero = true;
  hero.level = state.heroLevel;
  hero.xp = state.heroXP;
  hero.nextXP = state.heroNextXP;
  hero.str = state.heroStr;
  hero.agi = state.heroAgi;
  hero.int = state.heroInt;
  hero.mp = state.heroMP;
  hero.maxMp = state.heroMaxMP;
  hero.hp = state.heroHP;
  hero.maxHp = state.heroMaxHP;
  hero.damage = HERO.baseDamage + hero.str * 1.5;
  hero.speed = HERO.baseSpeed + hero.agi * 0.15;
  hero.range = HERO.baseRange;
  hero.cooldown = HERO.baseCooldown * Math.pow(0.97, hero.agi);
  hero.def = Object.assign({}, HERO);
  hero.def.hp = hero.maxHp;
  hero.def.damage = hero.damage;
  hero.def.range = hero.range;
  hero.def.speed = hero.speed;
  hero.def.cooldown = hero.cooldown;
  
  var g = hero.mesh;
  while (g.children.length > 0) g.remove(g.children[0]);
  
  var r = hero.radius;
  var body = new THREE.Mesh(new THREE.CylinderGeometry(r*0.55, r*0.75, 1.5, 10), mat(HERO.color));
  body.position.y = 1.2; g.add(body);
  var head = new THREE.Mesh(new THREE.SphereGeometry(r*0.5, 10, 10), mat(0xffe0bd));
  head.position.y = 2.3; g.add(head);
  var helmet = new THREE.Mesh(new THREE.SphereGeometry(r*0.55, 10, 10, 0, Math.PI*2, 0, Math.PI/2), mat(0xffd700));
  helmet.position.y = 2.45; g.add(helmet);
  var cape = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.8, 0.9), mat(0xc0392b));
  cape.position.set(0, 1.8, -r*0.6); g.add(cape);
  var sword = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.0, 0.15), mat(0xf1c40f, { emissive: 0x443300 }));
  sword.position.set(r*0.9, 1.5, 0);
  sword.rotation.z = -0.4;
  g.add(sword);
  var shield = new THREE.Mesh(new THREE.CylinderGeometry(r*0.7, r*0.7, 0.1, 8), mat(0x3498db));
  shield.position.set(-r*0.9, 1.5, 0);
  shield.rotation.z = Math.PI/2;
  g.add(shield);
  
  var icon = makeEmojiSprite('\ud83e\uddb8', 2.2);
  icon.position.y = 3.5; g.add(icon);
  var ring = createSelectionRing(r, 0xffd700);
  ring.visible = false; g.add(ring);
  g.userData.ring = ring;
  g.userData.body = body;
  g.userData.head = head;
  g.userData.sword = sword;
  g.userData.shield = shield;
  g.userData.cape = cape;
  
  g.traverse(function(o) {
    if (o.isMesh) o.castShadow = true;
    if (o.isSprite) o.raycast = function(){};
  });
  
  document.getElementById('heroPanel').style.display = 'block';
  updateHeroPanel();
}

function activateSkill(key) {
  if (!hero || !hero.alive || state.gameOver) return;
  var skill = HERO.skills[key];
  if (heroSkillsCD[key] > 0) { msg(skill.name + ' перезаряжается: ' + heroSkillsCD[key].toFixed(1) + 'с'); return; }
  if (hero.mp < skill.mp) { msg('Недостаточно маны!'); return; }
  
  if (skill.type === 'self') {
    hero.mp -= skill.mp;
    heroSkillsCD[key] = skill.cd;
    if (key === 'e') {
      heroBerserkTimer = skill.duration;
      msg('🔥 Берсерк активирован!', 1500);
      createEffect(hero.mesh.position.clone(), 0xff4400, 2, 0.5, 5);
    } else if (key === 'r') {
      msg('💀 АПОКАЛИПСИС!', 2000);
      createEffect(hero.mesh.position.clone(), 0x8e44ad, skill.splash, 0.6, 8);
      for (var i = 0; i < entities.enemies.length; i++) {
        var e = entities.enemies[i];
        if (!e.alive || e.dying) continue;
        if (distance2D(hero.mesh.position, e.mesh.position) <= skill.range) {
          damageEntity(e, skill.damage + hero.int * 2, hero);
          createEffect(e.mesh.position.clone(), 0x8e44ad, 1.5, 0.3);
        }
      }
    }
  } else if (skill.type === 'target') {
    if (key === 'q') {
      msg('⚡ Выберите цель для Удара молнии');
      hero.pendingSkill = 'q';
    } else if (key === 'w') {
      msg('💚 Выберите цель для Исцеления');
      hero.pendingSkill = 'w';
    }
  }
  updateHeroPanel();
}

function useSkillOnTarget(target) {
  if (!hero || !hero.pendingSkill) return;
  var key = hero.pendingSkill;
  var skill = HERO.skills[key];
  
  // Проверяем валидность цели ДО траты маны
  if (key === 'q') {
    if (!target || !target.alive || target.side !== 'enemy') {
      hero.pendingSkill = null;
      msg('⚡ Неверная цель!');
      return;
    }
  } else if (key === 'w') {
    if (!target || !target.alive || target.side !== 'player') {
      hero.pendingSkill = null;
      msg('💚 Неверная цель!');
      return;
    }
  }
  
  if (heroSkillsCD[key] > 0 || hero.mp < skill.mp) {
    hero.pendingSkill = null;
    return;
  }
  
  hero.mp -= skill.mp;
  heroSkillsCD[key] = skill.cd;
  
  if (key === 'q') {
    var bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.3, 1, 6),
      new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0.9 })
    );
    bolt.position.copy(hero.mesh.position);
    bolt.position.y += 3;
    bolt.lookAt(target.mesh.position);
    bolt.scale.y = distance2D(hero.mesh.position, target.mesh.position);
    scene.add(bolt);
    setTimeout(function() { scene.remove(bolt); }, 200);
    
    damageEntity(target, skill.damage + hero.int * 1.5, hero);
    createEffect(target.mesh.position.clone(), 0xffff00, 1.5, 0.3);
    msg('⚡ Удар молнии!', 1000);
  } else if (key === 'w') {
    target.hp = Math.min(target.maxHp, target.hp + skill.heal + hero.int * 1.5);
    createEffect(target.mesh.position.clone(), 0x00ff88, 1.5, 0.4);
    spawnFloatingText(target.mesh.position, '+' + Math.floor(skill.heal + hero.int * 1.5) + '💚', '#00ff88');
    msg('💚 Исцеление!', 1000);
  }
  
  hero.pendingSkill = null;
  updateHeroPanel();
}
function gainHeroXP(amount) {
  if (!hero) return;
  hero.xp += amount;
  state.heroXP = hero.xp;
  while (hero.xp >= hero.nextXP) {
    hero.xp -= hero.nextXP;
    hero.level++;
    state.heroLevel = hero.level;
    hero.nextXP = Math.floor(100 * Math.pow(1.4, hero.level - 1));
    state.heroNextXP = hero.nextXP;
    
    hero.str += 2;
    hero.agi += 1.5;
    hero.int += 1.5;
    state.heroStr = hero.str;
    state.heroAgi = hero.agi;
    state.heroInt = hero.int;
    
    hero.maxHp = HERO.baseHp + hero.str * 8;
    hero.maxMp = HERO.baseMp + hero.int * 5;
    hero.hp = hero.maxHp;
    hero.mp = hero.maxMp;
    state.heroMaxHP = hero.maxHp;
    state.heroMaxMP = hero.maxMp;
    state.heroHP = hero.hp;
    state.heroMP = hero.mp;
    
    hero.damage = HERO.baseDamage + hero.str * 1.5;
    hero.speed = HERO.baseSpeed + hero.agi * 0.15;
    hero.cooldown = HERO.baseCooldown * Math.pow(0.97, hero.agi);
    
    msg('⭐ Герой достиг уровня ' + hero.level + '!', 2500);
    createEffect(hero.mesh.position.clone(), 0xffd700, 3, 0.8, 5);
  }
  updateHeroPanel();
}

function updateHeroPanel() {
  if (!hero) return;
  document.getElementById('heroLvl').innerText = hero.level;
  document.getElementById('heroXP').innerText = Math.floor(hero.xp) + '/' + hero.nextXP;
  document.getElementById('heroXPBar').style.width = (hero.xp / hero.nextXP * 100) + '%';
  document.getElementById('heroHP').innerText = Math.floor(hero.hp) + '/' + Math.floor(hero.maxHp);
  document.getElementById('heroHPBar').style.width = (hero.hp / hero.maxHp * 100) + '%';
  document.getElementById('heroMP').innerText = Math.floor(hero.mp) + '/' + Math.floor(hero.maxMp);
  document.getElementById('heroMPBar').style.width = (hero.mp / hero.maxMp * 100) + '%';
  document.getElementById('heroStr').innerText = hero.str.toFixed(1);
  document.getElementById('heroAgi').innerText = hero.agi.toFixed(1);
  document.getElementById('heroInt').innerText = hero.int.toFixed(1);
  document.getElementById('heroLevel').innerText = hero.level;
  
  var keys = ['q','w','e','r'];
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    var slot = document.getElementById('skill' + (i+1));
    var cd = heroSkillsCD[key];
    var skill = HERO.skills[key];
    slot.style.opacity = cd > 0 || hero.mp < skill.mp ? '0.4' : '1';
    
    var overlay = slot.querySelector('.cd-overlay');
    if (cd > 0) {
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'cd-overlay';
        slot.appendChild(overlay);
      }
      overlay.innerText = cd.toFixed(1);
      overlay.style.display = 'flex';
    } else if (overlay) {
      overlay.style.display = 'none';
    }
  }
}

function updateHero(dt) {
  if (!hero || !hero.alive || hero.dying) return;
  
  hero.mp = Math.min(hero.maxMp, hero.mp + dt * (1 + hero.int * 0.1));
  
  for (var key in heroSkillsCD) {
    if (heroSkillsCD[key] > 0) heroSkillsCD[key] -= dt;
  }
  
  if (heroBerserkTimer > 0) {
    heroBerserkTimer -= dt;
    if (heroBerserkTimer <= 0) {
      msg('🔥 Берсерк закончился');
    }
  }
  
  var parts = hero.mesh.userData;
  if (parts.sword) {
    if (hero.attackAnim > 0) parts.sword.rotation.z = -1.5;
    else parts.sword.rotation.z = -0.4 + Math.sin(state.time * 2) * 0.1;
  }
  if (parts.cape) {
    parts.cape.rotation.y = Math.sin(state.time * 3) * 0.15;
  }
  if (parts.shield) {
    parts.shield.rotation.x = Math.sin(state.time * 1.5) * 0.05;
  }
}