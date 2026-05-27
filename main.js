/* ============================================================
   BLUA — main interactivity
   - Lenis smooth scroll
   - GSAP + ScrollTrigger reveals
   - Custom cursor (dot + outline)
   - Number counters
   - Hero split-word reveal
   - Chat message stagger
   - SVG path drawing (problem dots)
   - Sleep bars fill
   - Steps bars animate
   ============================================================ */
(function () {
  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  // ---------- Lenis smooth scroll ----------
  let lenis = null;
  if (typeof Lenis !== 'undefined') {
    lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      smoothTouch: false
    });
    function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
    requestAnimationFrame(raf);
  }

  // ---------- GSAP setup ----------
  if (typeof gsap === 'undefined') { console.warn('gsap missing'); return; }
  gsap.registerPlugin(ScrollTrigger);

  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
  }

  // ---------- Custom cursor ----------
  const dot = $('.cursor-dot');
  const ring = $('.cursor-ring');
  if (dot && ring && !matchMedia('(pointer: coarse)').matches) {
    let x = innerWidth / 2, y = innerHeight / 2;
    let rx = x, ry = y;
    window.addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; });
    function tick() {
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%,-50%)`;
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%,-50%)`;
      requestAnimationFrame(tick);
    }
    tick();

    // hover state
    document.addEventListener('pointerover', (e) => {
      const t = e.target;
      if (t.closest('a, button, input, .alert-card, .dash-card, .doc')) {
        ring.classList.add('hover');
      } else {
        ring.classList.remove('hover');
      }
    });
  }

  // ---------- Nav scroll state ----------
  const nav = $('.nav');
  const onScroll = () => {
    if (window.scrollY > 40) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // ---------- Split words ----------
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map(w => `<span class="split-word"><span>${w}</span></span>`).join(' ');
    // Initial state: spans pushed down inside the overflow:hidden wrapper
    gsap.set(el.querySelectorAll('.split-word > span'), { yPercent: 115 });
  }
  $$('.hero h1.h-display, .reveal-h').forEach(splitWords);

  // ---------- Hero entry ----------
  // Make sure kicker/tagline start hidden (so they don't flash before timeline runs)
  gsap.set(['.hero .kicker', '.hero-tagline', '.hero-meta'], { opacity: 0, y: 14 });

  const heroTl = gsap.timeline({ delay: 0.2 });
  heroTl.to('.hero h1.h-display .split-word > span', {
    yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08
  })
  .to('.hero .kicker', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '<0.05')
  .to('.hero-tagline', { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' }, '-=0.7')
  .to('.hero-meta', { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, '-=0.4');

  // ---------- Section reveals ----------
  $$('.reveal').forEach((el) => {
    gsap.to(el, {
      opacity: 1, y: 0,
      duration: 1.0, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' }
    });
  });
  $$('.reveal-x').forEach((el) => {
    gsap.to(el, {
      opacity: 1, x: 0,
      duration: 1.0, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' }
    });
  });
  // Group word splits in section headings (not the hero — that one already ran)
  $$('.reveal-h').forEach((heading) => {
    const spans = heading.querySelectorAll('.split-word > span');
    if (!spans.length) return;
    gsap.to(spans, {
      yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.06,
      scrollTrigger: { trigger: heading, start: 'top 85%' }
    });
  });

  // ---------- Stagger children helper ----------
  $$('[data-stagger]').forEach((parent) => {
    const items = Array.from(parent.children);
    gsap.from(items, {
      opacity: 0, y: 24,
      duration: 0.9, ease: 'power3.out',
      stagger: 0.08,
      scrollTrigger: { trigger: parent, start: 'top 82%' }
    });
  });

  // ---------- Number counters ----------
  function animateCounter(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || '0');
    const obj = { v: 0 };
    gsap.to(obj, {
      v: target, duration: 1.6, ease: 'power2.out',
      onUpdate: () => { el.textContent = obj.v.toFixed(decimals); },
      scrollTrigger: { trigger: el, start: 'top 88%' }
    });
  }
  $$('[data-count]').forEach(animateCounter);

  // ---------- BPM live chart (cosmetic ECG line) ----------
  (function bpmChart() {
    const svg = $('#bpm-svg');
    if (!svg) return;
    const w = 480, h = 120;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    let phase = 0;
    const pathBg = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathBg.setAttribute('stroke', 'rgba(255,92,122,0.15)');
    pathBg.setAttribute('stroke-width', '1');
    pathBg.setAttribute('fill', 'none');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('stroke', '#FF5C7A');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(pathBg);
    svg.appendChild(path);

    // baseline grid
    for (let i = 1; i < 4; i++) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', 0); line.setAttribute('x2', w);
      line.setAttribute('y1', (h / 4) * i); line.setAttribute('y2', (h / 4) * i);
      line.setAttribute('stroke', 'rgba(255,255,255,0.04)');
      line.setAttribute('stroke-width', '1');
      svg.appendChild(line);
    }

    // Generate ECG-like wave
    function genWave(offset) {
      const pts = [];
      const beatLen = 80;
      const numPts = w + beatLen;
      for (let x = 0; x < numPts; x++) {
        const local = ((x + offset) % beatLen);
        let y = h / 2;
        if (local > 30 && local < 36)      y -= 32; // R spike up
        else if (local >= 36 && local < 40) y += 22; // S dip
        else if (local >= 40 && local < 44) y -= 6;
        else                                y += (Math.sin((x + offset) * 0.2) * 1.6);
        pts.push([x - 30, y]);
      }
      return pts;
    }
    function toPath(pts) {
      return 'M ' + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ');
    }

    pathBg.setAttribute('d', toPath(genWave(0)));
    function tick() {
      phase = (phase + 1.6) % 80;
      path.setAttribute('d', toPath(genWave(phase)));
      requestAnimationFrame(tick);
    }
    tick();
  })();

  // ---------- Sleep bars: fill on view ----------
  $$('.sleep-bar').forEach((bar) => {
    const fill = bar.querySelector('.fill');
    const pct = parseFloat(bar.dataset.pct || '0');
    gsap.fromTo(fill, { width: '0%' }, {
      width: pct + '%', duration: 1.3, ease: 'power3.out',
      scrollTrigger: { trigger: bar, start: 'top 85%' }
    });
  });

  // ---------- Activity rings (SpO2 + atividade) ----------
  $$('.activity-ring').forEach((ring) => {
    const pct = parseFloat(ring.dataset.pct || '0');
    const r = parseFloat(ring.getAttribute('r'));
    const c = 2 * Math.PI * r;
    ring.setAttribute('stroke-dasharray', c);
    ring.setAttribute('stroke-dashoffset', c);
    gsap.to(ring, {
      attr: { 'stroke-dashoffset': c - (c * pct / 100) },
      duration: 1.6, ease: 'power3.out',
      scrollTrigger: { trigger: ring.closest('.dash-card'), start: 'top 85%' }
    });
  });

  // ---------- Steps bars random heights ----------
  $$('.steps-bars').forEach((wrap) => {
    const bars = wrap.querySelectorAll('span');
    const heights = [22, 35, 48, 62, 75, 88, 70, 52, 40, 58, 78, 92, 80, 64];
    bars.forEach((b, i) => {
      const h = heights[i] || 40;
      gsap.fromTo(b, { height: '6%' }, {
        height: h + '%', duration: 0.8, ease: 'power3.out',
        delay: i * 0.04,
        scrollTrigger: { trigger: wrap, start: 'top 85%' }
      });
    });
  });

  // ---------- Problem section: connecting dots animation ----------
  (function connectingDots() {
    const stage = $('#problem-stage');
    if (!stage) return;
    const svg = stage.querySelector('svg');
    if (!svg) return;
    const dots = svg.querySelectorAll('.data-dot');
    const lines = svg.querySelectorAll('.connect-line');
    const center = svg.querySelector('#center-pulse');

    // dots initial: scattered, faint
    gsap.set(dots, { opacity: 0, scale: 0.4, transformOrigin: 'center' });
    gsap.set(lines, { strokeDashoffset: (i, t) => t.getTotalLength(), opacity: 0 });
    if (center) gsap.set(center, { opacity: 0, scale: 0.2, transformOrigin: 'center' });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: stage,
        start: 'top 75%',
        end: 'bottom 30%',
        scrub: 0.8
      }
    });
    tl.to(dots, { opacity: 1, scale: 1, duration: 0.4, stagger: 0.04, ease: 'power2.out' })
      .to(lines, { strokeDashoffset: 0, opacity: 0.65, duration: 0.6, stagger: 0.03, ease: 'power2.out' }, '+=0.1')
      .to(center, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2)' }, '-=0.3');

    // set dasharray to lines
    lines.forEach((l) => {
      const len = l.getTotalLength();
      l.setAttribute('stroke-dasharray', len);
    });
  })();

  // ---------- Chat: progressively reveal messages ----------
  (function chatReveal() {
    const chat = $('#chat');
    if (!chat) return;
    const items = chat.querySelectorAll('.msg, .typing, .msg-time');
    gsap.set(items, { opacity: 0, y: 14 });
    ScrollTrigger.create({
      trigger: chat,
      start: 'top 75%',
      once: true,
      onEnter: () => {
        items.forEach((item, i) => {
          gsap.to(item, {
            opacity: 1, y: 0,
            duration: 0.5, ease: 'power3.out',
            delay: i * 0.45
          });
        });
      }
    });
  })();

  // ---------- Docs: float in, then continuous gentle bob ----------
  (function docsAbsorb() {
    const pile = $('.docs-pile');
    if (!pile) return;
    const docs = pile.querySelectorAll('.doc');
    const beam = $('.absorb-beam');

    gsap.from(docs, {
      opacity: 0, y: 30,
      duration: 1.0, ease: 'power3.out',
      stagger: 0.12,
      scrollTrigger: { trigger: pile, start: 'top 80%' }
    });

    // Continuous bob — just translate, no rotation (preserves CSS rotate)
    docs.forEach((d, i) => {
      gsap.to(d, {
        y: '-=10',
        duration: 3 + i, ease: 'sine.inOut',
        yoyo: true, repeat: -1
      });
    });

    if (beam) {
      gsap.to(beam, {
        opacity: 1, x: '+=120',
        duration: 1.8, ease: 'power2.inOut',
        repeat: -1, yoyo: false,
        scrollTrigger: { trigger: pile, start: 'top 70%' }
      });
    }
  })();

  // Refresh ScrollTrigger after fonts load
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
})();
