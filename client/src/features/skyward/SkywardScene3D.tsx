import { useEffect, useRef } from "react";
import * as THREE from "three";

export type SkywardSceneVariant = "fullscreen" | "workspace" | "mini";

export interface SkywardScene3DProps {
  variant: SkywardSceneVariant;
  theme: "light" | "dark";
  cameraShift?: number;
}

function createPaperPlaneMesh(colorHex: number, creaseHex: number, scale = 1): THREE.Group {
  const group = new THREE.Group();

  const vertices = new Float32Array([
    0, 0, 1.15,
    -0.95, 0.08, -0.75,
    -0.12, 0.05, -0.55,
    0, 0, 1.15,
    0.12, 0.05, -0.55,
    0.95, 0.08, -0.75,
    0, 0, 1.15,
    -0.12, 0.05, -0.55,
    0, -0.34, -0.62,
    0, 0, 1.15,
    0, -0.34, -0.62,
    0.12, 0.05, -0.55,
  ]);

  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  wingGeo.computeVertexNormals();

  const wingMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.65,
    metalness: 0.04,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  group.add(new THREE.Mesh(wingGeo, wingMat));

  const stripeVerts = new Float32Array([
    0, 0.015, 1.05,
    -0.1, 0.06, -0.55,
    0.1, 0.06, -0.55,
  ]);
  const stripeGeo = new THREE.BufferGeometry();
  stripeGeo.setAttribute("position", new THREE.BufferAttribute(stripeVerts, 3));
  stripeGeo.computeVertexNormals();
  const stripeMat = new THREE.MeshStandardMaterial({
    color: creaseHex,
    roughness: 0.55,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(stripeGeo, stripeMat));

  group.scale.setScalar(scale);
  return group;
}

function createHotAirBalloon(theme: "light" | "dark"): THREE.Group {
  const balloon = new THREE.Group();

  const envelopeGeo = new THREE.IcosahedronGeometry(1.18, 1);
  envelopeGeo.scale(1, 1.18, 1);
  const envelopeMat = new THREE.MeshStandardMaterial({
    color: theme === "dark" ? 0xff7e62 : 0xff6b4a,
    roughness: 0.6,
    metalness: 0.05,
    flatShading: true,
  });
  const envelope = new THREE.Mesh(envelopeGeo, envelopeMat);
  envelope.position.y = 1.05;
  balloon.add(envelope);

  const bandGeo = new THREE.CylinderGeometry(1.14, 1.05, 0.48, 8);
  const bandMat = new THREE.MeshStandardMaterial({
    color: theme === "dark" ? 0xfde047 : 0xfacc15,
    roughness: 0.5,
    flatShading: true,
  });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 0.88;
  balloon.add(band);

  const collarGeo = new THREE.CylinderGeometry(0.46, 0.34, 0.28, 8);
  const collarMat = new THREE.MeshStandardMaterial({
    color: theme === "dark" ? 0x38bdf8 : 0x2563eb,
    roughness: 0.6,
    flatShading: true,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.y = -0.18;
  balloon.add(collar);

  const basketGeo = new THREE.BoxGeometry(0.56, 0.44, 0.56);
  const basketMat = new THREE.MeshStandardMaterial({
    color: theme === "dark" ? 0xc08a5b : 0xb47b44,
    roughness: 0.85,
    flatShading: true,
  });
  const basket = new THREE.Mesh(basketGeo, basketMat);
  basket.position.y = -0.95;
  balloon.add(basket);

  const ropeMat = new THREE.LineBasicMaterial({
    color: theme === "dark" ? 0xb4bedb : 0x6c7694,
    transparent: true,
    opacity: 0.65,
  });
  const corners: Array<[number, number]> = [
    [-0.24, -0.24],
    [0.24, -0.24],
    [-0.24, 0.24],
    [0.24, 0.24],
  ];
  for (const [cx, cz] of corners) {
    const pts = [
      new THREE.Vector3(cx, -0.73, cz),
      new THREE.Vector3(cx * 1.15, -0.28, cz * 1.15),
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    balloon.add(new THREE.Line(lineGeo, ropeMat));
  }

  return balloon;
}

function createLowPolyCloud(colorHex: number, scale = 1, isLight = false): THREE.Group {
  const cloud = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: isLight ? 0xffffff : colorHex,
    emissive: isLight ? 0xe0f2fe : 0x000000,
    emissiveIntensity: isLight ? 0.58 : 0,
    roughness: isLight ? 0.75 : 0.88,
    metalness: 0,
    flatShading: true,
    transparent: true,
    opacity: isLight ? 0.94 : 0.88,
  });

  const parts: Array<[number, number, number, number]> = [
    [0, 0, 0, 0.65],
    [-0.58, -0.1, 0.08, 0.48],
    [0.62, -0.08, -0.06, 0.5],
    [0.18, 0.24, 0.14, 0.42],
  ];

  for (const [x, y, z, r] of parts) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat);
    puff.position.set(x, y, z);
    puff.scale.set(1.18, 0.82, 0.95);
    cloud.add(puff);
  }

  cloud.scale.setScalar(scale);
  return cloud;
}

function createOrigamiSun(): { group: THREE.Group; ring: THREE.Mesh } {
  const group = new THREE.Group();

  const coreGeo = new THREE.IcosahedronGeometry(0.95, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 0.65,
    roughness: 0.4,
    flatShading: true,
  });
  group.add(new THREE.Mesh(coreGeo, coreMat));

  const ringGeo = new THREE.TorusGeometry(1.45, 0.06, 6, 12);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.45,
    roughness: 0.5,
    flatShading: true,
    transparent: true,
    opacity: 0.85,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  group.add(ring);

  return { group, ring };
}

function createDaylightMotes(count: number, colorHex: number): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 24;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
    positions[i * 3 + 2] = -2 - Math.random() * 7;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 0.12,
    transparent: true,
    opacity: 0.78,
    sizeAttenuation: true,
  });
  return new THREE.Points(geo, mat);
}

function createStarField(count: number, colorHex: number): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 24;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
    positions[i * 3 + 2] = -3 - Math.random() * 8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 0.09,
    transparent: true,
    opacity: 0.72,
    sizeAttenuation: true,
  });
  return new THREE.Points(geo, mat);
}

export default function SkywardScene3D({
  variant,
  theme,
  cameraShift = 0,
}: SkywardScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraShiftRef = useRef(cameraShift);

  useEffect(() => {
    cameraShiftRef.current = cameraShift;
  }, [cameraShift]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    const width = container.clientWidth || (variant === "mini" ? 300 : window.innerWidth);
    const height = container.clientHeight || (variant === "mini" ? 180 : window.innerHeight);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const cameraZ = variant === "fullscreen" ? 10.5 : variant === "workspace" ? 11.2 : 7.2;
    let currentAspect = width / Math.max(height, 1);
    const camera = new THREE.PerspectiveCamera(42, currentAspect, 0.1, 100);
    camera.position.set(0, 0.35, cameraZ);

    const ambient = new THREE.AmbientLight(
      theme === "dark" ? 0xc7d2fe : 0xfff8e7,
      theme === "dark" ? 0.85 : 1.18,
    );
    scene.add(ambient);

    const sunLight = new THREE.DirectionalLight(
      theme === "dark" ? 0x7dd3fc : 0xfff3c4,
      theme === "dark" ? 1.3 : 1.48,
    );
    sunLight.position.set(6, 9, 7);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(
      theme === "dark" ? 0xff7e62 : 0x38bdf8,
      0.6,
    );
    rimLight.position.set(-7, -3, -4);
    scene.add(rimLight);

    if (theme === "light") {
      const hemi = new THREE.HemisphereLight(0xbae6fd, 0xfef3c7, 0.95);
      scene.add(hemi);
    }

    const world = new THREE.Group();
    scene.add(world);

    let stars: THREE.Points | null = null;
    let sunMotes: THREE.Points | null = null;
    let petalMotes: THREE.Points | null = null;
    let origamiSun: { group: THREE.Group; ring: THREE.Mesh } | null = null;

    if (theme === "dark" && variant !== "mini") {
      stars = createStarField(variant === "workspace" ? 110 : 80, 0xe0f2fe);
      world.add(stars);
    } else if (theme === "light" && variant !== "mini") {
      origamiSun = createOrigamiSun();
      if (variant === "workspace") {
        origamiSun.group.position.set(-4.8, 3.1, -5.2);
      } else {
        origamiSun.group.position.set(3.8, 2.8, -5.0);
      }
      world.add(origamiSun.group);

      sunMotes = createDaylightMotes(variant === "workspace" ? 65 : 48, 0xfef08a);
      petalMotes = createDaylightMotes(variant === "workspace" ? 42 : 30, 0xfda4af);
      world.add(sunMotes);
      world.add(petalMotes);
    }

    const balloonBaseY = variant === "workspace" ? 1.6 : variant === "fullscreen" ? 0.7 : 0.15;
    const balloon = createHotAirBalloon(theme);
    if (variant === "workspace") {
      balloon.position.set(4.5, balloonBaseY, -2.0);
      balloon.scale.setScalar(1.02);
    } else if (variant === "fullscreen") {
      balloon.position.set(-3.4, balloonBaseY, -1.2);
      balloon.scale.setScalar(0.92);
    } else {
      balloon.position.set(-1.5, balloonBaseY, -1.2);
      balloon.scale.setScalar(0.62);
    }
    world.add(balloon);

    const planeConfigs =
      variant === "workspace"
        ? [
            { color: 0xffffff, crease: 0x2563eb, rx: 6.2, ry: 2.0, rz: 2.4, speed: 0.36, phase: 0.1, scale: 0.62 },
            { color: theme === "dark" ? 0x38bdf8 : 0x0ea5e9, crease: 0xfacc15, rx: 5.2, ry: 2.4, rz: 2.2, speed: 0.28, phase: 1.9, scale: 0.52 },
            { color: theme === "dark" ? 0xff9f87 : 0xff6b4a, crease: 0xffffff, rx: 4.5, ry: 1.8, rz: 2.0, speed: 0.44, phase: 3.6, scale: 0.45 },
            { color: theme === "dark" ? 0xfde047 : 0xfacc15, crease: 0x2563eb, rx: 6.8, ry: 1.5, rz: 1.8, speed: 0.24, phase: 5.0, scale: 0.38 },
          ]
        : variant === "fullscreen"
          ? [
              { color: 0xffffff, crease: 0x2563eb, rx: 4.9, ry: 1.5, rz: 2.2, speed: 0.42, phase: 0.2, scale: 0.62 },
              { color: theme === "dark" ? 0x38bdf8 : 0x0ea5e9, crease: 0xfacc15, rx: 5.5, ry: 2.0, rz: 2.4, speed: 0.31, phase: 2.3, scale: 0.5 },
              { color: theme === "dark" ? 0xff9f87 : 0xff6b4a, crease: 0xffffff, rx: 4.0, ry: 1.8, rz: 1.8, speed: 0.52, phase: 4.4, scale: 0.42 },
            ]
          : [
              { color: 0xffffff, crease: 0x2563eb, rx: 2.4, ry: 0.75, rz: 1.2, speed: 0.65, phase: 0.1, scale: 0.46 },
              { color: theme === "dark" ? 0x38bdf8 : 0x0ea5e9, crease: 0xfacc15, rx: 2.8, ry: 0.95, rz: 1.4, speed: 0.48, phase: 3.1, scale: 0.36 },
            ];

    const planes = planeConfigs.map((cfg) => {
      const mesh = createPaperPlaneMesh(cfg.color, cfg.crease, cfg.scale);
      world.add(mesh);
      return { mesh, cfg };
    });

    const cloudColor = theme === "dark" ? 0x2b3457 : 0xffffff;
    const cloudPositions =
      variant === "workspace"
        ? [
            [-5.8, 2.2, -3.8, 1.15],
            [-4.6, -2.5, -3.2, 1.05],
            [5.6, -2.2, -3.4, 1.2],
            [1.6, 3.0, -4.8, 0.95],
          ]
        : variant === "fullscreen"
          ? [
              [-5.2, -2.0, -3.5, 1.05],
              [4.5, 1.8, -4.2, 1.15],
              [3.2, -2.4, -2.8, 0.85],
              [-1.2, 2.7, -5.0, 0.95],
            ]
          : [
              [1.9, 0.85, -2.2, 0.58],
              [-2.2, -0.95, -2.0, 0.5],
            ];
    const clouds = cloudPositions.map(([x, y, z, s], idx) => {
      const c = createLowPolyCloud(cloudColor, s!, theme === "light");
      c.position.set(x!, y!, z!);
      world.add(c);
      return { mesh: c, baseX: x!, baseY: y!, phase: idx * 1.4 };
    });

    let pointerX = 0;
    let pointerY = 0;
    const handlePointerMove = (event: PointerEvent) => {
      pointerX = (event.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      pointerY = (event.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || width;
      const h = container.clientHeight || height;
      currentAspect = w / Math.max(h, 1);
      camera.aspect = currentAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const startTime = performance.now();
    const nextPos = new THREE.Vector3();
    const dirVec = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;

      const t = (performance.now() - startTime) * 0.001;

      world.rotation.y += (pointerX * 0.14 - world.rotation.y) * 0.04;
      world.rotation.x += (pointerY * 0.07 - world.rotation.x) * 0.04;
      camera.position.x += (cameraShiftRef.current - camera.position.x) * 0.045;

      if (stars) {
        stars.rotation.z = t * 0.012;
      }

      if (origamiSun) {
        origamiSun.group.rotation.y = t * 0.18;
        origamiSun.ring.rotation.z = t * 0.35;
        const pulse = 1 + Math.sin(t * 1.4) * 0.04;
        origamiSun.group.scale.setScalar(pulse);
      }

      if (sunMotes) {
        sunMotes.rotation.z = -t * 0.018;
        sunMotes.position.y = Math.sin(t * 0.35) * 0.28;
      }

      if (petalMotes) {
        petalMotes.rotation.z = t * 0.025;
        petalMotes.position.x = Math.cos(t * 0.28) * 0.36;
        petalMotes.position.y = Math.sin(t * 0.42) * 0.22;
      }

      balloon.position.y = balloonBaseY + Math.sin(t * 0.9) * 0.24;
      balloon.rotation.y = Math.sin(t * 0.35) * 0.18;

      const isPortrait = currentAspect < 0.85;
      const rxScale = isPortrait ? Math.max(0.42, currentAspect * 0.85) : 1;

      planes.forEach(({ mesh, cfg }, idx) => {
        const a = t * cfg.speed + cfg.phase;
        const rx = cfg.rx * rxScale;
        const laneY = (idx - (planes.length - 1) * 0.5) * (isPortrait ? 1.15 : 0.7);
        const ryAmp = cfg.ry * (isPortrait ? 0.28 : 0.42);
        const calcPos = (angle: number, out: THREE.Vector3) => {
          const px = Math.cos(angle) * rx;
          const py = laneY + Math.sin(angle * 0.85 + cfg.phase * 1.6) * ryAmp;
          const pz = Math.sin(angle) * cfg.rz * (isPortrait ? 0.75 : 1);
          out.set(px, py, pz);
        };

        calcPos(a, mesh.position);
        calcPos(a + 0.05, nextPos);
        dirVec.subVectors(nextPos, mesh.position);
        const horiz = Math.hypot(dirVec.x, dirVec.z);
        if (horiz > 1e-4) {
          const minDy = -0.10 * horiz;
          const maxDy = 0.28 * horiz;
          dirVec.y = Math.max(minDy, Math.min(maxDy, dirVec.y));
        }
        lookTarget.copy(mesh.position).add(dirVec);
        world.localToWorld(lookTarget);
        mesh.lookAt(lookTarget);
        const bankAngle = -Math.sin(a) * 0.5 + Math.cos(a * 0.85 + cfg.phase) * 0.12;
        mesh.rotateZ(bankAngle);
      });

      for (const c of clouds) {
        c.mesh.position.x = c.baseX + Math.sin(t * 0.22 + c.phase) * 0.35;
        c.mesh.position.y = c.baseY + Math.cos(t * 0.18 + c.phase) * 0.12;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      resizeObserver.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [variant, theme]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full pointer-events-none select-none"
      aria-hidden="true"
    />
  );
}
