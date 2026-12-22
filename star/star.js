import * as THREE from 'three';

/* ------------------------------------------------------------------
   Контур 2D (звезда с 4 лучами по диагоналям)
------------------------------------------------------------------ */
const rOut = 0.5;
const rIn  = 0.36;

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
  color: 0x03007f,
  metalness: 0.1,
  roughness: 0.5
});

const mesh = new THREE.Mesh(geo, mat);
mesh.name = 'Star3D';

const scene = new THREE.Scene();
scene.add(mesh);
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2));

const dir = new THREE.DirectionalLight(0xffffff, 1.0);
dir.position.set(2, 3, 4);
scene.add(dir);

/* ------------------------------------------------------------------
   Камера и рендер
------------------------------------------------------------------ */
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0, 1.6);   // смотрим прямо на центр
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

/* ------------------------------------------------------------------
   Вращение: медленное + слежение за мышью
------------------------------------------------------------------ */
let targetRotX = 0, targetRotY = 0;
let rotX = 0, rotY = 0;

addEventListener('mousemove', (e) => {
  const nx = (e.clientX / innerWidth) * 2 - 1;
  const ny = (e.clientY / innerHeight) * 2 - 1;
  targetRotY = nx * 0.6;
  targetRotX = ny * 0.4;
});

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();

  rotY += dt * 0.25;  // медленное вращение вокруг Y

  const followSpeed = 2.2;
  rotX += (targetRotX - rotX) * Math.min(1, dt * followSpeed);

  mesh.rotation.x = rotX;
  mesh.rotation.y = rotY + targetRotY * 0.6;

  renderer.render(scene, camera);
});