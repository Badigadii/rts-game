'use strict';

function drawMinimap() {
  var ctx = minimapCtx;
  var W = 200, H = 200;
  var scale = W / (MAP * 2 + 20);
  
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1a3a25';
  ctx.fillRect(0, 0, W, H);
  
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (var i = 0; i <= 10; i++) {
    var p = i * W / 10;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(W, p); ctx.stroke();
  }
  
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, W, H);
  
  ctx.globalCompositeOperation = 'destination-out';
  for (var i = 0; i < entities.units.length; i++) {
    var u = entities.units[i];
    if (!u.alive || u.dying) continue;
    var x = (u.mesh.position.x + MAP + 10) * scale;
    var y = (u.mesh.position.z + MAP + 10) * scale;
    var r = 12 * scale;
    var grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (!b.alive || b.dying) continue;
    var x = (b.mesh.position.x + MAP + 10) * scale;
    var y = (b.mesh.position.z + MAP + 10) * scale;
    var r = (B[b.type].sight || 10) * scale * 1.5;
    var grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (!b.alive || b.dying) continue;
    var x = (b.mesh.position.x + MAP + 10) * scale;
    var y = (b.mesh.position.z + MAP + 10) * scale;
    var size = Math.max(3, B[b.type].size * scale * 1.5);
    ctx.fillStyle = b.type === 'hq' ? '#3a7bd5' : '#5a9bff';
    ctx.fillRect(x - size/2, y - size/2, size, size);
  }
  for (var i = 0; i < entities.buildSites.length; i++) {
    var s = entities.buildSites[i];
    if (!s.alive) continue;
    var x = (s.pos.x + MAP + 10) * scale;
    var y = (s.pos.z + MAP + 10) * scale;
    ctx.fillStyle = '#ffcc00';
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  for (var i = 0; i < entities.units.length; i++) {
    var u = entities.units[i];
    if (!u.alive || u.dying) continue;
    var x = (u.mesh.position.x + MAP + 10) * scale;
    var y = (u.mesh.position.z + MAP + 10) * scale;
    ctx.fillStyle = u.type === 'worker' ? '#f39c12' : '#7CFC00';
    ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
  }
  for (var i = 0; i < entities.enemies.length; i++) {
    var e = entities.enemies[i];
    if (!e.alive || e.dying) continue;
    if (!isEnemyVisible(e)) continue;
    var x = (e.mesh.position.x + MAP + 10) * scale;
    var y = (e.mesh.position.z + MAP + 10) * scale;
    ctx.fillStyle = '#ff3355';
    ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
  }
  
  var camX = (cam.target.x + MAP + 10) * scale;
  var camZ = (cam.target.z + MAP + 10) * scale;
  var viewSize = cam.dist * 0.5 * scale;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(camX - viewSize, camZ - viewSize, viewSize * 2, viewSize * 2);
}

function isEnemyVisible(enemy) {
  var pos = enemy.mesh.position;
  for (var i = 0; i < entities.units.length; i++) {
    var u = entities.units[i];
    if (!u.alive || u.dying) continue;
    if (distance2D(pos, u.mesh.position) < 12) return true;
  }
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (!b.alive || b.dying) continue;
    if (distance2D(pos, b.mesh.position) < (B[b.type].sight || 10) * 1.5) return true;
  }
  return false;
}