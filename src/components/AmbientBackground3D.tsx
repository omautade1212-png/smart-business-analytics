import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface AmbientBackground3DProps {
  /** 'full' on Home/History, 'focused' (subtler) on Dashboard/Upload so charts & tables stay crisp */
  mode?: 'full' | 'focused';
}

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  if (typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: true };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export function AmbientBackground3D({ mode = 'full' }: AmbientBackground3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [useStaticFallback, setUseStaticFallback] = useState<boolean>(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isNarrowMobile = window.innerWidth < 768;

    if (prefersReducedMotion || isNarrowMobile) {
      setUseStaticFallback(true);
      return;
    }

    const { supported, isSoftwareGl } = detectSoftwareWebGL();
    if (!supported) {
      setUseStaticFallback(true);
      return;
    }

    setUseStaticFallback(false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setUseStaticFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      60
    );
    camera.position.set(0, 0, 14);

    // Soft studio lighting matching the light SaaS palette
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xc7d2fe, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(6, 8, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x818cf8, 0.85);
    rimLight.position.set(-7, -4, 6);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const disposables: Array<{ dispose: () => void }> = [envTarget];

    // 1. Translucent frosted glass spheres at layered depths
    const sphereGeoLarge = new THREE.SphereGeometry(1.55, 32, 32);
    const sphereGeoMed = new THREE.SphereGeometry(0.95, 28, 28);
    const sphereGeoSmall = new THREE.SphereGeometry(0.58, 24, 24);
    disposables.push(sphereGeoLarge, sphereGeoMed, sphereGeoSmall);

    const sphereMatIndigo = new THREE.MeshPhysicalMaterial({
      color: 0xeef2ff,
      roughness: 0.22,
      metalness: 0.06,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
      transparent: true,
      opacity: 0.68,
    });
    const sphereMatSky = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.25,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.2,
      transparent: true,
      opacity: 0.56,
    });
    const sphereMatLavender = new THREE.MeshPhysicalMaterial({
      color: 0xe0e7ff,
      roughness: 0.3,
      metalness: 0.08,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.62,
    });
    disposables.push(sphereMatIndigo, sphereMatSky, sphereMatLavender);

    const orb1 = new THREE.Mesh(sphereGeoLarge, sphereMatIndigo);
    orb1.position.set(5.4, 2.2, -3.4);

    const orb2 = new THREE.Mesh(sphereGeoMed, sphereMatSky);
    orb2.position.set(-5.8, -1.6, -2.2);

    const orb3 = new THREE.Mesh(sphereGeoSmall, sphereMatLavender);
    orb3.position.set(-2.6, 3.3, -4.5);

    rootGroup.add(orb1, orb2, orb3);

    // 2. Subtle glowing orbital rings
    const ringGeo1 = new THREE.TorusGeometry(2.6, 0.022, 16, 96);
    const ringGeo2 = new THREE.TorusGeometry(1.75, 0.018, 16, 72);
    disposables.push(ringGeo1, ringGeo2);

    const ringMat1 = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      roughness: 0.35,
      metalness: 0.4,
      transparent: true,
      opacity: 0.22,
    });
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.4,
      metalness: 0.35,
      transparent: true,
      opacity: 0.18,
    });
    disposables.push(ringMat1, ringMat2);

    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.position.set(5.1, 1.9, -4.2);
    ring1.rotation.set(Math.PI * 0.36, -Math.PI * 0.18, 0.2);

    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.position.set(-5.3, -1.4, -3.2);
    ring2.rotation.set(-Math.PI * 0.28, Math.PI * 0.25, 0.4);

    rootGroup.add(ring1, ring2);

    // 3. Layered faceted geometric wireframe accent
    const polyGeo = new THREE.IcosahedronGeometry(1.15, 0);
    const polyEdges = new THREE.EdgesGeometry(polyGeo);
    const polyMat = new THREE.LineBasicMaterial({
      color: 0x4f46e5,
      transparent: true,
      opacity: 0.16,
    });
    disposables.push(polyGeo, polyEdges, polyMat);

    const polyWire = new THREE.LineSegments(polyEdges, polyMat);
    polyWire.position.set(4.1, -2.5, -2.8);
    rootGroup.add(polyWire);

    // 4. Subtle instanced floating particles (24 nodes, zero clutter)
    const particleCount = 24;
    const particleGeo = new THREE.SphereGeometry(0.055, 10, 10);
    const particleMat = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: 0.24,
    });
    disposables.push(particleGeo, particleMat);

    const particles = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    const particleSeeds = Array.from({ length: particleCount }, (_, i) => ({
      x: ((i * 1.97) % 14) - 7,
      y: ((i * 2.63) % 9) - 4.5,
      z: -1.5 - (i % 5) * 1.1,
      speed: 0.25 + (i % 4) * 0.08,
      phase: i * 0.7,
      scale: 0.65 + (i % 3) * 0.35,
    }));

    const dummyMat = new THREE.Matrix4();
    const dummyPos = new THREE.Vector3();
    const dummyQuat = new THREE.Quaternion();
    const dummyScale = new THREE.Vector3();

    particleSeeds.forEach((seed, idx) => {
      dummyPos.set(seed.x, seed.y, seed.z);
      dummyScale.setScalar(seed.scale);
      dummyMat.compose(dummyPos, dummyQuat, dummyScale);
      particles.setMatrixAt(idx, dummyMat);
    });
    particles.instanceMatrix.needsUpdate = true;
    particles.computeBoundingSphere();
    rootGroup.add(particles);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let scrollProgress = 0;
    let targetScrollProgress = 0;
    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;

    const handleScroll = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      targetScrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    const handlePointerMove = (e: PointerEvent) => {
      targetPointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetPointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const handleResize = () => {
      if (window.innerWidth < 768) {
        setUseStaticFallback(true);
        return;
      }
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('resize', handleResize);
    handleScroll();

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const renderFrame = (elapsed: number, delta: number) => {
      const damp = 1 - Math.exp(-3.5 * Math.min(delta, 0.1));
      scrollProgress += (targetScrollProgress - scrollProgress) * damp;
      pointerX += (targetPointerX - pointerX) * damp;
      pointerY += (targetPointerY - pointerY) * damp;

      // Subtle scroll parallax + pointer depth shift
      rootGroup.position.y = scrollProgress * 1.65;
      rootGroup.rotation.y = pointerX * 0.045;
      rootGroup.rotation.x = -pointerY * 0.03;

      orb1.position.y = 2.2 + Math.sin(elapsed * 0.42) * 0.28;
      orb1.rotation.y = elapsed * 0.08;

      orb2.position.y = -1.6 + Math.cos(elapsed * 0.38) * 0.24;
      orb2.rotation.x = elapsed * 0.06;

      orb3.position.y = 3.3 + Math.sin(elapsed * 0.52 + 1.4) * 0.2;

      ring1.rotation.z = 0.2 + elapsed * 0.06;
      ring2.rotation.z = 0.4 - elapsed * 0.05;

      polyWire.rotation.x = elapsed * 0.12;
      polyWire.rotation.y = elapsed * 0.16;
      polyWire.position.y = -2.5 + Math.sin(elapsed * 0.45 + 0.8) * 0.22;

      for (let i = 0; i < particleCount; i++) {
        const s = particleSeeds[i];
        dummyPos.set(
          s.x + Math.cos(elapsed * s.speed * 0.5 + s.phase) * 0.14,
          s.y + Math.sin(elapsed * s.speed + s.phase) * 0.22,
          s.z
        );
        dummyScale.setScalar(s.scale);
        dummyMat.compose(dummyPos, dummyQuat, dummyScale);
        particles.setMatrixAt(i, dummyMat);
      }
      particles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const tick = () => {
      if (disposed) return;
      if (!document.hidden) {
        const delta = clock.getDelta();
        const elapsed = clock.elapsedTime;
        renderFrame(elapsed, delta);
      } else {
        clock.getDelta();
      }
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      disposables.forEach((d) => d.dispose());
      particles.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const isFocused = mode === 'focused';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#F8FAFC]"
    >
      {/* Base Soft White-to-Lavender Ambient Gradients (Shared across all 4 pages) */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          isFocused ? 'opacity-65' : 'opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(62% 52% at 86% 6%, rgba(99, 102, 241, 0.11), transparent 72%), radial-gradient(50% 48% at 10% 18%, rgba(79, 70, 229, 0.075), transparent 70%), radial-gradient(55% 45% at 72% 88%, rgba(59, 130, 246, 0.065), transparent 74%), linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 45%, #EEF2FF 100%)',
        }}
      />

      {/* Fine Technological Grid Pattern */}
      <div
        className={`saas-grid-pattern absolute inset-0 transition-opacity duration-500 ${
          isFocused ? 'opacity-35' : 'opacity-65'
        }`}
        style={{
          maskImage:
            'radial-gradient(ellipse 85% 75% at 50% 28%, rgba(0,0,0,0.85), transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 75% at 50% 28%, rgba(0,0,0,0.85), transparent 100%)',
        }}
      />

      {/* Thin Curved Orbital Lines (SVG decorative depth layer) */}
      <svg
        className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
          isFocused ? 'opacity-30' : 'opacity-60'
        }`}
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="sbapArcA" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0" />
            <stop offset="50%" stopColor="#6366F1" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="sbapArcB" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0" />
            <stop offset="50%" stopColor="#818CF8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M -120 260 Q 420 40 980 280 T 1620 190"
          stroke="url(#sbapArcA)"
          strokeWidth="1.25"
        />
        <path
          d="M -80 680 Q 480 480 980 640 T 1560 510"
          stroke="url(#sbapArcB)"
          strokeWidth="1.25"
        />
      </svg>

      {/* Lightweight Three.js 3D Canvas Layer */}
      {!useStaticFallback && (
        <div
          ref={mountRef}
          className={`absolute inset-0 transition-opacity duration-500 ${
            isFocused ? 'opacity-45' : 'opacity-90'
          }`}
        />
      )}

      {/* CSS 3D / Mobile / Reduced-Motion Fallback Layer */}
      {useStaticFallback && (
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            isFocused ? 'opacity-40' : 'opacity-80'
          }`}
        >
          <div
            className="animate-float-slow absolute -top-12 right-[8%] h-64 w-64 rounded-full border border-indigo-200/50 bg-gradient-to-br from-white/90 via-indigo-50/70 to-indigo-100/40 shadow-[0_24px_60px_-20px_rgba(79,70,229,0.18)]"
          />
          <div
            className="animate-float-slow absolute bottom-[12%] -left-12 h-52 w-52 rounded-full border border-blue-200/45 bg-gradient-to-tr from-white/90 via-sky-50/60 to-indigo-100/35 shadow-[0_20px_50px_-20px_rgba(59,130,246,0.16)]"
            style={{ animationDelay: '-4s' }}
          />
          <div
            className="absolute top-[28%] right-[14%] h-40 w-40 rounded-full border border-indigo-300/30"
          />
        </div>
      )}
    </div>
  );
}
