'use strict';

function drawFog() {
  var w = fogCanvas.width, h = fogCanvas.height;
  fogCtx.clearRect(0, 0, w, h);
  fogCtx.fillStyle = 'rgba(5, 8, 20, 0.88)';
  fogCtx.fillRect(0, 0, w, h);
  fogCtx.globalCompositeOperation = 'destination-out';
  
  var sightSources = [];
  for (var i = 0; i < entities.units.length; i++) {
    var u = entities.units[i];
    if (!u.alive || u.dying) continue;
    sightSources.push({ pos: u.mesh.position, radius: 12 });
  }
  for (var i = 0; i < entities.buildings.length; i++) {
    var b = entities.buildings[i];
    if (!b.alive || b.dying) continue;
    sightSources.push({ pos: b.mesh.position, radius: (B[b.type].sight || 10) * 1.5 });
  }
  for (var i = 0; i < entities.buildSites.length; i++) {
    var s = entities.buildSites[i];
    if (!s.alive) continue;
    sightSources.push({ pos: new THREE.Vector3(s.pos.x, 0, s.pos.z), radius: 8 });
  }
  
  for (var i = 0; i < sightSources.length; i++) {
    var src = sightSources[i];
    var screen = worldToScreen(src.pos);
    if (!screen) continue;
    var edgePos = src.pos.clone();
    edgePos.x += src.radius;
    var edgeScreen = worldToScreen(edgePos);
    if (!edgeScreen) continue;
    var pixelRadius = Math.hypot(edgeScreen.x - screen.x, edgeScreen.y - screen.y);
    if (pixelRadius < 2) continue;
    var grad = fogCtx.createRadialGradient(screen.x, screen.y, 0, screen.x, screen.y, pixelRadius);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    fogCtx.fillStyle = grad;
    fogCtx.beginPath();
    fogCtx.arc(screen.x, screen.y, pixelRadius, 0, Math.PI * 2);
    fogCtx.fill();
  }
  fogCtx.globalCompositeOperation = 'source-over';
}