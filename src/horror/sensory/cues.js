// All event voices are short-lived sources routed through the same room,
// obstruction filter and stereo mix as local environmental sounds.
export function playCue(a, name, x, z, amount) {
  const lv = a.scape.level;
  const cam = a.eye;
  if (!lv || !cam || !Number.isFinite(x + z) || !(amount > 0)) return;
  const d = lv.wrapDelta(x - cam.x, z - cam.z);
  const px = cam.x + d.x,
    pz = cam.z + d.z;
  const occluded = !lv.lineOfSight(cam.x, cam.z, px, pz);
  const floor = lv.groundAt(px, pz);
  const y =
    name === 'tick' || name === 'crawl' || name === 'hiss'
      ? lv.wallH - 0.12
      : ['step', 'sole', 'palm', 'drip', 'scrape', 'metal', 'claw', 'snort'].includes(name)
        ? floor + 0.16
        : cam.y;
  const t = a.mixer.ctx.currentTime + 0.008;
  const out = a.mixer.synth.gain(1);
  out.connect(a.mixer.spot(px, y, pz, {
    occluded,
    send: Math.min(1.35, 0.36 + Math.hypot(d.x, d.z) * 0.055),
  }));
  out.gain.value = Math.min(amount, 1.35) * a.effects * (a.compressed ? 0.72 : 1);
  const noise = (at, freq, gain, decay, q = 1.2) =>
    a.mixer.synth.hit(out, t + at, { type: 'bandpass', freq, gain, decay, q });
  const tone = (at, f0, f1, gain, decay, type = 'sine', attack = 0.005) =>
    a.mixer.synth.tone(out, t + at, { type, f0, f1, gain, attack, decay });
  const rand = (low, high) => low + (high - low) * Math.random();
  switch (name) {
    case 'relay':
      noise(0, 1240, .65, .06);
      tone(.012, 228, 69, .27, .23);
      noise(.13, 640, .9, .29);
      tone(.132, 711, 703, .08, .82);
      break;
    case 'claw':
      // 두 번 걸리는 손톱. 두 번째는 느리게 힘이 풀리며 낮아진다.
      for (const [at, len] of [[0, .18], [.31, .42]]) {
        noise(at, 368, .49, .085);
        a.mixer.synth.noise(out, t + at, {
          filter: { type: 'bandpass', freq: [[0, 3110], [len, 640, 'exp']], q: 3.8 },
          gain: [[0, 0], [.014, .62], [len * .45, .28], [len * .64, .46], [len, 0]],
        });
        tone(at, 456, 162, .042, len, 'triangle');
      }
      break;
    case 'snort':
      a.mixer.synth.noise(out, t, {
        filter: { type: 'bandpass', freq: [[0, 280], [.23, 1350, 'exp']], q: 1.55 },
        gain: [[0, 0], [.11, .64], [.22, .31], [.24, 0]],
      });
      tone(.04, 72, 119, .1, .22, 'triangle', .09);
      break;
    case 'gasp':
      noise(0, 384, .77, .51, .85);
      noise(.1, 1530, .27, .32, 2.3);
      for (let i=0; i<12; i++) {
        const f = rand(86,155);
        tone(.021*i, f, f*2.4, .095, .097);
        noise(.24+.047*i, 540-i*23, .19, .21, 4);
      }
      break;
    case 'ratchet':
      // 태엽이 걸리고 도자기에 짧은 울림만 남는다.
      noise(0, 2260, .26, .027, 3);
      tone(.023, 1590, 1530, .075, .18);
      tone(.029, 2970, 2920, .032, .11);
      break;
    case 'sole':
      noise(0, 290, .23, .065);
      noise(.046, 920, .12, .13, 2);
      tone(.065, 132, 74, .05, .12);
      break;
    case 'palm':
      noise(0, 1240, .47, .05);
      tone(.001, 177, 59, .22, .12);
      noise(.05, 671, .24, .11, 3.4);
      noise(.093, 2650, .132, .086);
      break;
    case 'step':
      a.sfx.footstep(lv.surfaceAt(px, pz), 0.59, out);
      break;
    case 'metal':
      for (let i = 0; i < 3; ++i) {
        const at = [0, 0.23, 0.35][i];
        noise(at, 790, 0.39 / (i + 1), 0.068);
        for (const f of [348, 815, 1731]) tone(at, f, f * 0.994, 39 / ((i + 1) * f), 0.53);
      }
      break;
    case 'breath':
    case 'hiss': {
      const inhale = name === 'breath';
      const len = inhale ? rand(0.25, 0.43) : rand(0.7, 1.3);
      const air = a.mixer.ctx.createBufferSource();
      air.buffer = a.mixer.synth.noiseBuffer;
      const filter = a.mixer.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = inhale ? 2.1 : 0.75;
      filter.frequency.setValueAtTime(inhale ? 440 : 4300, t);
      filter.frequency.exponentialRampToValueAtTime(inhale ? 1370 : 1180, t + len);
      const gain = a.mixer.ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(inhale ? 0.23 : 0.18, t + len * (inhale ? 0.74 : 0.1));
      gain.gain.linearRampToValueAtTime(0, t + len);
      air.connect(filter).connect(gain).connect(out);
      air.start(t, Math.random() * 0.5);
      air.stop(t + len);
      if (inhale) tone(len * 0.6, 85, 144, 0.014, 0.1, 'sawtooth', 0.04);
      break;
    }
    case 'crawl':
      noise(0, 280, 0.29, 0.16, 0.7);
      noise(0.038, 2350, 0.095, 0.24, 3);
      tone(0.07, 175, 115, 0.052, 0.19, 'triangle');
      noise(0.22, 980, 0.23, 0.17, 2.5);
      break;
    case 'peel':
      // 손톱이 걸리고 한 박자 고요해진다.
      noise(.015, 490, .18, .21, .84);
      for (const at of [.46,.63]) {
        noise(at, 2880, .12, .043, 2.3);
        noise(at+.029, 817, .27, .13, 1.1);
        noise(at+.095, 426, .19, .09, .9);
      }
      break;
    case 'rip':
    case 'snap': {
      // 긴장한 쪽이 먼저 떨어지고, 두 번째에는 턱이 맞물린다.
      const last = name === 'snap';
      for (let i = 0; i < 13; i++) {
        const u = i/12;
        const at = .012 + u*(last ? .165 : .202) + rand(0,.009);
        noise(at, 2390 - 1400*u + rand(-250,250), .12+.16*Math.sin(Math.PI*u), rand(.027,.063), 1.75);
        noise(at+.008, 720-320*u, .23, .078, .93);
      }
      noise(.191, last ? 254 : 347, .44, .23, .85);
      if (last) {
        noise(.26, 3800, .3, .025, 4);
        noise(.297, 2470, .25, .022, 4);
      }
      break;
    }
    case 'scrape':
      for (let i = 0; i < 13; ++i) {
        const at = i * 0.043 + rand(0, 0.017);
        const press = Math.sin((Math.PI * (i + 1)) / 14);
        noise(at, 620 + 130 * i, 0.29 * press, 0.19, 3.2);
        tone(at, 138 + 85 * press, 127, 0.041 * press, 0.095, 'triangle');
      }
      noise(0.58, 310, 0.32, 0.14);
      break;
    case 'slam':
      tone(0, 117, 37, 0.34, 0.36);
      noise(0, 380, 0.58, 0.41, 0.7);
      noise(0.03, 1950, 0.31, 0.087);
      tone(0.14, 210, 133, 0.07, 0.28, 'triangle');
      noise(0.19, 4400, 0.11, 0.04);
      break;
    case 'drip':
      tone(0, rand(710, 940), 2370, 0.085, 0.049);
      noise(0.027, 1300, 0.1, 0.08);
      tone(0.1, rand(620, 830), 1190, 0.036, 0.04);
      break;
    case 'tick':
      noise(0, 2150, 0.25, 0.019, 3);
      noise(0.06, 4420, 0.18, 0.018, 5);
      tone(0, 121, 102, 0.054, 0.19, 'sawtooth');
      break;
    case 'paper':
      for (let i = 0; i < 9; ++i) noise(rand(0, 0.24), rand(1300, 3800), 0.094, rand(0.025, 0.077));
      break;
    case 'rewind':
      tone(0, 138, 610, 0.051, 0.61, 'triangle', 0.16);
      for (let i = 0; i < 11; i++) noise(i * (0.093 - i * 0.0035), 640 + i * 230, 0.17, 0.07);
      noise(0.7, 250, 0.31, 0.084);
      break;
    case 'scream': {
      // Unstable vocal folds. Resonances cut off before the room tail.
      const mouth = a.mixer.ctx.createGain();
      mouth.gain.setValueAtTime(0, t);
      mouth.gain.linearRampToValueAtTime(0.062, t + 0.19);
      mouth.gain.setValueAtTime(0.048, t + 0.49);
      mouth.gain.linearRampToValueAtTime(0, t + 0.502);
      mouth.connect(out);
      for (const f of [690, 1490, 2790]) {
        const vowel = a.mixer.ctx.createBiquadFilter();
        vowel.type = 'bandpass';
        vowel.frequency.value = f;
        vowel.Q.value = 4;
        vowel.connect(mouth);
        const cord = a.mixer.ctx.createOscillator();
        cord.type = 'sawtooth';
        cord.frequency.setValueAtTime(rand(295, 307), t);
        cord.frequency.exponentialRampToValueAtTime(rand(530, 558), t + 0.3);
        cord.frequency.linearRampToValueAtTime(rand(448, 480), t + 0.5);
        cord.connect(vowel);
        cord.start(t);
        cord.stop(t + 0.52);
      }
      noise(0.06, 1200, 0.21, 0.43);
      break;
    }
  }
}

// 급정지 마찰음과 엔티티 머리 위치에 따른 차폐 효과.
export function updateListening(a, dt, cam, player, entity) {
  const t = a.mixer.ctx.currentTime;
  const speed = player.vel.length();
  if (speed > 2.2) a.skid = true;
  if (speed < 0.54 && a.skid) {
    a.skid = false;
    if (!player.frozen) {
      a.mixer.synth.hit(a.mixer.sfx, t, { freq: player.inWater ? 630 : 1700, type: 'bandpass', gain: 0.079, decay: 0.17 });
      a.mixer.synth.hit(a.mixer.sfx, t + 0.06, { freq: 3340, type: 'bandpass', gain: 0.041, decay: 0.11 });
    }
  }
  if (!entity.active || !a.scape.level) return;
  a.sampleT -= dt;
  if (a.sampleT > 0) return;
  a.sampleT = 0.112;
  const source = entity.head.getWorldPosition(a.anchor);
  const distance = cam.distanceTo(source);
  const clear = a.scape.level.lineOfSight(cam.x, cam.z, source.x, source.z);
  // Leave enough high end for ceramic clicks and teeth behind a door.
  const cutoff = clear ? 2600 + 12000 / (1 + distance * 0.18) : 1300 + 1100 / (1 + distance * 0.22);
  a.voice.filter.frequency.setTargetAtTime(cutoff, t, 0.065);
  a.voice.out.gain.setTargetAtTime(clear ? 0.88 : 0.71, t, 0.08);
}
