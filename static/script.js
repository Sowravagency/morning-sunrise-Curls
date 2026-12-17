(() => {
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('hdCanvas');
  const ctx = canvas.getContext('2d');
  const taskOverlay = document.getElementById('taskOverlay');
  const shellBtn = document.getElementById('shellBtn');
  const soundBtn = document.getElementById('soundBtn');
  const soundText = document.getElementById('soundText');
  const replayBtn = document.getElementById('replayBtn');

  let w = 0;
  let h = 0;
  let time = 0;
  let sunriseStarted = false;
  let sunriseProgress = 0; // 0 = starry night, 1 = bright morning
  let soundEnabled = true;

  // --- Web Audio: Ocean Waves + Bird Chirping + Wakeup Chime ---
  let audioCtx = null;
  let waveGain = null;
  let birdTimer = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function startWaveAudio() {
    if (!soundEnabled) return;
    try {
      ensureAudio();
      if (waveGain) return;

      const sampleRate = audioCtx.sampleRate;
      const bufferSize = sampleRate * 2;
      const buffer = audioCtx.createBuffer(1, bufferSize, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.02) * 0.35;
      }

      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, audioCtx.currentTime);

      waveGain = audioCtx.createGain();
      waveGain.gain.setValueAtTime(0.06, audioCtx.currentTime);

      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.frequency.setValueAtTime(0.16, audioCtx.currentTime);
      lfoGain.gain.setValueAtTime(0.05, audioCtx.currentTime);

      lfo.connect(lfoGain);
      lfoGain.connect(waveGain.gain);
      noise.connect(filter);
      filter.connect(waveGain);
      waveGain.connect(audioCtx.destination);

      noise.start();
      lfo.start();
    } catch (_) {}
  }

  function playWakeChime() {
    if (!soundEnabled) return;
    try {
      ensureAudio();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = audioCtx.currentTime + i * 0.11;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.08, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.7);
      });
    } catch (_) {}
  }

  function playBirdChirp() {
    if (!soundEnabled || !sunriseStarted) return;
    try {
      ensureAudio();
      const now = audioCtx.currentTime;
      const chirps = Math.random() < 0.5 ? 2 : 3;
      const baseFreq = 2100 + Math.random() * 900;

      for (let i = 0; i < chirps; i++) {
        const t = now + i * 0.14;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, t + 0.05);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, t + 0.1);

        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.045, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
      }
    } catch (_) {}
  }

  function scheduleBirds() {
    if (birdTimer) clearInterval(birdTimer);
    birdTimer = setInterval(() => {
      if (sunriseStarted && sunriseProgress > 0.22 && soundEnabled) {
        if (Math.random() < 0.75) playBirdChirp();
      }
    }, 1700);
  }

  soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundText.textContent = soundEnabled ? '🔊 Sound: On' : '🔇 Sound: Off';
    if (waveGain && audioCtx) {
      waveGain.gain.setValueAtTime(soundEnabled ? 0.06 : 0, audioCtx.currentTime);
    }
    if (soundEnabled && sunriseStarted) {
      startWaveAudio();
      playBirdChirp();
    }
  });

  // --- Color Interpolation ---
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function lerpColor(a, b, t) {
    const c1 = hexToRgb(a);
    const c2 = hexToRgb(b);
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    const bl = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    return `rgb(${r},${g},${bl})`;
  }

  function getSkyColors(t) {
    const night = ['#05081a', '#0c1336', '#172252', '#262b5c'];
    const dawn = ['#291d4a', '#70386c', '#cc6b7c', '#f5a578'];
    const morning = ['#4091dc', '#74c4f0', '#ffd2a6', '#ffeca3'];
    if (t < 0.48) {
      const k = t / 0.48;
      return night.map((c, i) => lerpColor(c, dawn[i], k));
    }
    const k = (t - 0.48) / 0.52;
    return dawn.map((c, i) => lerpColor(c, morning[i], k));
  }

  // --- Entities ---
  let stars = [];
  let clouds = [];
  let birds = [];
  let droplets = [];

  function initEntities() {
    stars = [];
    const starCount = Math.min(140, Math.floor((w * h) / 4500));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.52,
        r: 0.7 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        speed: 1.5 + Math.random() * 2.5,
      });
    }

    clouds = [
      { x: w * 0.12, y: h * 0.14, scale: 1.0, speed: 0.18 },
      { x: w * 0.52, y: h * 0.09, scale: 1.25, speed: 0.13 },
      { x: w * 0.82, y: h * 0.19, scale: 0.85, speed: 0.22 },
    ];

    birds = [];
    for (let i = 0; i < 7; i++) {
      birds.push({
        x: -40 - i * 95,
        y: h * (0.14 + (i % 3) * 0.07) + Math.random() * 24,
        speed: 0.8 + (i % 3) * 0.22,
        scale: 0.75 + (i % 3) * 0.2,
        phase: i * 1.3,
      });
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initEntities();
  }

  function drawSkyAndSun(horizonY) {
    const cols = getSkyColors(sunriseProgress);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, cols[0]);
    skyGrad.addColorStop(0.42, cols[1]);
    skyGrad.addColorStop(0.76, cols[2]);
    skyGrad.addColorStop(1, cols[3]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // Stars & Crescent Moon (fade out as dawn arrives)
    const nightAlpha = Math.max(0, 1 - sunriseProgress * 1.5);
    if (nightAlpha > 0.01) {
      ctx.save();
      for (const s of stars) {
        const tw = 0.4 + 0.6 * Math.sin(time * s.speed + s.phase);
        ctx.globalAlpha = nightAlpha * tw;
        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing Crescent Moon
      ctx.globalAlpha = nightAlpha;
      const mx = w * 0.82;
      const my = h * 0.14;
      const mr = Math.min(w, h) * 0.042;
      ctx.shadowColor = 'rgba(255, 232, 163, 0.85)';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = cols[0];
      ctx.beginPath();
      ctx.arc(mx + mr * 0.42, my - mr * 0.16, mr * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Rising HD Sun
    if (sunriseProgress > 0.05) {
      const sunX = w * 0.52;
      const sunR = Math.min(w, h) * 0.085;
      const sunY = horizonY + sunR * 0.8 - sunriseProgress * (h * 0.25);

      ctx.save();
      // Atmospheric corona glow
      const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 4.2);
      glow.addColorStop(0, `rgba(255, 244, 184, ${0.85 * sunriseProgress})`);
      glow.addColorStop(0.35, `rgba(255, 186, 118, ${0.42 * sunriseProgress})`);
      glow.addColorStop(1, 'rgba(255, 160, 120, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Sun disc clipped above horizon
      ctx.beginPath();
      ctx.rect(0, 0, w, horizonY);
      ctx.clip();

      const discGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunR);
      discGrad.addColorStop(0, '#fffdf0');
      discGrad.addColorStop(0.65, '#ffe066');
      discGrad.addColorStop(1, '#ff9e5e');
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Smooth Fluffy Clouds
    const cloudTop = lerpColor('#1b224a', '#fff6f0', sunriseProgress);
    const cloudBottom = lerpColor('#111636', '#ffc2d1', sunriseProgress);
    for (const c of clouds) {
      c.x += c.speed;
      if (c.x > w + 120) c.x = -140;

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      const cGrad = ctx.createLinearGradient(0, -18, 0, 16);
      cGrad.addColorStop(0, cloudTop);
      cGrad.addColorStop(1, cloudBottom);
      ctx.fillStyle = cGrad;
      ctx.globalAlpha = 0.72 + sunriseProgress * 0.2;

      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.arc(24, -6, 26, 0, Math.PI * 2);
      ctx.arc(52, 0, 20, 0, Math.PI * 2);
      ctx.arc(26, 8, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawOceanAndBeach(horizonY, shoreY) {
    const seaTop = lerpColor('#0a1836', '#2272b5', sunriseProgress);
    const seaBottom = lerpColor('#112a54', '#40a8db', sunriseProgress);

    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, shoreY);
    seaGrad.addColorStop(0, seaTop);
    seaGrad.addColorStop(1, seaBottom);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, horizonY, w, shoreY - horizonY + 12);

    // Shimmering Golden Sun Reflection on Waves
    if (sunriseProgress > 0.12) {
      const sunX = w * 0.52;
      ctx.save();
      for (let y = horizonY + 6; y < shoreY - 12; y += 6) {
        const progress = (y - horizonY) / (shoreY - horizonY);
        const width = 26 + progress * 90;
        const sway = Math.sin(time * 2.4 + y * 0.18) * (6 + progress * 10);
        ctx.globalAlpha = (0.55 - progress * 0.3) * sunriseProgress;
        ctx.fillStyle = y % 12 === 0 ? '#fff6bd' : '#ffd166';
        ctx.beginPath();
        ctx.roundRect(sunX - width / 2 + sway, y, width, 3.2, 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Gentle Rolling Ocean Wave Crests
    ctx.save();
    for (let row = 0; row < 4; row++) {
      const baseY = horizonY + ((shoreY - horizonY) * (row + 1)) / 5;
      ctx.strokeStyle = lerpColor('rgba(130,170,225,0.22)', 'rgba(255,250,235,0.42)', sunriseProgress);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 18) {
        const wy = baseY + Math.sin(x * 0.02 + time * 1.8 + row * 1.5) * 3.5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Sandy Beach with Curved Shore & Seafoam
    const sandLight = lerpColor('#2c243d', '#f7d89c', sunriseProgress);
    const sandDeep = lerpColor('#191426', '#d49d66', sunriseProgress);
    const waveOffset = Math.sin(time * 1.4) * 7;

    // Wet sand & foam curve
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, shoreY + waveOffset);
    for (let x = 0; x <= w; x += 20) {
      const cy = shoreY + waveOffset + Math.sin(x * 0.015 + time * 1.2) * 5;
      ctx.lineTo(x, cy);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();

    const sandGrad = ctx.createLinearGradient(0, shoreY, 0, h);
    sandGrad.addColorStop(0, sandLight);
    sandGrad.addColorStop(1, sandDeep);
    ctx.fillStyle = sandGrad;
    ctx.fill();

    // Soft white seafoam along shoreline
    ctx.strokeStyle = lerpColor('rgba(180,210,255,0.35)', 'rgba(255,252,245,0.85)', sunriseProgress);
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 0; x <= w; x += 20) {
      const cy = shoreY + waveOffset + Math.sin(x * 0.015 + time * 1.2) * 5;
      if (x === 0) ctx.moveTo(x, cy);
      else ctx.lineTo(x, cy);
    }
    ctx.stroke();
    ctx.restore();

    // Swaying HD Palm Tree on Left
    drawPalmTree(w * 0.09, shoreY + 34);

    // Cute Animated Crab on the Sand
    const crabX = w * 0.34 + Math.sin(time * 0.85) * 32;
    const crabY = shoreY + 46;
    drawCrab(crabX, crabY);
  }

  function drawPalmTree(baseX, baseY) {
    const trunkCol = lerpColor('#241a2e', '#7d5135', sunriseProgress);
    const leafCol = lerpColor('#143330', '#3fb870', sunriseProgress);
    const leafLight = lerpColor('#1d4742', '#5ce08d', sunriseProgress);
    const sway = Math.sin(time * 1.1) * 6;
    const topX = baseX + 26 + sway * 0.4;
    const topY = baseY - 108;

    ctx.save();
    ctx.strokeStyle = trunkCol;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(baseX + 8, baseY - 56, topX, topY);
    ctx.stroke();

    // Layered Curved Palm Fronds
    const angles = [-2.6, -2.0, -0.9, -0.35, 0.25];
    angles.forEach((ang, idx) => {
      const len = 46 + (idx % 2) * 10;
      const ex = topX + Math.cos(ang) * len + sway * 0.5;
      const ey = topY + Math.sin(ang) * len + 18;
      ctx.fillStyle = idx % 2 === 0 ? leafCol : leafLight;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo((topX + ex) / 2, Math.min(topY, ey) - 14, ex, ey);
      ctx.quadraticCurveTo((topX + ex) / 2, (topY + ey) / 2 + 6, topX, topY);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawCrab(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Little claws & eyes
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.lineTo(-12, -9);
    ctx.moveTo(7, -3);
    ctx.lineTo(12, -9);
    ctx.stroke();

    ctx.fillStyle = '#2b1628';
    ctx.beginPath();
    ctx.arc(-4, -3, 1.5, 0, Math.PI * 2);
    ctx.arc(4, -3, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFishermanAndNet(shoreY) {
    const boatX = w * 0.72;
    const boatY = shoreY - 34 + Math.sin(time * 1.7) * 4;
    const rock = Math.sin(time * 1.5) * 0.04;

    const wood = lerpColor('#2b1e2b', '#9c5c38', sunriseProgress);
    const woodDark = lerpColor('#1d141c', '#6e3d24', sunriseProgress);
    const shirt = lerpColor('#3c4a75', '#ff7b5c', sunriseProgress);
    const hat = lerpColor('#4f4359', '#ffd166', sunriseProgress);
    const skin = lerpColor('#7a6266', '#ffd2b3', sunriseProgress);

    ctx.save();
    ctx.translate(boatX, boatY);
    ctx.rotate(rock);

    // Fisherman
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.roundRect(-8, -26, 16, 20, 6);
    ctx.fill();

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, -33, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Cute Straw Hat
    ctx.fillStyle = hat;
    ctx.beginPath();
    ctx.ellipse(0, -38, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -40, 8, Math.PI, 0);
    ctx.fill();

    // Wooden Boat Hull
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.moveTo(-34, -6);
    ctx.lineTo(34, -6);
    ctx.quadraticCurveTo(28, 10, 0, 10);
    ctx.quadraticCurveTo(-28, 10, -34, -6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = woodDark;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();

    // Smooth Fishing Net Deployment Cycle (0..6.5s)
    const cycle = time % 6.5;
    const netColor = lerpColor('rgba(160,180,220,0.65)', 'rgba(255,248,220,0.88)', sunriseProgress);

    if (cycle < 1.8) {
      // Cast net in a graceful arc
      const p = cycle / 1.8;
      const startX = boatX - 10;
      const startY = boatY - 20;
      const targetX = boatX - 95;
      const targetY = boatY + 8;
      const curX = startX + (targetX - startX) * p;
      const curY = startY + (targetY - startY) * p - Math.sin(p * Math.PI) * 52;

      ctx.save();
      ctx.strokeStyle = netColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo((startX + curX) / 2, Math.min(startY, curY) - 24, curX, curY);
      ctx.stroke();

      // Expanding net bell
      const spread = 10 + p * 22;
      ctx.beginPath();
      ctx.ellipse(curX, curY, spread, spread * 0.45, -0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (p > 0.94 && droplets.length < 6) {
        for (let i = 0; i < 8; i++) {
          droplets.push({
            x: targetX + (Math.random() * 24 - 12),
            y: targetY,
            vx: Math.random() * 2.4 - 1.2,
            vy: -2 - Math.random() * 2,
            life: 1,
          });
        }
      }
    } else if (cycle < 5.0) {
      // Net floating & bobbing in the water
      const netX = boatX - 95;
      const netY = boatY + 10 + Math.sin(time * 2.2) * 2.5;
      ctx.save();
      ctx.strokeStyle = netColor;
      ctx.lineWidth = 1.5;

      // Rope from fisherman to net
      ctx.beginPath();
      ctx.moveTo(boatX - 8, boatY - 14);
      ctx.quadraticCurveTo(boatX - 48, boatY + 4, netX + 20, netY);
      ctx.stroke();

      // Mesh lines
      for (let i = -24; i <= 24; i += 8) {
        ctx.beginPath();
        ctx.moveTo(netX + i, netY - 6);
        ctx.lineTo(netX + i * 1.15, netY + 10);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(netX, netY + 2, 28, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      // Gently pulling net back in
      const p = (cycle - 5.0) / 1.5;
      const curX = boatX - 95 + p * 82;
      const curY = boatY + 10 - p * 22;
      ctx.save();
      ctx.strokeStyle = netColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(boatX - 8, boatY - 14);
      ctx.lineTo(curX, curY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(curX, curY, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Water Splash Droplets
    for (let i = droplets.length - 1; i >= 0; i--) {
      const d = droplets[i];
      ctx.save();
      ctx.globalAlpha = d.life;
      ctx.fillStyle = '#fff9eb';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      d.x += d.vx;
      d.y += d.vy;
      d.vy += 0.14;
      d.life -= 0.03;
      if (d.life <= 0) droplets.splice(i, 1);
    }
  }

  function drawFlyingBirds() {
    if (sunriseProgress < 0.18) return;
    const alpha = Math.min(1, (sunriseProgress - 0.18) * 1.6);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#331d3b';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';

    for (const b of birds) {
      b.x += b.speed;
      if (b.x > w + 40) {
        b.x = -40;
        b.y = h * (0.12 + Math.random() * 0.25);
      }

      const flap = Math.sin(time * 5.2 + b.phase) * 7 * b.scale;
      const wing = 12 * b.scale;
      const by = b.y + Math.sin(time * 1.8 + b.phase) * 5;

      ctx.beginPath();
      ctx.moveTo(b.x - wing, by - flap);
      ctx.quadraticCurveTo(b.x - wing * 0.5, by - flap * 0.9 - 4, b.x, by);
      ctx.quadraticCurveTo(b.x + wing * 0.5, by - flap * 0.9 - 4, b.x + wing, by - flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  function animate() {
    time += 0.016;
    if (sunriseStarted && sunriseProgress < 1) {
      sunriseProgress = Math.min(1, sunriseProgress + 0.0042);
    }

    const horizonY = h * 0.55;
    const shoreY = h * 0.77;

    drawSkyAndSun(horizonY);
    drawFlyingBirds();
    drawOceanAndBeach(horizonY, shoreY);
    drawFishermanAndNet(shoreY);

    requestAnimationFrame(animate);
  }

  shellBtn.addEventListener('click', () => {
    if (sunriseStarted) return;
    sunriseStarted = true;
    taskOverlay.classList.add('done');
    stage.classList.add('sunrise');

    playWakeChime();
    startWaveAudio();
    scheduleBirds();
    setTimeout(playBirdChirp, 1100);
  });

  replayBtn.addEventListener('click', () => {
    sunriseStarted = false;
    sunriseProgress = 0;
    stage.classList.remove('sunrise');
    taskOverlay.classList.remove('done');
  });

  window.addEventListener('resize', resize);
  resize();
  animate();
})();
