import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Compass, RotateCcw, X } from 'lucide-react';
import { MissionConfig, Point } from '../types/game';
import {
  computeApollonius,
  formatCoord,
  getDistance,
  GRID_SPAN,
  mathToWorld,
} from '../utils/math';
import { createRadarGroundTexture, detectSoftwareWebGL, disposeObject3D } from '../three/models';
import { soundEngine } from '../utils/sound';

interface Explorer3DModalProps {
  open: boolean;
  initialMission?: MissionConfig | null;
  onClose: () => void;
}

export const Explorer3DModal: React.FC<Explorer3DModalProps> = ({
  open,
  initialMission,
  onClose,
}) => {
  const defaultA = useMemo<Point>(() => initialMission?.A ?? { x: 3, y: 0 }, [initialMission]);
  const defaultB = useMemo<Point>(() => initialMission?.B ?? { x: -3, y: 0 }, [initialMission]);

  const [pointA, setPointA] = useState<Point>(defaultA);
  const [pointB, setPointB] = useState<Point>(defaultB);
  const [angleDeg, setAngleDeg] = useState<number>(60);
  const [show3DSphere, setShow3DSphere] = useState<boolean>(true);
  const [proofTab, setProofTab] = useState<'geometric' | 'algebraic'>('geometric');

  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setPointA(defaultA);
      setPointB(defaultB);
      setAngleDeg(60);
    }
  }, [open, defaultA, defaultB]);

  const ap = useMemo(() => computeApollonius(pointA, pointB), [pointA, pointB]);
  const angleRad = (angleDeg * Math.PI) / 180;

  const pointP = useMemo<Point>(
    () => ({
      x: ap.center.x + ap.radius * Math.cos(angleRad),
      y: ap.center.y + ap.radius * Math.sin(angleRad),
    }),
    [ap, angleRad]
  );

  const dA = getDistance(pointP, pointA);
  const dB = getDistance(pointP, pointB);
  const ratio = dA > 0.001 ? dB / dA : 2;

  const stateRef = useRef({ pointA, pointB, pointP, ap, show3DSphere, proofTab });
  useEffect(() => {
    stateRef.current = { pointA, pointB, pointP, ap, show3DSphere, proofTab };
  });

  useEffect(() => {
    if (!open) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070d18);

    const camera = new THREE.PerspectiveCamera(
      45,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      120
    );
    camera.position.set(4, 15, 17);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 8;
    controls.maxDistance = 36;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 1.0));
    const dir = new THREE.DirectionalLight(0xffffff, 1.2);
    dir.position.set(8, 16, 10);
    scene.add(dir);

    const groundTex = createRadarGroundTexture(renderer.capabilities.getMaxAnisotropy());
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_SPAN, GRID_SPAN),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.7, metalness: 0.2 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // Markers
    const sphereGeo = new THREE.SphereGeometry(0.28, 16, 16);
    const meshA = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626 }));
    const meshB = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2 }));
    const meshP = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 18, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x10b981, emissiveIntensity: 0.9 })
    );
    const meshI = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    const meshE = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    scene.add(meshA, meshB, meshP, meshI, meshE);

    // Circle ring on ground
    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.055, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.06;
    scene.add(ringMesh);

    // 3D Apollonius Sphere (translucent wireframe/shell)
    const apSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 18),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.14,
        wireframe: true,
        depthWrite: false,
      })
    );
    scene.add(apSphere);

    // Lines BP, AP, and IP-EP (angle 90 deg proof)
    const mkLine = (hex: number) =>
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color: hex })
      );
    const lineBP = mkLine(0x06b6d4);
    const lineAP = mkLine(0xef4444);
    const lineIP = mkLine(0xfacc15);
    const lineEP = mkLine(0xfacc15);
    const lineIE = mkLine(0x64748b);
    scene.add(lineBP, lineAP, lineIP, lineEP, lineIE);

    const setLinePts = (line: THREE.Line, p1: [number, number, number], p2: [number, number, number]) => {
      const attr = line.geometry.attributes.position as THREE.BufferAttribute;
      attr.setXYZ(0, p1[0], p1[1], p1[2]);
      attr.setXYZ(1, p2[0], p2[1], p2[2]);
      attr.needsUpdate = true;
    };

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;

    const renderFrame = () => {
      if (disposed) return;
      const { pointA: A, pointB: B, pointP: P, ap: curAp, show3DSphere: showSph, proofTab: pTab } =
        stateRef.current;

      const aPos = mathToWorld(A, 0.3);
      const bPos = mathToWorld(B, 0.3);
      const pPos = mathToWorld(P, 0.36);
      const iPos = mathToWorld(curAp.internal, 0.2);
      const ePos = mathToWorld(curAp.external, 0.2);
      const cPos = mathToWorld(curAp.center, 0);

      meshA.position.set(...aPos);
      meshB.position.set(...bPos);
      meshP.position.set(...pPos);
      meshI.position.set(...iPos);
      meshE.position.set(...ePos);

      ringMesh.position.set(cPos[0], 0.06, cPos[2]);
      ringMesh.scale.set(curAp.radius, curAp.radius, 1);

      apSphere.visible = showSph;
      apSphere.position.set(cPos[0], 0, cPos[2]);
      apSphere.scale.setScalar(curAp.radius);

      setLinePts(lineBP, bPos, pPos);
      setLinePts(lineAP, aPos, pPos);
      setLinePts(lineIE, bPos, ePos);

      lineIP.visible = pTab === 'geometric';
      lineEP.visible = pTab === 'geometric';
      setLinePts(lineIP, iPos, pPos);
      setLinePts(lineEP, ePos, pPos);

      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(renderFrame, 80);
      } else {
        frameId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      groundTex.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="explorer3d-title"
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-[#0B1220] border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 id="explorer3d-title" className="text-base sm:text-lg font-bold text-slate-100">
                3D 아폴로니우스 원리 실험실
              </h2>
              <p className="text-xs text-slate-400">
                3D 홀로그램을 회전·확대하고 점 P를 움직여 어디서든 BP = 2 × AP 가 성립함을 확인하세요.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
          {/* 3D Viewport + Angle Slider */}
          <div className="lg:col-span-7 p-4 flex flex-col gap-3 bg-[#070D18] border-b lg:border-b-0 lg:border-r border-slate-800">
            <div ref={mountRef} className="w-full h-[320px] sm:h-[390px] rounded-lg overflow-hidden border border-slate-800" />

            <div className="space-y-2 bg-[#0B1220] border border-slate-800 rounded-lg p-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-300">원 위 점 P 회전 각도 (θ)</span>
                <span className="text-emerald-300 font-bold">{angleDeg}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={angleDeg}
                onChange={(e) => setAngleDeg(Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setShow3DSphere((v) => !v);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                    show3DSphere
                      ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  3D 아폴로니우스의 구: {show3DSphere ? '표시' : '숨김'}
                </button>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setPointA({ x: 3, y: 0 });
                    setPointB({ x: -3, y: 0 });
                    setAngleDeg(60);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>기본 좌표 (-3,0), (3,0)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Telemetry & Mathematical Proofs */}
          <div className="lg:col-span-5 p-5 space-y-4 overflow-y-auto">
            <div className="p-4 bg-[#111A2E] border border-slate-800 rounded-lg space-y-3">
              <div className="text-xs font-semibold text-slate-400">실시간 3D 거리 비 검증</div>
              <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
                <div className="p-2.5 bg-[#070D18] rounded-md border border-slate-800">
                  <div className="text-[11px] text-cyan-400">기지 거리 BP</div>
                  <div className="text-base font-bold text-white mt-0.5">{dB.toFixed(2)}</div>
                </div>
                <div className="p-2.5 bg-[#070D18] rounded-md border border-slate-800">
                  <div className="text-[11px] text-rose-400">드론 거리 AP</div>
                  <div className="text-base font-bold text-white mt-0.5">{dA.toFixed(2)}</div>
                </div>
                <div className="p-2.5 bg-emerald-950/40 rounded-md border border-emerald-500/40">
                  <div className="text-[11px] text-emerald-300">비율 BP : AP</div>
                  <div className="text-base font-bold text-emerald-400 mt-0.5">{ratio.toFixed(2)} : 1</div>
                </div>
              </div>
              <div className="text-xs font-mono text-slate-300 bg-[#070D18] px-3 py-2 rounded border border-slate-800">
                원의 방정식: <span className="text-emerald-300">{ap.equationText}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono text-slate-300">
                <div>내분점 I: {formatCoord(ap.internal)}</div>
                <div>외분점 E: {formatCoord(ap.external)}</div>
                <div>중심 C: {formatCoord(ap.center)}</div>
                <div>반지름 R: {ap.radius.toFixed(2)}</div>
              </div>
            </div>

            <div className="p-3.5 bg-[#111A2E] border border-slate-800 rounded-lg text-xs text-slate-300 leading-relaxed">
              <strong className="text-emerald-300">3차원 확장 원리:</strong> 2차원 평면에서는
              아폴로니우스의 <strong className="text-white">원</strong>이지만, 3차원 공간에서는 내분점과
              외분점을 지름으로 하는 <strong className="text-white">아폴로니우스의 구(Sphere)</strong>가
              형성됩니다. 전장 바닥(y=0)과의 교선이 바로 우리가 포탑을 세우는 원입니다!
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-1 p-1 bg-[#070D18] border border-slate-800 rounded-lg">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setProofTab('geometric');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    proofTab === 'geometric'
                      ? 'bg-slate-800 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  기하학적 증명 (∠IPE=90°)
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setProofTab('algebraic');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    proofTab === 'algebraic'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  대수적 증명 (좌표계)
                </button>
              </div>

              {proofTab === 'geometric' ? (
                <div className="p-4 bg-[#111A2E] border border-slate-800 rounded-lg text-xs text-slate-300 space-y-2 leading-relaxed">
                  <p>
                    1. 삼각형 PAB에서 내각 ∠APB의 이등분선은 선분 BA의{' '}
                    <span className="text-emerald-300 font-mono">2 : 1 내분점 I</span>를 지납니다.
                  </p>
                  <p>
                    2. ∠APB의 외각의 이등분선은 선분 BA의{' '}
                    <span className="text-amber-300 font-mono">2 : 1 외분점 E</span>를 지납니다.
                  </p>
                  <p>
                    3. 내각·외각 이등분선은 항상 수직이므로{' '}
                    <span className="text-yellow-300 font-semibold font-mono">∠IPE = 90°</span>가 되어,
                    점 P는 IE를 지름으로 하는 원/구 위를 움직입니다.
                  </p>
                </div>
              ) : (
                <div className="p-4 bg-[#111A2E] border border-slate-800 rounded-lg text-xs text-slate-300 space-y-1.5 leading-relaxed font-mono">
                  <div>B(-3, 0), A(3, 0), P(x, y)일 때:</div>
                  <div className="text-cyan-300">BP = 2 · AP ⟹ BP² = 4 · AP²</div>
                  <div>(x + 3)² + y² = 4[(x - 3)² + y²]</div>
                  <div>3x² - 30x + 3y² + 27 = 0</div>
                  <div className="text-emerald-300 font-bold pt-1">
                    ⟹ (x - 5)² + y² = 4² (중심 (5,0), 반지름 4)
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
