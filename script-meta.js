(function () {
  'use strict';

  // при перезагрузке всегда возвращаемся в начало
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('pageshow', () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  });
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

  const THREE = window.THREE;
  const { Engine, Bodies, Body, Composite, Constraint } = window.Matter;

  const introStage = document.getElementById('introStage');
  const heroWords = Array.from(document.querySelectorAll('.hero-word'));
  const starCanvas = document.getElementById('starCanvas');
  const siteHeader = document.getElementById('siteHeader');
  const cordRope = document.getElementById('cordRope');
  const cordHandle = document.getElementById('cordHandle');
  const stageSection = document.getElementById('stageSection');
  const heroStage = document.getElementById('heroStage');

  /* ================================================================
     ПОДГОНКА ШРИФТА
     ================================================================ */
  function fitHeroFont() {
    if (!heroStage) return;

    const sr = heroStage.getBoundingClientRect();
    if (sr.width < 1 || sr.height < 1) return;

    heroStage.style.setProperty('--hero-fs', '100px');

    let maxW = 0, maxH = 0;
    heroWords.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > maxW) maxW = r.width;
      if (r.height > maxH) maxH = r.height;
    });

    if (maxW < 1 || maxH < 1) return;

    const TARGET_W = 0.72;
    const TARGET_H = 0.35;

    const scaleW = (sr.width * TARGET_W) / maxW;
    const scaleH = (sr.height * TARGET_H) / maxH;
    const scale = Math.min(scaleW, scaleH);

    const fs = Math.max(16, 100 * scale);
    heroStage.style.setProperty('--hero-fs', fs + 'px');
  }

  fitHeroFont();
  addEventListener('resize', fitHeroFont);

  /* ================================================================
     THREE.JS — звезда
     ================================================================ */

  const rOut = 0.5, rIn = 0.36;
  const pts = [
    [ rOut,  rOut], [ rIn, 0.0], [ rOut, -rOut], [0.0, -rIn],
    [-rOut, -rOut], [-rIn, 0.0], [-rOut,  rOut], [0.0,  rIn]
  ];
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.30,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 3,
    steps: 1
  });
  geo.center();

  const mat = new THREE.MeshStandardMaterial({
    color: 0x1a1aff,
    metalness: 0.18,
    roughness: 0.42
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Star3D';

  const scene = new THREE.Scene();
  scene.add(mesh);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d9d9, 1.35));

  const dir = new THREE.DirectionalLight(0xffffff, 1.1);
  dir.position.set(2.5, 3, 4);
  scene.add(dir);

  const fill = new THREE.DirectionalLight(0x1a1aff, 0.5);
  fill.position.set(-3, -1, -2);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(1.8, 0.95, 12);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ canvas: starCanvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0xffffff, 0);

  function resize() {
    const rect = starCanvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (camera.aspect < 1) {
      camera.position.set(1.8, 0.95, 12 / camera.aspect * 0.8);
    } else {
      camera.position.set(1.8, 0.95, 7);
    }
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);

  const follow = { x: 0, y: 0 };
  const pointer = { nx: 0, ny: 0, lastMove: -99999 };

  addEventListener('pointermove', (e) => {
    pointer.nx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ny = (e.clientY / innerHeight) * 2 - 1;
    pointer.lastMove = performance.now();
  }, { passive: true });

  let currentT = 0;
  let starVisible = true;
  let burstDone = false;

  /* ================================================================
     КЛИК ПО ЗВЕЗДЕ + БЛОКИРОВКА СКРОЛЛА
     ================================================================ */
  const raycaster = new THREE.Raycaster();
  const pointerVec = new THREE.Vector2();

  const scrollLock = () => {
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  };
  const scrollUnlock = () => {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  };
  scrollLock();

  const clickStart = { x: 0, y: 0, t: 0, active: false };

  function onPointerDown(e) {
    if (burstDone) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    clickStart.x = e.clientX;
    clickStart.y = e.clientY;
    clickStart.t = performance.now();
    clickStart.active = true;
  }

  function onPointerUp(e) {
    if (!clickStart.active || burstDone) return;
    clickStart.active = false;

    const dx = e.clientX - clickStart.x;
    const dy = e.clientY - clickStart.y;
    const dist = Math.hypot(dx, dy);
    const dt = performance.now() - clickStart.t;

    if (dist > 8 || dt > 600) return;

    const rect = starCanvas.getBoundingClientRect();
    pointerVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerVec, camera);
    const hits = raycaster.intersectObject(mesh, true);

    if (hits.length > 0) {
      burstDone = true;
      starVisible = false;
      mesh.visible = false;
      scrollUnlock();
      introStage.classList.add('hidden');
      document.body.classList.remove('intro-lock');
      fitHeroFont();
      startPhysicsBurst();
      setTimeout(() => { introStage.style.display = 'none'; }, 400);
    }
  }

  starCanvas.addEventListener('pointerdown', onPointerDown);
  starCanvas.addEventListener('pointerup', onPointerUp);
  starCanvas.addEventListener('pointercancel', () => { clickStart.active = false; });

  /* ================================================================
     ВЕРЁВКА
     ================================================================ */
  const cord = {
    restLength: 60,
    openLength: 130,      // длина верёвки, когда шапка открыта
    currentLength: 60,
    velocity: 0,
    targetLength: 60,
    isPulling: false,
    pointerId: null,
    pointerStartY: 0,
    opened: false,
    minLength: 40,
    maxLength: 420,
    openThreshold: 140,   // порог открытия (должен быть > openLength)
    raf: null,
    lastTime: 0
  };

  function updateCordVisual() {
    const len = Math.max(cord.minLength, Math.min(cord.maxLength, cord.currentLength));
    cordRope.style.height = len + 'px';
    const swing = (cord.targetLength - cord.currentLength) * 0.12;
    cordHandle.style.transform = `translateY(${swing}px)`;
  }

  function springStep(t) {
    const dt = Math.min(0.033, (t - cord.lastTime) / 1000 || 0.016);
    cord.lastTime = t;

    const k = 180;
    const damping = 14;
    const force = -k * (cord.currentLength - cord.targetLength);
    cord.velocity += force * dt;
    cord.velocity *= Math.max(0, 1 - damping * dt);
    cord.currentLength += cord.velocity * dt;

    updateCordVisual();
    cord.raf = requestAnimationFrame(springStep);
  }

  function startCordSpring() {
    if (cord.raf) return;
    cord.lastTime = performance.now();
    cord.raf = requestAnimationFrame(springStep);
  }

  cordHandle.addEventListener('pointerdown', (e) => {
    cord.isPulling = true;
    cord.pointerId = e.pointerId;
    cord.pointerStartY = e.clientY;
    cordHandle.setPointerCapture(e.pointerId);
    e.preventDefault();
  });

  cordHandle.addEventListener('pointermove', (e) => {
    if (!cord.isPulling || e.pointerId !== cord.pointerId) return;
    const dy = e.clientY - cord.pointerStartY;
    const target = cord.restLength + dy * 2.2;
    cord.targetLength = Math.max(cord.minLength, Math.min(cord.maxLength, target));
    startCordSpring();
  });

  function releaseCord(e) {
    if (!cord.isPulling || e.pointerId !== cord.pointerId) return;
    cord.isPulling = false;
    cord.pointerId = null;

    const len = cord.currentLength;

    if (!cord.opened) {
      if (len > cord.openThreshold) {
        cord.opened = true;
        siteHeader.classList.add('visible');
      }
    } else {
      if (len > cord.openThreshold) {
        cord.opened = false;
        siteHeader.classList.remove('visible');
      }
    }

    // при открытой шапке верёвка остаётся длиннее
    cord.targetLength = cord.opened ? cord.openLength : cord.restLength;
    startCordSpring();
  }

  cordHandle.addEventListener('pointerup', releaseCord);
  cordHandle.addEventListener('pointercancel', releaseCord);

  cordHandle.addEventListener('dblclick', () => {
    cord.opened = !cord.opened;
    if (cord.opened) {
      siteHeader.classList.add('visible');
      cord.targetLength = cord.openLength;
    } else {
      siteHeader.classList.remove('visible');
      cord.targetLength = cord.restLength;
    }
    startCordSpring();
  });

  /* ================================================================
     MATTER.JS — физика слов
     ================================================================ */

  const WORD_WEIGHTS = {
    "комьюнити": 900,
    "креативность": 1200,
    "создание": 800,
    "работа": 600,
    "программирование": 1600,
    "мы": 200,
    "дизайн": 600,
    "брендбуки": 900,
    "новое": 500
  };

  const GRAM_TO_MATTER = 1 / 1000;
  const COLLISION_POINT_SIZE = 6;

  const CATEGORY_WALL       = 0x0001;
  const CATEGORY_WORD       = 0x0002;
  const CATEGORY_WORD_POINT = 0x0004;

  let physicsEngine = null;
  let physicsWorld = null;
  let wordBodies = [];
  let activeNail = null;
  let activeWord = null;
  let activePointerId = null;
  let physicsRunning = false;
  let lastNailX = 0, lastNailY = 0;

  function clampToStage(x, y) {
    const sr = stageSection.getBoundingClientRect();
    const pad = 4;
    return {
      x: Math.max(sr.left + pad, Math.min(sr.left + sr.width - pad, x)),
      y: Math.max(sr.top + pad, Math.min(sr.top + sr.height - pad, y))
    };
  }

  function createNailAt(worldX, worldY, item) {
    const p = clampToStage(worldX, worldY);
    lastNailX = p.x;
    lastNailY = p.y;

    const body = item.body;

    const leverX = Math.abs(p.x - body.position.x);
    const halfW = Math.max(1, item.w / 2);
    const leverNorm = Math.min(1, leverX / halfW);

    const stiffness = 0.35 + (1 - leverNorm) * 0.55;
    const damping = 0.08 + leverNorm * 0.16;
    const length = leverNorm * 8;

    const local = {
      x: p.x - body.position.x,
      y: p.y - body.position.y
    };

    const c = Constraint.create({
      pointA: { x: p.x, y: p.y },
      bodyB: body,
      pointB: local,
      stiffness,
      damping,
      length,
      render: { visible: false }
    });
    Composite.add(physicsWorld, c);
    return c;
  }

  function rebuildWalls() {
    const walls = Array.from(document.querySelectorAll('.hero-stage .wall'));
    const bodies = [];
    const EXTRA = 40;

    walls.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;

      const kind = el.dataset.wall || '';
      let cx = r.left + r.width / 2;
      let cy = r.top + r.height / 2;
      let w = r.width;
      let h = r.height;

      if (kind === 'left')   { w += EXTRA; cx -= EXTRA / 2; }
      if (kind === 'right')  { w += EXTRA; cx += EXTRA / 2; }
      if (kind === 'bottom') { h += EXTRA; cy += EXTRA / 2; }

      bodies.push(Bodies.rectangle(cx, cy, w, h, {
        isStatic: true,
        friction: 0.8,
        frictionStatic: 1,
        restitution: 0.1,
        slop: 0.02,
        label: 'wall-' + kind,
        collisionFilter: {
          category: CATEGORY_WALL,
          mask: CATEGORY_WORD | CATEGORY_WORD_POINT
        }
      }));
    });

    return bodies;
  }

  function createWordBody(item, centerX, centerY, text, mass) {
    const { w, h } = item;
    const area = Math.max(1, w * h);
    const density = mass / area;

    const body = Bodies.rectangle(centerX, centerY, w, h, {
      density,
      restitution: 0.3,
      friction: 0.7,
      frictionStatic: 1.5,
      frictionAir: 0.02,
      slop: 0.02,
      label: 'word-' + text,
      collisionFilter: {
        category: CATEGORY_WORD,
        mask: CATEGORY_WORD | CATEGORY_WALL
      }
    });
    Composite.add(physicsWorld, body);

    const halfW = w / 2 - COLLISION_POINT_SIZE / 2;
    const halfH = h / 2 - COLLISION_POINT_SIZE / 2;

    const offsets = [
      { x: -halfW, y: -halfH },
      { x:  halfW, y: -halfH },
      { x: -halfW, y:  halfH },
      { x:  halfW, y:  halfH },
      { x: 0,      y: -halfH },
      { x: 0,      y:  halfH }
    ];

    const points = offsets.map((off) => {
      const pBody = Bodies.rectangle(
        centerX + off.x, centerY + off.y,
        COLLISION_POINT_SIZE, COLLISION_POINT_SIZE,
        {
          restitution: 0.4,
          friction: 0.7,
          frictionStatic: 1,
          frictionAir: 0.01,
          density: 0.0001,
          slop: 0.02,
          label: 'word-point',
          collisionFilter: {
            category: CATEGORY_WORD_POINT,
            mask: CATEGORY_WALL
          }
        }
      );

      Composite.add(physicsWorld, pBody);

      const c = Constraint.create({
        bodyA: body,
        pointA: { x: off.x, y: off.y },
        bodyB: pBody,
        pointB: { x: 0, y: 0 },
        stiffness: 1,
        damping: 0.1,
        length: 0,
        render: { visible: false }
      });
      Composite.add(physicsWorld, c);

      return { body: pBody, offsetX: off.x, offsetY: off.y };
    });

    return { body, points };
  }

  function keepInsideStage(item) {
    const sr = stageSection.getBoundingClientRect();
    const { body, points } = item;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) {
      const b = p.body.bounds;
      if (b.min.x < minX) minX = b.min.x;
      if (b.max.x > maxX) maxX = b.max.x;
      if (b.min.y < minY) minY = b.min.y;
      if (b.max.y > maxY) maxY = b.max.y;
    }

    const eps = 0.5;
    let vx = body.velocity.x;
    let vy = body.velocity.y;

    if (minX < sr.left - eps) vx = Math.max(0, vx);
    if (maxX > sr.left + sr.width + eps) vx = Math.min(0, vx);
    if (minY < sr.top - eps) vy = Math.max(0, vy);
    if (maxY > sr.top + sr.height + eps) vy = Math.min(0, vy);

    if (vx !== body.velocity.x || vy !== body.velocity.y) {
      Body.setVelocity(body, { x: vx, y: vy });
    }
  }

  function intersectsOtherWord(body, selfItem, margin) {
    const b = body.bounds;
    const m = margin || 1;

    for (const item of wordBodies) {
      if (item === selfItem) continue;
      const ob = item.body.bounds;
      if (b.min.x < ob.max.x + m && b.max.x > ob.min.x - m &&
          b.min.y < ob.max.y + m && b.max.y > ob.min.y - m) {
        return true;
      }
    }
    return false;
  }

  function startPhysicsBurst() {
    if (!Engine || physicsRunning) return;
    physicsRunning = true;

    physicsEngine = Engine.create();
    physicsEngine.gravity.y = 2.5;
    physicsEngine.gravity.scale = 0.001;
    physicsWorld = physicsEngine.world;

    Composite.add(physicsWorld, rebuildWalls());

    const sr = stageSection.getBoundingClientRect();
    const centerX = sr.left + sr.width / 2;
    const centerY = sr.top + sr.height / 2;
    wordBodies = [];

    heroWords.forEach((el, i) => {
      el.classList.remove('hidden-until-burst');
      const rect = el.getBoundingClientRect();
      const w = rect.width || 200;
      const h = rect.height || 100;

      el.style.position = 'fixed';
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.margin = '0';
      el.style.willChange = 'transform';
      el.style.cursor = 'grab';

      const text = el.textContent.trim().toLowerCase();
      const weightG = WORD_WEIGHTS[text] || (text.length * 100);
      const mass = weightG * GRAM_TO_MATTER;

      const item = { el, w, h, mass, body: null, points: [] };
      const created = createWordBody(item, centerX, centerY, text, mass);
      item.body = created.body;
      item.points = created.points;

      const angle = (Math.PI * 2 * i) / heroWords.length + (Math.random() - 0.5) * 0.5;
      const speed = 8 + Math.random() * 6;

      Body.setVelocity(item.body, {
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed - 4
      });
      Body.setAngularVelocity(item.body, (Math.random() - 0.5) * 0.2);

      wordBodies.push(item);
    });

    heroWords.forEach((el) => {
      el.addEventListener('pointerdown', (ev) => {
        if (activeNail) return;
        const item = wordBodies.find(w => w.el === el);
        if (!item) return;

        activeNail = createNailAt(ev.clientX, ev.clientY, item);
        activeWord = item;
        activePointerId = ev.pointerId;
        el.style.cursor = 'grabbing';
        el.setPointerCapture(ev.pointerId);
        ev.preventDefault();
      });
    });

    function onPointerMove(ev) {
      if (!activeNail || ev.pointerId !== activePointerId) return;

      const p = clampToStage(ev.clientX, ev.clientY);

      const MAX_STEP = 10;
      let dx = p.x - lastNailX;
      let dy = p.y - lastNailY;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_STEP) {
        const k = MAX_STEP / dist;
        dx *= k;
        dy *= k;
      }

      lastNailX += dx;
      lastNailY += dy;
      activeNail.pointA.x = lastNailX;
      activeNail.pointA.y = lastNailY;
    }

    function onPointerUp(ev) {
      if (!activeNail || ev.pointerId !== activePointerId) return;
      Composite.remove(physicsWorld, activeNail);
      activeNail = null;
      if (activeWord) {
        activeWord.el.style.cursor = 'grab';
        activeWord.el.releasePointerCapture?.(ev.pointerId);
      }
      activeWord = null;
      activePointerId = null;
    }

    addEventListener('pointermove', onPointerMove);
    addEventListener('pointerup', onPointerUp);
    addEventListener('pointercancel', onPointerUp);

    const FIXED_DT = 1000 / 60;
    const MAX_SPEED = 18;
    let accumulator = 0;
    let lastTime = performance.now();

    function clampVelocity(body) {
      const v = body.velocity;
      const speed = Math.hypot(v.x, v.y);
      const limit = activeNail ? 8 : MAX_SPEED;
      if (speed > limit) {
        const k = limit / speed;
        Body.setVelocity(body, { x: v.x * k, y: v.y * k });
      }
    }

    function step(now) {
      let frameTime = now - lastTime;
      lastTime = now;
      if (frameTime > 100) frameTime = 100;

      accumulator += frameTime;

      const maxSubsteps = activeNail ? 8 : 3;

      let substeps = 0;
      while (accumulator >= FIXED_DT && substeps < maxSubsteps) {
        let prevPos = null;
        if (activeNail && activeNail.item) {
          const b = activeNail.item.body;
          prevPos = { x: b.position.x, y: b.position.y, angle: b.angle,
                      vx: b.velocity.x, vy: b.velocity.y };
        }

        Engine.update(physicsEngine, FIXED_DT);

        if (activeNail && activeNail.item && prevPos) {
          const item = activeNail.item;
          const b = item.body;
          if (intersectsOtherWord(b, item, 1)) {
            Body.setPosition(b, { x: prevPos.x, y: prevPos.y });
            Body.setAngle(b, prevPos.angle);
            Body.setVelocity(b, { x: prevPos.vx * 0.5, y: prevPos.vy * 0.5 });
            Body.setAngularVelocity(b, 0);
          }
        }

        for (const item of wordBodies) {
          clampVelocity(item.body);
          keepInsideStage(item);
        }
        accumulator -= FIXED_DT;
        substeps++;
      }

      for (const { el, body, w, h } of wordBodies) {
        const x = body.position.x;
        const y = body.position.y;
        const a = body.angle;
        el.style.transform =
          `translate(${x - w / 2}px, ${y - h / 2}px) rotate(${a}rad)`;
      }

      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);

    addEventListener('resize', () => {
      const oldWalls = Composite.allBodies(physicsWorld).filter(b => b.isStatic);
      Composite.remove(physicsWorld, oldWalls);
      Composite.add(physicsWorld, rebuildWalls());
    });
  }

  /* ================================================================
     АНИМАЦИЯ ЗВЕЗДЫ
     ================================================================ */
  function animateStar(dt) {
    if (!starVisible) return;

    currentT += dt;

    const now = performance.now();
    const idle = now - pointer.lastMove > 650;
    const tx = idle ? 0 : pointer.nx;
    const ty = idle ? 0 : pointer.ny;

    follow.x += (tx - follow.x) * 0.055;
    follow.y += (ty - follow.y) * 0.055;

    const levY = Math.sin(currentT * 2.1) * 0.045;
    const levX = Math.sin(currentT * 1.25) * 0.016;

    mesh.position.x = levX + follow.x * 0.085;
    mesh.position.y = levY - follow.y * 0.065;
    mesh.position.z = 0;

    mesh.rotation.y = -0.52 + Math.sin(currentT * 1.15) * 0.28 + follow.x * 0.50;
    mesh.rotation.x =  0.26 + Math.cos(currentT * 1.45) * 0.12 + follow.y * 0.30;
    mesh.rotation.z =  0.14 + Math.sin(currentT * 0.8)  * 0.05 - follow.x * 0.08;
  }

  const clock = new THREE.Clock();

  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta());
    animateStar(dt);
    renderer.render(scene, camera);
  });

  /* ================================================================
     ПЕРЕХОД НА STAGE-TWO
     ================================================================ */
  const pageCurtain = document.getElementById('pageCurtain');
  const worksSection = document.getElementById('works');

  let transitionLock = false;

  function goToWorks() {
    if (transitionLock) return;
    transitionLock = true;

    if (pageCurtain) pageCurtain.classList.add('active');

    setTimeout(() => {
      worksSection.scrollIntoView({ behavior: 'auto', block: 'start' });

      setTimeout(() => {
        if (pageCurtain) {
          pageCurtain.classList.remove('active');
          pageCurtain.classList.add('done');
        }

        setTimeout(() => {
          if (pageCurtain) pageCurtain.classList.remove('done');
          transitionLock = false;
        }, 800);
      }, 80);
    }, 720);
  }

  const worksLink = document.querySelector('.nav a[href="#works"]');
  if (worksLink) {
    worksLink.addEventListener('click', (e) => {
      e.preventDefault();
      goToWorks();
    });
  }

})();