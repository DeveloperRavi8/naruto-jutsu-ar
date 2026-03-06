/* ============================================
   NARUTO JUTSU PLAYER — Gestures, Tracking & Main Loop
   ============================================ */

// ---- Gesture Detection & Jutsu Activation ----
function processGestures(t) {
  const h0 = smoothedHandLandmarks[0], h1 = smoothedHandLandmarks[1];
  const face = smoothedFaceLandmarks, pose = smoothedPoseLandmarks;
  let rightHand = null, leftHand = null;

  if (h0 && h1) {
    if (h0[0].x < h1[0].x) { rightHand = h0; leftHand = h1; }
    else { rightHand = h1; leftHand = h0; }
  } else if (h0) {
    if (h0[0].x < 0.5) rightHand = h0; else leftHand = h0;
  }
  const anyHand = rightHand || leftHand;

  // Chakra Aura (always-on when hands + pose)
  if (anyHand && pose && poseAvailable) renderChakraAura(pose);

  // PRIORITY: Susanoo > Amaterasu > Fireball > Chidori > Rasengan

  // Susanoo: both hands above head, hold 2s
  if (rightHand && leftHand && pose && poseAvailable) {
    const nose = pose[0];
    if (nose && rightHand[0].y < nose.y - 0.05 && leftHand[0].y < nose.y - 0.05) {
      startHold('susanoo', 2000, () => {
        if (canActivate('susanoo')) {
          activeJutsu = 'susanoo'; activateSusanoo(pose); setCooldown('susanoo');
          showJutsuName('Susanoo', 'susanoo'); playSound('susanoo');
          flashScreen('rgba(155,48,255,0.2)');
        }
      });
    } else resetHold('susanoo');
  } else resetHold('susanoo');

  // Amaterasu: index+middle near right eye, hold 1s (no sharingan active)
  if (rightHand && face && faceAvailable && !sharinganActive) {
    const idx=rightHand[8], mid=rightHand[12], rEye=face[33]||face[133];
    if (rEye && dist(idx,rEye)<60 && dist(mid,rEye)<60 && countOpenFingers(rightHand)<=3) {
      startHold('amaterasu', 1000, () => {
        if (canActivate('amaterasu') && activeJutsu !== 'susanoo') {
          activeJutsu = 'amaterasu'; activateAmaterasu(rEye.x*W, rEye.y*H);
          setCooldown('amaterasu'); showJutsuName('Amaterasu', 'amaterasu');
          playSound('amaterasu'); flashScreen('rgba(30,0,50,0.3)');
        }
      });
    } else resetHold('amaterasu');
  } else resetHold('amaterasu');

  // Fireball: left fist + right open, hold 0.8s
  if (leftHand && rightHand && activeJutsu!=='susanoo' && activeJutsu!=='amaterasu') {
    if (isFist(leftHand) && countOpenFingers(rightHand)>=4) {
      startHold('fireball', 800, () => {
        if (canActivate('fireball')) {
          activeJutsu='fireball'; const p=palmCenter(rightHand);
          launchFireball(p.x,p.y); setCooldown('fireball');
          showJutsuName('Fire Style: Fireball Jutsu!','fireball');
          playSound('fireball'); flashScreen('rgba(255,106,0,0.15)');
        }
      });
    } else resetHold('fireball');
  } else resetHold('fireball');

  // Chidori: palms within 150px
  if (rightHand && leftHand && !['susanoo','amaterasu','fireball'].includes(activeJutsu)) {
    const p1=palmCenter(rightHand), p2=palmCenter(leftHand);
    const d12=Math.hypot(p1.x-p2.x, p1.y-p2.y);
    if (d12<150 && d12>30) {
      if (canActivate('chidori')) {
        activeJutsu='chidori'; renderChidori(p1,p2);
        if (!cooldowns._chidoriShown) {
          showJutsuName('Chidori!','chidori'); playSound('chidori');
          flashScreen('rgba(0,255,255,0.1)'); cooldowns._chidoriShown=true;
        }
      }
    } else {
      if (activeJutsu==='chidori') { activeJutsu=null; setCooldown('chidori'); }
      cooldowns._chidoriShown=false;
    }
  } else {
    if (activeJutsu==='chidori') { activeJutsu=null; setCooldown('chidori'); }
    cooldowns._chidoriShown=false;
  }

  // Rasengan: right hand only, 5 fingers open
  if (rightHand && !leftHand && !['susanoo','amaterasu','fireball','chidori'].includes(activeJutsu)) {
    if (countOpenFingers(rightHand)>=5) {
      if (canActivate('rasengan')) {
        activeJutsu='rasengan'; const p=palmCenter(rightHand);
        updateRasengan(p.x,p.y,t);
        if (!cooldowns._rasenganShown) {
          showJutsuName('Rasengan!','rasengan'); playSound('rasengan');
          cooldowns._rasenganShown=true;
        }
      }
    } else {
      if (activeJutsu==='rasengan') { activeJutsu=null; hideRasengan(); setCooldown('rasengan'); }
      cooldowns._rasenganShown=false;
    }
  } else {
    if (activeJutsu==='rasengan') { activeJutsu=null; hideRasengan(); }
    cooldowns._rasenganShown=false;
  }

  // Shadow Clone: wrists within 100px near chest, hold 1s
  if (rightHand && leftHand && pose && poseAvailable) {
    const wDist=dist(rightHand[0],leftHand[0]);
    const chest=pose[11];
    const nearChest=chest ? (Math.abs(rightHand[0].y-chest.y)<0.2) : true;
    if (wDist<100 && nearChest) {
      startHold('clone', 1000, () => {
        if (canActivate('clone')) {
          activateShadowClone(); setCooldown('clone');
          showJutsuName('Shadow Clone Jutsu!','clone'); playSound('clone');
        }
      });
    } else resetHold('clone');
  } else resetHold('clone');

  // Sharingan / Mangekyo: index+middle near eye, hold 1s / 2s
  if (anyHand && face && faceAvailable) {
    const hand=rightHand||leftHand;
    const idx=hand[8], mid=hand[12];
    const lEye=face[468]||face[33], rEye=face[473]||face[133];
    let nearEye=false;
    if (lEye && dist(idx,lEye)<55 && dist(mid,lEye)<55) nearEye=true;
    if (rEye && dist(idx,rEye)<55 && dist(mid,rEye)<55) nearEye=true;

    if (nearEye && countOpenFingers(hand)<=3) {
      if (sharinganActive && !mangekyoActive) {
        if (rEye && dist(idx,rEye)<55) {
          startHold('mangekyo', 2000, () => {
            if (canActivate('mangekyo')) {
              mangekyoActive=true; setCooldown('mangekyo');
              showJutsuName('Mangekyo Sharingan!','mangekyo');
              playSound('mangekyo'); flashScreen('rgba(255,0,50,0.2)');
            }
          });
        }
      } else if (!sharinganActive) {
        startHold('sharingan', 1000, () => {
          if (canActivate('sharingan')) {
            sharinganActive=true; setCooldown('sharingan');
            showJutsuName('Sharingan!','sharingan');
            playSound('sharingan'); flashScreen('rgba(200,0,0,0.12)');
          }
        });
      }
    } else { resetHold('sharingan'); resetHold('mangekyo'); }
  } else { resetHold('sharingan'); resetHold('mangekyo'); }

  if (!face && sharinganActive) { sharinganActive=false; mangekyoActive=false; bleedDroplets=[]; }
}

// ---- MediaPipe Initialization ----
let handsTracker, faceTracker, poseTracker;
let handsReady=false, faceReady=false, poseReady=false;

function initTracking() {
  try {
    handsTracker = new Hands({ locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${f}` });
    handsTracker.setOptions({ maxNumHands:2, modelComplexity:1, minDetectionConfidence:0.65, minTrackingConfidence:0.5 });
    handsTracker.onResults(r => {
      handsResults = r;
      if (r.multiHandLandmarks) {
        for (let i=0;i<2;i++) {
          smoothedHandLandmarks[i] = r.multiHandLandmarks[i]
            ? lerpLandmarks(smoothedHandLandmarks[i], r.multiHandLandmarks[i], LERP_FACTOR) : null;
        }
      } else smoothedHandLandmarks = [null,null];
    });
    handsReady = true;
  } catch(e) { console.warn('Hands init failed:',e); }

  try {
    faceTracker = new FaceMesh({ locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/${f}` });
    faceTracker.setOptions({ maxNumFaces:1, refineLandmarks:true, minDetectionConfidence:0.5, minTrackingConfidence:0.5 });
    faceTracker.onResults(r => {
      faceResults = r;
      smoothedFaceLandmarks = (r.multiFaceLandmarks && r.multiFaceLandmarks[0])
        ? lerpLandmarks(smoothedFaceLandmarks, r.multiFaceLandmarks[0], LERP_FACTOR) : null;
    });
    faceReady = true;
  } catch(e) { console.warn('FaceMesh init failed:',e); faceAvailable=false; }

  try {
    poseTracker = new Pose({ locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${f}` });
    poseTracker.setOptions({ modelComplexity:1, smoothLandmarks:true, minDetectionConfidence:0.5, minTrackingConfidence:0.5 });
    poseTracker.onResults(r => {
      poseResults = r;
      smoothedPoseLandmarks = r.poseLandmarks
        ? lerpLandmarks(smoothedPoseLandmarks, r.poseLandmarks, LERP_FACTOR) : null;
    });
    poseReady = true;
  } catch(e) { console.warn('Pose init failed:',e); poseAvailable=false; }
}

// ---- Webcam ----
async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width:{ideal:1280}, height:{ideal:720}, facingMode:'user' }
    });
    videoEl.srcObject = stream; await videoEl.play();
    webcamCanvas.width = W; webcamCanvas.height = H;
    initFxOverlay(); initTracking();

    let frameToggle = 0;
    async function sendFrame() {
      if (videoEl.readyState >= 2) {
        wcCtx.save(); wcCtx.translate(W,0); wcCtx.scale(-1,1);
        wcCtx.drawImage(videoEl,0,0,W,H); wcCtx.restore();
        try { if (handsReady) await handsTracker.send({image:videoEl}); } catch(e){}
        try { if (faceReady && frameToggle%2===0) await faceTracker.send({image:videoEl}); } catch(e){ faceAvailable=false; }
        try { if (poseReady && frameToggle%3===0) await poseTracker.send({image:videoEl}); } catch(e){ poseAvailable=false; }
        frameToggle++;
      }
      requestAnimationFrame(sendFrame);
    }
    launchScreen.classList.add('hidden');
    requestAnimationFrame(sendFrame);
    requestAnimationFrame(mainLoop);
  } catch(err) {
    if (err.name==='NotAllowedError') showError('Camera permission denied. Please allow camera access and try again.');
    else if (err.name==='NotFoundError') showError('No camera detected. Please connect a webcam.');
    else showError('Failed to access camera: '+err.message);
  }
}

function showError(msg) {
  errorMsg.textContent = msg;
  errorScreen.classList.add('visible');
  launchScreen.classList.add('hidden');
}

// ---- Main Render Loop ----
let lastTime = 0;
function mainLoop(timestamp) {
  const dt = Math.min((timestamp-lastTime)/1000, 0.05);
  lastTime = timestamp;
  const t = timestamp / 1000;

  // FPS
  frameCount++;
  if (timestamp - lastFpsTime > 500) {
    fps = Math.round(frameCount / ((timestamp-lastFpsTime)/1000));
    fpsCounter.textContent = fps+' FPS';
    frameCount=0; lastFpsTime=timestamp;
    if (fps<25 && maxParticles>50) maxParticles = Math.max(50, maxParticles-50);
    else if (fps>35 && maxParticles<300) maxParticles = Math.min(300, maxParticles+10);
  }

  fxCtx.clearRect(0,0,W,H);
  processGestures(t);
  updateFireball(dt);
  updateAmaterasu(dt);
  if (susanooData) renderSusanoo(smoothedPoseLandmarks, t);
  renderClones();

  if ((sharinganActive||mangekyoActive) && smoothedFaceLandmarks) {
    const lI=smoothedFaceLandmarks[468], rI=smoothedFaceLandmarks[473];
    const eyeSize = (smoothedFaceLandmarks[33]&&smoothedFaceLandmarks[133])
      ? dist(smoothedFaceLandmarks[33],smoothedFaceLandmarks[133])*0.35 : 12;
    if (lI) drawSharingan(fxCtx, lI.x*W, lI.y*H, Math.max(8,eyeSize), mangekyoActive, t);
    if (rI) drawSharingan(fxCtx, rI.x*W, rI.y*H, Math.max(8,eyeSize), mangekyoActive, t);
    if (mangekyoActive && rI) updateBleedEffect(rI.x*W, rI.y*H, dt);
    renderBleedDroplets(fxCtx);
  }

  renderParticles(dt);
  if (fxTexture) fxTexture.needsUpdate = true;
  renderer.render(scene, camera);
  requestAnimationFrame(mainLoop);
}

// ---- Events ----
startBtn.addEventListener('click', () => { initAudio(); startCamera(); });
retryBtn.addEventListener('click', () => { errorScreen.classList.remove('visible'); startCamera(); });
window.addEventListener('error', e => {
  if (e.message && e.message.includes('mediapipe'))
    showError('Failed to load tracking. Please check your connection and refresh.');
});
