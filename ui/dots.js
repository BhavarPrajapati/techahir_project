// The background and banner use the same animation clock and pause control.
function createDotField(canvas) {
  const ctx = canvas.getContext('2d');
  const pointer = {x: 0, y: 0, strength: 0, active: false};
  let width, height, step, clock = 0, ripple = null, running = false;
  let dots = [];

  // Each dot reuses a small pre-rendered texture, including its soft halo.
  function sprite(colour) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 48;
    const pen = tile.getContext('2d');
    const glow = pen.createRadialGradient(24, 24, 0, 24, 24, 24);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(.12, colour);
    glow.addColorStop(.20, colour);
    glow.addColorStop(.25, colour + '49');
    glow.addColorStop(.52, colour + '12');
    glow.addColorStop(1, colour + '00');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, 48, 48);
    return tile;
  }
  const night = ['#ac84ff', '#8e94ff', '#5baaff', '#55e6e3'].map(sprite);
  const day = ['#7550dc', '#605ce3', '#2874cd', '#098990'].map(sprite);

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    // Bound both pixel area and dot count on high-DPI and wide monitors.
    const scale = Math.min(devicePixelRatio, 1.75, Math.sqrt(3600000 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const spacing = Math.max(width < 730 ? 14 : 17, Math.sqrt(width * height / 5600));
    step = width / Math.ceil(width / spacing);
    dots = [];
    for (let y = step / 2; y < height + step; y += step) {
      for (let x = step / 2; x < width; x += step) {
        const side = Math.abs(2 * x / width - 1);
        const seed = Math.sin(x * 12.99 + y * 4.17) * 43758.5;
        const k = seed - Math.floor(seed);
        const hue = Math.min(3, Math.floor(2.7 * x / width + .75 * k));
        dots.push({x, y, k, hue, edge: side ** 3, phase: x * .011 + y * .014});
      }
    }
    draw(0);
  }

  function draw(dt) {
    clock += dt;
    const palette = document.documentElement.dataset.theme === 'light' ? day : night;
    const age = ripple ? (clock - ripple.start) / 1.35 : 1;
    if (age >= 1) ripple = null;
    pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * Math.min(1, dt * 8);
    ctx.clearRect(0, 0, width, height);
    for (const {x, y, k, hue, edge, phase} of dots) {
      // Gently bend the grid along moving diagonal wave fronts.
      const tide = Math.sin(phase + Math.sin(y * .008 + clock * .65) - clock * 1.12);
      const crest = ((1 + tide) * .5) ** 5;
      const twinkle = k > .9 ? (.5 + .5 * Math.sin(phase * 5 + clock * 2.2)) ** 4 : 0;
      const drift = Math.sin(x * .012 - y * .006 + clock * .76);
      let px = x + (2 + edge * 2) * drift;
      let py = y + (2 + edge * 3) * tide;
      let light = (.18 + .16 * k + .34 * crest + .43 * twinkle) * (.58 + .62 * edge);

      if (pointer.strength > .01) {
        const dx = x - pointer.x, dy = y - pointer.y;
        const proximity = Math.max(0, 1 - (dx * dx + dy * dy) / 27000) ** 3 * pointer.strength;
        px += dx * .18 * proximity;
        py += dy * .18 * proximity;
        light += .63 * proximity;
      }
      if (ripple) {
        const dx = x - ripple.x, dy = y - ripple.y;
        const distance = Math.sqrt(dx * dx + dy * dy) || 1;
        const offset = (distance - age * ripple.radius) / 48;
        if (Math.abs(offset) < 1) {
          const pulse = (1 - offset * offset) ** 2 * (1 - age);
          px += 7 * dx / distance * pulse;
          py += 7 * dy / distance * pulse;
          light += .86 * pulse;
        }
      }
      const size = 7 + 14 * Math.min(1, light);
      ctx.globalAlpha = Math.min(1, light);
      ctx.drawImage(palette[hue], px - size / 2, py - size / 2, size, size);
    }
  }

  window.addEventListener('pointermove', event => {
    if (!running || event.pointerType === 'touch') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  }, {passive: true});
  document.documentElement.addEventListener('pointerleave', () => pointer.active = false);
  window.addEventListener('pointerdown', event => {
    if (!running || event.button !== 0 || event.target.closest('#motion')) return;
    ripple = {x: event.clientX, y: event.clientY, start: clock, radius: Math.min(width, 530)};
  }, {passive: true});
  new ResizeObserver(resize).observe(canvas);
  new MutationObserver(() => draw(0)).observe(document.documentElement, {attributeFilter: ['data-theme']});
  resize();
  return {
    draw,
    setRunning(value) {
      running = value;
      if (!value) pointer.active = false;
    }
  };
}
