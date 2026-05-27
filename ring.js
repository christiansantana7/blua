/* ============================================================
   BLUA — Three.js rings
   Two scenes:
     - hero ring: single floating ring with slow rotation
     - showcase ring: large ring tied to scroll progress
   Material: physically-based metal with subtle environment fakery
   ============================================================ */
(function () {
  if (typeof THREE === 'undefined') {
    console.warn('THREE not loaded');
    return;
  }

  // ----- Reusable: build a "smart ring" geometry -----
  // Outer torus with inner band + small sensor dots
  function buildRing({ outerR = 1.0, tube = 0.36, color = 0x6e7c8a, accent = 0x2563eb } = {}) {
    const group = new THREE.Group();

    // Main band — squarish cross-section so it looks like a ring, not a donut
    const segs = 128;
    const bandShape = new THREE.Shape();
    const tw = tube * 0.95;        // half-width
    const th = tube * 0.55;        // half-height (thickness, ring depth)
    const r = th * 0.4;
    bandShape.moveTo(-tw + r, -th);
    bandShape.lineTo(tw - r, -th);
    bandShape.quadraticCurveTo(tw, -th, tw, -th + r);
    bandShape.lineTo(tw, th - r);
    bandShape.quadraticCurveTo(tw, th, tw - r, th);
    bandShape.lineTo(-tw + r, th);
    bandShape.quadraticCurveTo(-tw, th, -tw, th - r);
    bandShape.lineTo(-tw, -th + r);
    bandShape.quadraticCurveTo(-tw, -th, -tw + r, -th);

    // Lathe-style: sweep the shape around the ring axis
    // We'll instead use a custom approach: extrude points along a circle
    const points = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // sample shape boundary
      const ang = t * Math.PI * 2;
      // We need a closed cross-section curve. Use a rounded rectangle as a series of points.
      points.push(new THREE.Vector2(
        outerR + tw * Math.cos(ang),
        th * Math.sin(ang)
      ));
    }
    // Actually use a TorusGeometry but with elliptical cross-section feel via scaling
    const bandGeo = new THREE.TorusGeometry(outerR, tube, 24, segs);
    bandGeo.scale(1, 1, 0.55); // squish the torus on Z to make it ring-like (thinner)

    const bandMat = new THREE.MeshStandardMaterial({
      color: color,
      metalness: 0.96,
      roughness: 0.22,
      envMapIntensity: 1.4
    });
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.rotation.x = Math.PI / 2; // lay it flat-ish so we see it from an angle
    group.add(band);

    // Inner highlight ring (the "polished" inner edge)
    const innerGeo = new THREE.TorusGeometry(outerR - tube * 0.45, tube * 0.06, 12, segs);
    innerGeo.scale(1, 1, 0.55);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, metalness: 0.6, roughness: 0.3, emissive: 0x111111
    });
    const innerEdge = new THREE.Mesh(innerGeo, innerMat);
    innerEdge.rotation.x = Math.PI / 2;
    innerEdge.position.y = tube * 0.28;
    group.add(innerEdge);
    const innerEdge2 = new THREE.Mesh(innerGeo, innerMat);
    innerEdge2.rotation.x = Math.PI / 2;
    innerEdge2.position.y = -tube * 0.28;
    group.add(innerEdge2);

    // Sensor dots on the inside (PPG/SpO2 simulation)
    const sensorGroup = new THREE.Group();
    sensorGroup.rotation.x = Math.PI / 2;
    group.add(sensorGroup);

    const sensorPositions = [
      { ang: 0,           color: 0x4ade80, emissive: true },  // green PPG
      { ang: Math.PI / 6, color: 0xff5c7a, emissive: true },  // red PPG
      { ang: -Math.PI / 6, color: 0x4a9eff, emissive: true }, // IR / accent
    ];
    sensorPositions.forEach((s) => {
      const dotGeo = new THREE.CircleGeometry(0.05, 24);
      const dotMat = new THREE.MeshBasicMaterial({
        color: s.color,
        transparent: true, opacity: 0.92
      });
      const dot = new THREE.Mesh(dotGeo, dotMat);
      const innerR = outerR - tube * 0.85;
      dot.position.set(Math.cos(s.ang) * innerR, Math.sin(s.ang) * innerR, 0);
      // face inward (towards the ring center)
      dot.lookAt(0, 0, 0);
      // Halo glow plane
      const haloMat = new THREE.MeshBasicMaterial({
        color: s.color, transparent: true, opacity: 0.18
      });
      const halo = new THREE.Mesh(new THREE.CircleGeometry(0.11, 24), haloMat);
      halo.position.copy(dot.position);
      halo.lookAt(0, 0, 0);
      sensorGroup.add(halo);
      sensorGroup.add(dot);
    });

    return group;
  }

  // ----- Fake env map via a gradient cube texture (light environment) -----
  function makeEnvTexture(renderer) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    // Light "sky-to-floor" gradient — top warm white, middle blue, bottom warm shadow
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0,   '#FFFFFF');
    g.addColorStop(0.35, '#EAF1FA');
    g.addColorStop(0.55, '#C8DCF1');
    g.addColorStop(0.75, '#7FB3F0');
    g.addColorStop(1,   '#2563EB');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Bright key light
    const r1 = ctx.createRadialGradient(size * 0.28, size * 0.22, 4, size * 0.28, size * 0.22, 110);
    r1.addColorStop(0, 'rgba(255,255,255,1)');
    r1.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r1;
    ctx.fillRect(0, 0, size, size);
    // Soft fill on the opposite side
    const r2 = ctx.createRadialGradient(size * 0.78, size * 0.62, 4, size * 0.78, size * 0.62, 130);
    r2.addColorStop(0, 'rgba(180, 220, 255, 0.55)');
    r2.addColorStop(1, 'rgba(180, 220, 255, 0)');
    ctx.fillStyle = r2;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace || 3001;
    return tex;
  }

  // ----- Generic scene setup -----
  function setupScene(canvas, { camZ = 4.5 } = {}) {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    if (renderer.outputColorSpace !== undefined) {
      renderer.outputColorSpace = THREE.SRGBColorSpace || 3001;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, camZ);

    // Lights — soft daylight
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(3, 4, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x2563eb, 0.9);
    rim.position.set(-4, -1, -2);
    scene.add(rim);
    const fill = new THREE.PointLight(0x0ea5e9, 0.5, 12);
    fill.position.set(2, -3, 3);
    scene.add(fill);

    const envTex = makeEnvTexture(renderer);
    scene.environment = envTex;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    return { renderer, scene, camera, resize };
  }

  // ============================================================
  // HERO RING — slow autorotate, positioned to the right
  // ============================================================
  function initHeroRing() {
    const canvas = document.getElementById('hero-canvas');
    if (!canvas) return;
    const { renderer, scene, camera } = setupScene(canvas, { camZ: 5.5 });
    const ring = buildRing({ outerR: 0.95, tube: 0.28 });
    // Shift the ring to the right side of the frame; on narrow screens, recenter.
    function placeRing() {
      const aspect = canvas.clientWidth / canvas.clientHeight;
      if (aspect > 1.1) {
        ring.position.x = 1.4;  // push right
        ring.position.y = 0.05;
      } else {
        ring.position.x = 0;
        ring.position.y = -0.3;
      }
    }
    placeRing();
    ring.rotation.x = -0.45;
    ring.rotation.y = 0.5;
    scene.add(ring);
    window.addEventListener('resize', placeRing);

    let mouseX = 0, mouseY = 0;
    window.addEventListener('pointermove', (e) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 0.25;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 0.18;
    });

    const t0 = performance.now();
    function frame() {
      const now = performance.now();
      const dt = (now - t0) / 1000;
      ring.rotation.z = -0.35 + Math.sin(dt * 0.4) * 0.06;
      ring.rotation.y += 0.0035;
      ring.rotation.x += (((-0.45) + mouseY * 0.4) - ring.rotation.x) * 0.04;
      // floating bob
      const bobBase = (canvas.clientWidth / canvas.clientHeight > 1.1) ? 0.05 : -0.3;
      ring.position.y = bobBase + Math.sin(dt * 0.8) * 0.08;
      camera.position.x += (mouseX * 0.6 - camera.position.x) * 0.04;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    frame();
  }

  // ============================================================
  // SHOWCASE RING — scroll-driven rotation
  // ============================================================
  function initShowcaseRing() {
    const canvas = document.getElementById('showcase-canvas');
    if (!canvas) return;
    const { renderer, scene, camera } = setupScene(canvas, { camZ: 3.6 });

    const ring = buildRing({ outerR: 1.05, tube: 0.36 });
    ring.position.y = 0;
    scene.add(ring);

    // Track scroll progress for the ring section
    const section = document.getElementById('ring-section');

    function getProgress() {
      if (!section) return 0;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when section top hits bottom of viewport, 1 when section bottom hits top
      const total = rect.height + vh;
      const passed = vh - rect.top;
      return Math.max(0, Math.min(1, passed / total));
    }

    function frame() {
      const p = getProgress();
      // Make the ring rotate ~1.25 full turns over the section scroll
      ring.rotation.y = p * Math.PI * 2.5;
      ring.rotation.x = -0.45 + (p - 0.5) * 0.5;
      ring.rotation.z = Math.sin(p * Math.PI) * 0.15;
      // Slight scale-in at start
      const s = 0.85 + Math.min(1, p * 2) * 0.18;
      ring.scale.setScalar(s);

      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    frame();
  }

  // Kick off when DOM ready
  function start() {
    initHeroRing();
    initShowcaseRing();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
