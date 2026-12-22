(function () {
  'use strict';

  const THREE = window.THREE;
  const { Engine, Bodies, Body, Composite, Constraint } = window.Matter;

  const introStage = document.getElementById('introStage');
  const heroWords = Array.from(document.querySelectorAll('.hero-word'));
  const starCanvas = document.getElementById('starCanvas');
  const siteHeader = document.getElementById('siteHeader');
  const cordRope = document.getElementById('cordRope');
  const cordHandle = document.getElementById('cordHandle');
  const stageSection = document.getElementById('stageSection');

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
    depth: 0.45,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 4,
    steps: 1
  });
  geo.center();

  const mat = new THREE.MeshBasicMaterial({ color: 0x03007f });
  const mesh = new THREE.Mesh(geo, mat);

  const scene = new THREE.Scene();
  scene.add(mesh);

  const renderer = new THREE.WebGLRenderer({ canvas: starCanvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  const basePos = new THREE.Vector3(0.9, 0.7, 7.5);

  function resize() {
    const rect = starCanvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const aspectComp = camera.aspect < 1 ? 1 / camera.aspect : 1;
    camera.position.copy(basePos).multiplyScalar(aspectComp);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);

  let targetRotX = 0, targetRotY = 0, rotX = 0, rotY = 0;
  addEventListener('mousemove', (e) => {
    const nx = (e.clientX / innerWidth) * 2 - 1;
    const ny = (e.clientY / innerHeight) * 2 - 1;
    targetRotY = nx * 0.8;
    targetRotX = ny * 0.6;
  });

  const clock = new THREE.Clock();
  let starVisible = true;
  let burstDone = false;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function onPointerDown(e) {
    if (burstDone) return;
    const rect = starCanvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(mesh, true);
    if (hits.length > 0) {
      burstDone = true;
      starVisible = false;
      mesh.visible = false;
      introStage.classList.add('hidden');
      document.body.classList.remove('intro-lock');
      startPhysicsBurst();
      setTimeout(() => { introStage.style.display = 'none'; }, 400);
    }
  }
  starCanvas.addEventListener('pointerdown', onPointerDown);

  const cord = {
    restLength: 60,
    currentLength: 60,
    velocity: 0,
    targetLength: 60,
    isPulling: false,
    pointerId: null,
    pointerStartY: 0,
    opened: false,
    minLength: 40,
    maxLength: 170,
    openThreshold: 95,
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
    const target = cord.restLength + dy * 1.4;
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

    cord.targetLength = cord.restLength;
    startCordSpring();
  }

  cordHandle.addEventListener('pointerup', releaseCord);
  cordHandle.addEventListener('pointercancel', releaseCord);

  cordHandle.addEventListener('dblclick', () => {
    cord.opened = !cord.opened;
    if (cord.opened) {
      siteHeader.classList.add('visible');
      cord.targetLength = cord.maxLength;
    } else {
      siteHeader.classList.remove('visible');
      cord.targetLength = cord.restLength;
    }
    startCordSpring();
  });

  let physicsEngine = null;
  let physicsWorld = null;
  let wordBodies = [];
  let activeNail = null;
  let activeWord = null;
  let activePointerId = null;

  function createNailAt(worldX, worldY, body) {
    const local = {
      x: worldX - body.position.x,
      y: worldY - body.position.y
    };
    const c = Constraint.create({
      pointA: { x: worldX, y: worldY },
      bodyB: body,
      pointB: local,
      stiffness: 0.55,
      damping: 0.05,
      length: 0,
      render: { visible: false }
    });
    Composite.add(physicsWorld, c);
    return c;
  }

  function stageRect() {
    const r = stageSection.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  function rebuildWalls() {
    const sr = stageRect();
    const wallThickness = 200;

    const top = Bodies.rectangle(
      sr.left + sr.width / 2, sr.top - wallThickness / 2,
      sr.width + wallThickness * 2, wallThickness,
      { isStatic: true, friction: 0.2, restitution: 0.9 }
    );
    const ground = Bodies.rectangle(
      sr.left + sr.width / 2, sr.top + sr.height + wallThickness / 2,
      sr.width + wallThickness * 2, wallThickness,
      { isStatic: true, friction: 0.5, restitution: 0.2 }
    );
    const leftWall = Bodies.rectangle(
      sr.left - wallThickness / 2, sr.top + sr.height / 2,
      wallThickness, sr.height * 4,
      { isStatic: true, restitution: 0.4 }
    );
    const rightWall = Bodies.rectangle(
      sr.left + sr.width + wallThickness / 2, sr.top + sr.height / 2,
      wallThickness, sr.height * 4,
      { isStatic: true, restitution: 0.4 }
    );
    return { top, ground, leftWall, rightWall, sr };
  }

  function startPhysicsBurst() {
    if (!Engine) return;

    physicsEngine = Engine.create();
    physicsEngine.gravity.y = 1;
    physicsWorld = physicsEngine.world;

    const walls = rebuildWalls();
    Composite.add(physicsWorld, [walls.top, walls.ground, walls.leftWall, walls.rightWall]);

    const sr = walls.sr;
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

      const angle = (Math.PI * 2 * i) / heroWords.length + (Math.random() - 0.5) * 0.5;
      const speed = 18 + Math.random() * 14;

      const body = Bodies.rectangle(centerX, centerY, w, h, {
        restitution: 0.6,
        friction: 0.4,
        frictionAir: 0.012,
        density: 0.0025
      });

      Body.setVelocity(body, {
        x: Math.cos(angle) * speed,
        y: Math.sin(angle) * speed - 6
      });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.5);

      Composite.add(physicsWorld, body);
      wordBodies.push({ el, body, w, h });
    });

    heroWords.forEach((el) => {
      el.addEventListener('pointerdown', (ev) => {
        if (activeNail) return;
        const item = wordBodies.find(w => w.el === el);
        if (!item) return;
        activeNail = createNailAt(ev.clientX, ev.clientY, item.body);
        activeWord = item;
        activePointerId = ev.pointerId;
        el.style.cursor = 'grabbing';
        ev.preventDefault();
      });
    });

    addEventListener('pointermove', (ev) => {
      if (!activeNail || ev.pointerId !== activePointerId) return;
      activeNail.pointA.x = ev.clientX;
      activeNail.pointA.y = ev.clientY;
    });

    addEventListener('pointerup', (ev) => {
      if (!activeNail || ev.pointerId !== activePointerId) return;
      Composite.remove(physicsWorld, activeNail);
      activeNail = null;
      if (activeWord) activeWord.el.style.cursor = 'grab';
      activeWord = null;
      activePointerId = null;
    });

    function step() {
      Engine.update(physicsEngine, 1000 / 60);
      const sr2 = stageRect();

      for (const { el, body, w, h } of wordBodies) {
        const x = body.position.x;
        const y = body.position.y;
        const a = body.angle;

        const minX = sr2.left + w / 2;
        const maxX = sr2.left + sr2.width - w / 2;
        const minY = sr2.top + h / 2;
        const maxY = sr2.top + sr2.height - h / 2;

        const nx = Math.max(minX, Math.min(maxX, x));
        const ny = Math.max(minY, Math.min(maxY, y));
        if (nx !== x || ny !== y) {
          Body.setPosition(body, { x: nx, y: ny });
          Body.setVelocity(body, { x: body.velocity.x * 0.5, y: body.velocity.y * 0.5 });
        }

        el.style.transform =
          `translate(${nx - w / 2}px, ${ny - h / 2}px) rotate(${a}rad)`;
      }

      requestAnimationFrame(step);
    }
    step();

    addEventListener('resize', () => {
      Composite.clear(physicsWorld, false, true);
      const walls2 = rebuildWalls();
      Composite.add(physicsWorld, [walls2.top, walls2.ground, walls2.leftWall, walls2.rightWall]);

      for (const { body } of wordBodies) Composite.add(physicsWorld, body);
    });
  }

  renderer.setAnimationLoop(() => {
    const dt = clock.getDelta();
    if (starVisible) {
      rotY += dt * 0.45;
      rotX += dt * 0.18;
      const followSpeed = 2.2;
      rotX += (targetRotX - rotX) * Math.min(1, dt * followSpeed);
      mesh.rotation.x = rotX;
      mesh.rotation.y = rotY + targetRotY * 0.6;
    }
    renderer.render(scene, camera);
  });
})();