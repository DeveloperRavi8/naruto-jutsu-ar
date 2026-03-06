/* ============================================
   NARUTO JUTSU PLAYER — Effects & Main Loop
   ============================================ */

// ---- Particle System ----
class Particle {
  constructor(x, y, vx, vy, life, size, color) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.life = life; this.maxLife = life; this.size = size;
    this.color = color; this.alive = true;
  }
  update(dt) {
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
  }
}
function spawnParticle(x, y, vx, vy, life, size, color) {
  if (particles.length >= maxParticles) return;
  particles.push(new Particle(x, y, vx, vy, life, size, color));
}

// ---- 2D Effect Canvas (Sharingan, Lightning, Susanoo, Clones) ----
const fxCanvas = document.createElement('canvas');
const fxCtx = fxCanvas.getContext('2d');
let fxTexture = null, fxMesh = null;
function initFxOverlay() {
  fxCanvas.width = W; fxCanvas.height = H;
  fxTexture = new THREE.CanvasTexture(fxCanvas);
  fxTexture.minFilter = THREE.LinearFilter;
  const geo = new THREE.PlaneGeometry(W, H);
  const mat = new THREE.MeshBasicMaterial({ map: fxTexture, transparent: true, depthTest: false });
  fxMesh = new THREE.Mesh(geo, mat);
  fxMesh.position.set(W / 2, H / 2, 10);
  scene.add(fxMesh);
}

// ---- Rasengan ----
let rasenganMesh = null, rasenganGlow = null;
function createRasengan() {
  if (rasenganMesh) return;
  const geo = new THREE.TorusGeometry(18, 6, 16, 32);
  const mat = new THREE.MeshBasicMaterial({ color: 0x00bfff, wireframe: true, transparent: true, opacity: 0.8 });
  rasenganMesh = new THREE.Mesh(geo, mat);
  rasenganMesh.visible = false; scene.add(rasenganMesh);
  const glowGeo = new THREE.SphereGeometry(30, 16, 16);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x00bfff, transparent: true, opacity: 0.15 });
  rasenganGlow = new THREE.Mesh(glowGeo, glowMat);
  rasenganGlow.visible = false; scene.add(rasenganGlow);
}
function updateRasengan(px, py, t) {
  if (!rasenganMesh) createRasengan();
  rasenganMesh.visible = true; rasenganGlow.visible = true;
  rasenganMesh.position.set(px, py, 100);
  rasenganMesh.rotation.x = t * 3; rasenganMesh.rotation.y = t * 5;
  const s = 1 + 0.15 * Math.sin(t * 8);
  rasenganMesh.scale.set(s, s, s);
  rasenganGlow.position.set(px, py, 99);
  rasenganGlow.scale.set(s, s, s);
  for (let i = 0; i < 3; i++) {
    const a = Math.random() * Math.PI * 2, r = 25 + Math.random() * 15;
    spawnParticle(px + Math.cos(a) * r, py + Math.sin(a) * r,
      Math.cos(a) * 40, Math.sin(a) * 40, 0.6, 2 + Math.random() * 2, '#00bfff');
  }
}
function hideRasengan() { if (rasenganMesh) { rasenganMesh.visible = false; rasenganGlow.visible = false; } }

// ---- Chidori ----
function drawLightningArc(ctx, x1, y1, x2, y2, color, width) {
  ctx.beginPath(); ctx.moveTo(x1, y1);
  const segs = 8 + Math.floor(Math.random() * 6);
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    ctx.lineTo(x1 + (x2 - x1) * t + (Math.random() - 0.5) * 60,
               y1 + (y2 - y1) * t + (Math.random() - 0.5) * 60);
  }
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.shadowColor = color; ctx.shadowBlur = 15;
  ctx.stroke(); ctx.shadowBlur = 0;
}
function renderChidori(p1, p2) {
  for (let i = 0; i < 4; i++)
    drawLightningArc(fxCtx, p1.x, p1.y, p2.x, p2.y, i < 2 ? '#fff' : '#00ffff', i < 2 ? 3 : 1.5);
  for (let i = 0; i < 2; i++) {
    const mid = { x: (p1.x+p2.x)/2 + (Math.random()-.5)*80, y: (p1.y+p2.y)/2 + (Math.random()-.5)*80 };
    drawLightningArc(fxCtx, p1.x, p1.y, mid.x, mid.y, '#00e5ff', 1);
  }
  for (let i = 0; i < 2; i++) {
    const t = Math.random();
    spawnParticle(p1.x+(p2.x-p1.x)*t, p1.y+(p2.y-p1.y)*t,
      (Math.random()-.5)*100, (Math.random()-.5)*100, 0.3, 2, '#00ffff');
  }
}

// ---- Fireball ----
let fireballActive = false, fireballPos = null, fireballVel = null, fireballLife = 0;
function launchFireball(x, y) { fireballActive = true; fireballPos = {x,y}; fireballVel = {x:0,y:-180}; fireballLife = 1.5; }
function updateFireball(dt) {
  if (!fireballActive) return;
  fireballPos.x += fireballVel.x * dt; fireballPos.y += fireballVel.y * dt;
  fireballLife -= dt;
  if (fireballLife <= 0) { fireballActive = false; return; }
  const n = Math.min(8, maxParticles - particles.length);
  for (let i = 0; i < n; i++) {
    const a = Math.random()*Math.PI*2, s = Math.random()*30;
    const c = Math.random()>.4 ? '#ff6a00' : (Math.random()>.5 ? '#ffb347' : '#ff3300');
    spawnParticle(fireballPos.x+Math.cos(a)*s, fireballPos.y+Math.sin(a)*s,
      (Math.random()-.5)*60, (Math.random()-.5)*60+20, 0.5+Math.random()*0.5, 4+Math.random()*8, c);
  }
  spawnParticle(fireballPos.x+(Math.random()-.5)*20, fireballPos.y+15,
    (Math.random()-.5)*15, 20+Math.random()*10, 0.8, 10+Math.random()*10, 'rgba(80,80,80,0.4)');
}

// ---- Shadow Clone ----
function activateShadowClone() {
  const snap = document.createElement('canvas'); snap.width = W; snap.height = H;
  snap.getContext('2d').drawImage(webcamCanvas, 0, 0, W, H);
  cloneData = { canvas: snap, time: Date.now(), alpha: 0.6 };
  for (let i = 0; i < 20; i++) {
    const a = Math.random()*Math.PI*2;
    spawnParticle(W/2+Math.cos(a)*40, H/2+Math.sin(a)*30,
      Math.cos(a)*80, Math.sin(a)*80, 0.8+Math.random()*0.4, 15+Math.random()*15, 'rgba(200,200,200,0.5)');
  }
}
function renderClones() {
  if (!cloneData) return;
  const elapsed = (Date.now() - cloneData.time) / 1000;
  if (elapsed > 4) { cloneData = null; return; }
  const alpha = elapsed > 3 ? cloneData.alpha * (1-(elapsed-3)) : cloneData.alpha;
  fxCtx.globalAlpha = Math.max(0, alpha);
  fxCtx.save(); fxCtx.translate(-80,0); fxCtx.drawImage(cloneData.canvas,0,0,W,H); fxCtx.restore();
  fxCtx.save(); fxCtx.translate(80,0); fxCtx.drawImage(cloneData.canvas,0,0,W,H); fxCtx.restore();
  fxCtx.globalAlpha = 1;
}

// ---- Sharingan / Mangekyo ----
function drawSharingan(ctx, cx, cy, r, isMangekyo, t) {
  const grad = ctx.createRadialGradient(cx,cy,r*0.1,cx,cy,r);
  grad.addColorStop(0,'#000'); grad.addColorStop(0.3,'#cc0000'); grad.addColorStop(1,'#880000');
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fillStyle = grad; ctx.fill();
  ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 12;
  ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 1; ctx.stroke(); ctx.shadowBlur = 0;
  if (isMangekyo) {
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(t*1.5);
    for (let i=0;i<3;i++) {
      ctx.save(); ctx.rotate((i*Math.PI*2)/3);
      ctx.beginPath(); ctx.moveTo(0,0);
      ctx.bezierCurveTo(r*0.3,-r*0.6,r*0.8,-r*0.4,r*0.7,0);
      ctx.bezierCurveTo(r*0.8,r*0.4,r*0.3,r*0.6,0,0);
      ctx.fillStyle='#000'; ctx.fill(); ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0,0,r*0.15,0,Math.PI*2); ctx.fillStyle='#000'; ctx.fill();
    ctx.restore();
  } else {
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(t*0.8);
    for (let i=0;i<3;i++) {
      const angle=(i*Math.PI*2)/3;
      const tx=Math.cos(angle)*r*0.55, ty=Math.sin(angle)*r*0.55;
      ctx.beginPath(); ctx.arc(tx,ty,r*0.15,0,Math.PI*2); ctx.fillStyle='#000'; ctx.fill();
      ctx.beginPath(); ctx.arc(tx,ty,r*0.25,angle-0.5,angle+1.5);
      ctx.strokeStyle='#000'; ctx.lineWidth=2; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0,0,r*0.2,0,Math.PI*2); ctx.fillStyle='#000'; ctx.fill();
    ctx.restore();
  }
}

// Mangekyo bleeding
let bleedDroplets = [];
function updateBleedEffect(eyeX, eyeY, dt) {
  if (bleedDroplets.length < 10 && Math.random() < dt / 0.4)
    bleedDroplets.push({ x: eyeX+(Math.random()-.5)*6, y: eyeY+8, vy: 20+Math.random()*15, life: 2+Math.random(), size: 2+Math.random()*2 });
  bleedDroplets.forEach(d => { d.y += d.vy*dt; d.life -= dt; });
  bleedDroplets = bleedDroplets.filter(d => d.life > 0);
}
function renderBleedDroplets(ctx) {
  bleedDroplets.forEach(d => {
    const a = Math.min(1, d.life / 0.5);
    ctx.beginPath(); ctx.arc(d.x,d.y,d.size,0,Math.PI*2);
    ctx.fillStyle = `rgba(180,0,0,${a})`; ctx.fill();
  });
}

// ---- Chakra Aura ----
function renderChakraAura(poseLm) {
  if (!poseLm) return;
  [11,12,13,14,15,16,23,24,25,26,27,28].forEach(idx => {
    const p = poseLm[idx];
    if (!p || (p.visibility !== undefined && p.visibility < 0.5)) return;
    if (Math.random() < 0.3)
      spawnParticle(p.x*W+(Math.random()-.5)*30, p.y*H+(Math.random()-.5)*30,
        (Math.random()-.5)*20, -20-Math.random()*30, 0.6+Math.random()*0.4, 3+Math.random()*3, 'rgba(0,191,255,0.5)');
  });
  const conns = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[24,26],[25,27],[26,28]];
  fxCtx.save(); fxCtx.strokeStyle = 'rgba(0,191,255,0.25)';
  fxCtx.lineWidth = 6; fxCtx.shadowColor = '#00bfff'; fxCtx.shadowBlur = 15;
  conns.forEach(([a,b]) => {
    const pa=poseLm[a], pb=poseLm[b];
    if (!pa||!pb) return;
    if ((pa.visibility!==undefined&&pa.visibility<0.5)||(pb.visibility!==undefined&&pb.visibility<0.5)) return;
    fxCtx.beginPath(); fxCtx.moveTo(pa.x*W,pa.y*H); fxCtx.lineTo(pb.x*W,pb.y*H); fxCtx.stroke();
  });
  fxCtx.restore();
}

// ---- Amaterasu ----
let amaterasuActive = false, amaterasuLife = 0, amaterasuPos = {x:0,y:0};
function activateAmaterasu(x,y) { amaterasuActive=true; amaterasuLife=3; amaterasuPos={x,y}; }
function updateAmaterasu(dt) {
  if (!amaterasuActive) return;
  amaterasuLife -= dt;
  if (amaterasuLife <= 0) { amaterasuActive = false; return; }
  const n = Math.min(6, maxParticles-particles.length);
  for (let i=0;i<n;i++) {
    const a=Math.random()*Math.PI*2, s=Math.random()*35;
    spawnParticle(amaterasuPos.x+Math.cos(a)*s, amaterasuPos.y+Math.sin(a)*s,
      (Math.random()-.5)*30, -30-Math.random()*40, 0.6+Math.random()*0.4, 5+Math.random()*8, '#1a1a2e');
  }
  for (let i=0;i<2;i++)
    spawnParticle(amaterasuPos.x+(Math.random()-.5)*50, amaterasuPos.y+(Math.random()-.5)*50,
      (Math.random()-.5)*20, -15-Math.random()*20, 0.4+Math.random()*0.3, 3, '#9b30ff');
}

// ---- Susanoo ----
function activateSusanoo(poseLm) { susanooData = { time: Date.now(), poseLm }; }
function renderSusanoo(poseLm, t) {
  if (!susanooData) return;
  const elapsed = (Date.now()-susanooData.time)/1000;
  if (elapsed > 5) { susanooData = null; return; }
  const alpha = elapsed > 4 ? 1-(elapsed-4) : Math.min(1, elapsed*2);
  const lm = poseLm || susanooData.poseLm;
  if (!lm) return;
  const ls=lm[11],rs=lm[12],lh=lm[23],rh=lm[24];
  if (!ls||!rs||!lh||!rh) return;
  const cx=((ls.x+rs.x)/2)*W, cy=((ls.y+rs.y)/2)*H;
  const bodyH=Math.abs(ls.y-lh.y)*H, bodyW=Math.abs(ls.x-rs.x)*W;
  fxCtx.save(); fxCtx.globalAlpha=alpha*0.6;
  fxCtx.strokeStyle='#9b30ff'; fxCtx.lineWidth=3;
  fxCtx.shadowColor='#9b30ff'; fxCtx.shadowBlur=20;
  for (let i=0;i<5;i++) {
    const yOff=-bodyH*0.3+i*(bodyH*0.2), ribW=bodyW*(1.2+0.3*Math.sin(i+t));
    fxCtx.beginPath(); fxCtx.ellipse(cx,cy+yOff,ribW,bodyH*0.08,0,0,Math.PI); fxCtx.stroke();
    fxCtx.beginPath(); fxCtx.ellipse(cx,cy+yOff,ribW,bodyH*0.08,0,Math.PI,Math.PI*2); fxCtx.stroke();
  }
  fxCtx.beginPath(); fxCtx.ellipse(cx,cy-bodyH*0.4,bodyW*1.5,bodyH*0.3,0,Math.PI,Math.PI*2); fxCtx.stroke();
  fxCtx.beginPath(); fxCtx.moveTo(cx,cy-bodyH*0.5); fxCtx.lineTo(cx,cy+bodyH*0.5); fxCtx.stroke();
  fxCtx.restore();
  if (Math.random()<0.3)
    spawnParticle(cx+(Math.random()-.5)*bodyW*2, cy+(Math.random()-.5)*bodyH,
      (Math.random()-.5)*20, -20-Math.random()*20, 0.5+Math.random()*0.3, 3+Math.random()*3, 'rgba(155,48,255,0.5)');
}

// ---- Particle Renderer ----
function renderParticles(dt) {
  particles.forEach(p => p.update(dt));
  particles = particles.filter(p => p.alive);
  fxCtx.save();
  particles.forEach(p => {
    const a = p.life / p.maxLife;
    fxCtx.globalAlpha = a; fxCtx.fillStyle = p.color;
    fxCtx.beginPath(); fxCtx.arc(p.x,p.y,p.size*a,0,Math.PI*2); fxCtx.fill();
  });
  fxCtx.restore();
}
