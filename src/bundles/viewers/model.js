/* 3D preview for the notes app: glb, gltf, obj, stl, ply, fbx, 3mf, dae, usdz. mount(host, arrayBuffer, ext) -> { destroy } */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { ThreeMFLoader } from "three/examples/jsm/loaders/3MFLoader.js";
import { ColladaLoader } from "three/examples/jsm/loaders/ColladaLoader.js";
import { USDZLoader } from "three/examples/jsm/loaders/USDZLoader.js";

export const EXTS = ["glb", "gltf", "obj", "stl", "ply", "fbx", "3mf", "dae", "usdz"];

function parse(buf, ext) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xb9c2cf, roughness: 0.55, metalness: 0.1 });
  const text = () => new TextDecoder().decode(buf);
  return new Promise((res, rej) => {
    try {
      if (ext === "glb" || ext === "gltf") new GLTFLoader().parse(buf, "", (g) => res({ obj: g.scene, clips: g.animations }), rej);
      else if (ext === "obj") res({ obj: new OBJLoader().parse(text()) });
      else if (ext === "stl" || ext === "ply") {
        const geo = (ext === "stl" ? new STLLoader() : new PLYLoader()).parse(buf);
        geo.computeVertexNormals();
        const m = geo.hasAttribute("color") ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }) : mat;
        res({ obj: geo.index || geo.attributes.normal ? new THREE.Mesh(geo, m) : new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.01, vertexColors: geo.hasAttribute("color") })) });
      } else if (ext === "fbx") { const o = new FBXLoader().parse(buf, ""); res({ obj: o, clips: o.animations }); }
      else if (ext === "3mf") res({ obj: new ThreeMFLoader().parse(buf) });
      else if (ext === "dae") res({ obj: new ColladaLoader().parse(text(), "").scene });
      else if (ext === "usdz") { const l = new USDZLoader(); Promise.resolve(l.parse(buf)).then((o) => res({ obj: o }), rej); }
      else rej(new Error("unsupported"));
    } catch (e) { rej(e); }
  });
}

export async function mount(host, buf, ext, opt = {}) {
  const W = () => host.clientWidth || 600, H = () => host.clientHeight || 400;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 5, 4); scene.add(sun);
  const cam = new THREE.PerspectiveCamera(40, W() / H(), 0.001, 5000);
  const ctl = new OrbitControls(cam, renderer.domElement);
  ctl.enableDamping = true; ctl.enableZoom = opt.wheel !== false; ctl.autoRotate = opt.spin !== false; ctl.autoRotateSpeed = 1.2;
  ctl.addEventListener("start", () => { ctl.autoRotate = false; });

  const { obj, clips } = await parse(buf, ext);
  scene.add(obj);
  /* centre it and fit the camera */
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const r = Math.max(size.x, size.y, size.z) || 1;
  obj.position.sub(c);
  cam.position.set(r * 1.1, r * 0.7, r * 1.5); cam.near = r / 500; cam.far = r * 100; cam.updateProjectionMatrix();
  ctl.target.set(0, 0, 0); ctl.update();
  let mixer = null;
  if (clips && clips.length) { mixer = new THREE.AnimationMixer(obj); mixer.clipAction(clips[0]).play(); }
  let tris = 0; obj.traverse((o) => { if (o.isMesh && o.geometry) { const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });

  const clock = new THREE.Clock();
  let raf = 0, seen = true;
  const loop = () => { raf = requestAnimationFrame(loop); if (!seen) return; const d = clock.getDelta(); if (mixer) mixer.update(d); ctl.update(); renderer.render(scene, cam); };
  loop();
  const ro = new ResizeObserver(() => { renderer.setSize(W(), H()); cam.aspect = W() / H(); cam.updateProjectionMatrix(); });
  ro.observe(host);
  const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; });
  io.observe(host);
  return {
    info: { triangles: Math.round(tris), animated: !!mixer, size: [size.x, size.y, size.z] },
    reset() { cam.position.set(r * 1.1, r * 0.7, r * 1.5); ctl.target.set(0, 0, 0); ctl.autoRotate = true; },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); ctl.dispose();
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }); });
      pm.dispose(); renderer.dispose(); renderer.domElement.remove();
    }
  };
}
