import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const DURATION = 8;
const SEED = 20261203;

function mulberry32(seed) {
  return function random() {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export async function initBelaScene() {
  const container = document.getElementById('bela-scene');
  const shell = document.getElementById('bela-experience');
  const poster = document.getElementById('scene-poster');
  const status = document.getElementById('scene-status');
  const motionButton = document.getElementById('motion-toggle');
  const motionLabel = motionButton.querySelector('.motion-label');
  const viewButtons = [...document.querySelectorAll('[data-view]')];
  const rand = mulberry32(SEED);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const timeParameter = new URLSearchParams(window.location.search).get('t');
  const captureMode = timeParameter !== null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
  } catch (error) {
    status.textContent = '3D preview';
    viewButtons.forEach((button) => { button.disabled = true; });
    motionButton.disabled = true;
    console.error('WebGL could not be initialized.', error);
    return;
  }

  const bounds = container.getBoundingClientRect();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(Math.max(1, bounds.width), Math.max(1, bounds.height), false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const horizon = new THREE.Color(0xe2f0e8);
  scene.background = horizon;
  scene.fog = new THREE.Fog(horizon, 11, 28);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(35, bounds.width / bounds.height, 0.1, 100);
  const target = new THREE.Vector3(0, 1.68, 0);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.rotateSpeed = 0.65;
  controls.minPolarAngle = Math.PI * 0.24;
  controls.maxPolarAngle = Math.PI * 0.49;

  const hemi = new THREE.HemisphereLight(0xfffdf5, 0x8ba99d, 1.55);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff5df, 3.4);
  key.position.set(-3.8, 7.5, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4.5;
  key.shadow.camera.right = 4.5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -3;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 20;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xd9f4ee, 1.35);
  fill.position.set(4, 3.5, -4);
  scene.add(fill);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: horizon, roughness: 1, metalness: 0 }),
  );
  ground.position.y = -0.012;
  ground.receiveShadow = true;
  scene.add(ground);

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.62, 1.69, 0.18, 64),
    new THREE.MeshStandardMaterial({ color: 0xf4f3e9, roughness: 0.82, metalness: 0 }),
  );
  pedestal.position.y = 0.09;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  scene.add(pedestal);

  const pedestalRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.615, 0.018, 8, 96).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe9b654, roughness: 0.45, metalness: 0.25 }),
  );
  pedestalRing.position.y = 0.185;
  scene.add(pedestalRing);

  const distantGroup = new THREE.Group();
  const distantGeometry = new THREE.SphereGeometry(1, 20, 12);
  const distantMaterial = new THREE.MeshStandardMaterial({ color: 0xc8dfd4, roughness: 1 });
  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * Math.PI * 2 + rand() * 0.18;
    const radius = 12 + rand() * 5;
    const mound = new THREE.Mesh(distantGeometry, distantMaterial);
    mound.position.set(Math.cos(angle) * radius, 0.05, Math.sin(angle) * radius);
    mound.scale.set(1.3 + rand(), 0.28 + rand() * 0.28, 1.3 + rand());
    distantGroup.add(mound);
  }
  scene.add(distantGroup);

  const dogRig = new THREE.Group();
  scene.add(dogRig);
  const floatProps = new THREE.Group();
  scene.add(floatProps);

  const propMaterials = [
    new THREE.MeshStandardMaterial({ color: 0xe88470, roughness: 0.58 }),
    new THREE.MeshStandardMaterial({ color: 0xefbb54, roughness: 0.5, metalness: 0.05 }),
    new THREE.MeshStandardMaterial({ color: 0x2f7f75, roughness: 0.58 }),
  ];
  const propGeometries = [
    new THREE.SphereGeometry(0.2, 24, 16),
    new THREE.OctahedronGeometry(0.2, 0),
    new THREE.TorusGeometry(0.22, 0.055, 12, 32),
  ];

  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2 + 0.35;
    const radius = 1.82 + rand() * 0.25;
    const prop = new THREE.Mesh(propGeometries[index % 3], propMaterials[index % 3]);
    const height = index % 2 === 0 ? 0.42 + rand() * 0.2 : 1.55 + rand() * 0.65;
    prop.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    prop.rotation.set(rand() * 0.7, rand() * Math.PI, rand() * 0.4);
    prop.castShadow = true;
    prop.userData.baseY = height;
    prop.userData.baseRotation = prop.rotation.y;
    prop.userData.phase = (index / 6) * Math.PI * 2;
    floatProps.add(prop);
  }

  let model = null;
  let paused = reducedMotion.matches || captureMode;
  let currentView = 'default';
  let simT = 0;
  let accumulator = 0;
  let fps = 0;
  let fpsFrames = 0;
  let fpsElapsed = 0;
  const clock = new THREE.Clock();
  const step = 1 / 60;

  function viewRadius() {
    return camera.aspect < 0.82 ? 7.85 : camera.aspect < 1.05 ? 7.1 : 6.3;
  }

  function setView(view, { mark = true } = {}) {
    const radius = viewRadius();
    const elevation = target.y + radius * 0.255;
    // The generated model faces +X; these views match its actual anatomy.
    if (view === 'front') camera.position.set(radius, elevation, 0);
    else if (view === 'side') camera.position.set(0, elevation, -radius);
    else if (view === 'back') camera.position.set(-radius, elevation, 0);
    else camera.position.set(radius * 0.93, elevation, radius * 0.36);
    camera.lookAt(target);
    controls.target.copy(target);
    controls.update();
    if (mark) {
      currentView = view;
      viewButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    }
    if (paused) draw();
  }

  function syncMotionControl() {
    motionButton.dataset.paused = String(paused);
    motionButton.setAttribute('aria-label', paused ? 'Play Bela animation' : 'Pause Bela animation');
    motionLabel.textContent = paused ? 'Play' : 'Pause';
  }

  function setPaused(next) {
    paused = next;
    accumulator = 0;
    clock.getDelta();
    syncMotionControl();
  }

  function sample(time) {
    const phase = (time / DURATION) * Math.PI * 2;
    if (model) {
      dogRig.rotation.y = Math.sin(phase) * 0.065;
      dogRig.position.y = (1 - Math.cos(phase)) * 0.022;
    }
    floatProps.children.forEach((prop) => {
      const localPhase = phase + prop.userData.phase;
      prop.position.y = prop.userData.baseY + (1 - Math.cos(localPhase)) * 0.055;
      prop.rotation.y = prop.userData.baseRotation + Math.sin(localPhase) * 0.28;
    });
  }

  function draw() {
    controls.update();
    renderer.render(scene, camera);
  }

  viewButtons.forEach((button) => {
    button.addEventListener('click', () => setView(button.dataset.view));
  });
  motionButton.addEventListener('click', () => setPaused(!paused));
  reducedMotion.addEventListener('change', (event) => setPaused(event.matches));

  controls.addEventListener('start', () => {
    currentView = 'custom';
    viewButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
  });

  container.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    if (event.key === 'ArrowLeft') spherical.theta -= 0.14;
    if (event.key === 'ArrowRight') spherical.theta += 0.14;
    if (event.key === 'ArrowUp') spherical.phi -= 0.09;
    if (event.key === 'ArrowDown') spherical.phi += 0.09;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi, controls.minPolarAngle, controls.maxPolarAngle);
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
    camera.lookAt(controls.target);
    currentView = 'custom';
    viewButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
    draw();
  });

  const resizeObserver = new ResizeObserver(() => {
    const next = container.getBoundingClientRect();
    if (!next.width || !next.height) return;
    renderer.setSize(next.width, next.height, false);
    camera.aspect = next.width / next.height;
    camera.updateProjectionMatrix();
    if (currentView !== 'custom') setView(currentView, { mark: false });
    draw();
  });
  resizeObserver.observe(container);

  function animate() {
    const delta = Math.min(clock.getDelta(), 0.1);
    if (!paused) {
      accumulator += delta;
      while (accumulator >= step) {
        accumulator -= step;
        simT += step;
      }
      sample(simT);
    }
    fpsFrames += 1;
    fpsElapsed += delta;
    if (fpsElapsed >= 1) {
      fps = Math.round(fpsFrames / fpsElapsed);
      fpsFrames = 0;
      fpsElapsed = 0;
    }
    draw();
  }

  // Capture mode is static from startup: no animation loop, no continuous GPU work.
  if (!captureMode) renderer.setAnimationLoop(animate);

  window.__seek = (time) => {
    const value = Number(time);
    simT = Number.isFinite(value) && value > 0 ? value : 0;
    setPaused(true);
    controls.reset();
    sample(simT);
    draw();
  };
  window.__play = () => {
    if (!captureMode) setPaused(false);
  };
  window.__belaSetView = (view) => setView(view);
  window.__SCENE_STATS__ = () => ({
    fps,
    drawCalls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
  });
  window.__SCENE_READY__ = false;

  setView('default');
  syncMotionControl();
  sample(0);
  draw();
  controls.saveState();

  try {
    const modelURL = new URL('models/bela.glb', document.baseURI).href;
    const gltf = await new GLTFLoader().loadAsync(modelURL);
    model = gltf.scene;
    model.traverse((object) => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
      if (object.material) object.material.envMapIntensity = 0.65;
    });

    const initialBounds = new THREE.Box3().setFromObject(model);
    const initialSize = initialBounds.getSize(new THREE.Vector3());
    const scale = 3.35 / initialSize.y;
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);

    const normalizedBounds = new THREE.Box3().setFromObject(model);
    const center = normalizedBounds.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y += 0.18 - normalizedBounds.min.y;
    dogRig.add(model);
    model.updateMatrixWorld(true);

    sample(simT);
    draw();
    poster.classList.add('is-loaded');
    status.textContent = 'Ready to play';

    if (captureMode) window.__seek(timeParameter);
    window.__SCENE_READY__ = true;
    shell.dataset.modelLoaded = 'true';
  } catch (error) {
    status.textContent = '3D preview';
    viewButtons.forEach((button) => { button.disabled = true; });
    motionButton.disabled = true;
    console.error('Bela model could not be loaded.', error);
  }
}
