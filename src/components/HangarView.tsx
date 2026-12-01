import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { JetConfiguration, WingType, HullStyle, MissilePodType, LiveryType } from '../types/game';
import { createPlayerJetMesh } from '../game/meshBuilders';
import { Play, Rocket, Shield, Zap, Wind, RotateCw } from 'lucide-react';

interface HangarViewProps {
  config: JetConfiguration;
  onChangeConfig: (newConfig: JetConfiguration) => void;
  onLaunch: () => void;
  onBackToMenu: () => void;
}

const WING_OPTIONS: { id: WingType; label: string; desc: string; stat: string }[] = [
  { id: 'swept_delta', label: 'Swept Delta', desc: 'Superior dogfight roll rate & top speed', stat: '+Speed & Roll' },
  { id: 'forward_strike', label: 'Forward Strike', desc: 'Canard-assisted tight turning angles', stat: '+Agility' },
  { id: 'twin_boom', label: 'Twin-Boom', desc: 'Reinforced dual-spar heavy airframe', stat: '+Armor' },
  { id: 'stealth_wing', label: 'Stealth Batwing', desc: 'Low radar cross-section & stability', stat: '+Evasion' },
];

const MISSILE_POD_OPTIONS: { id: MissilePodType; label: string; desc: string; type: string }[] = [
  { id: 'sidewinder_dual', label: 'Dual Sidewinder Rails', desc: 'Rapid-lock agile heatseeker missiles', type: 'Fast Homing' },
  { id: 'cluster_quad', label: 'Quad Cluster Pod', desc: 'Warheads split into sub-munitions on flight', type: 'Spread Area' },
  { id: 'heavy_hellfire', label: 'Heavy Hellfire Pylon', desc: 'High-payload explosive torpedoes with huge blast', type: 'Heavy Torpedo' },
  { id: 'emp_seeker', label: 'EMP Pulse Battery', desc: 'Electromagnetic burst clears enemy bullets & stuns', type: 'EMP Disabler' },
];

const HULL_OPTIONS: { id: HullStyle; label: string }[] = [
  { id: 'aerodynamic', label: 'Aerodynamic Needle' },
  { id: 'stealth', label: 'Stealth Hex Facet' },
  { id: 'titan', label: 'Titan Heavy Armored' },
];

const LIVERY_OPTIONS: { id: LiveryType; label: string; previewColor: string }[] = [
  { id: 'tactical_navy', label: 'Navy Tactical', previewColor: '#1e3a8a' },
  { id: 'stealth_charcoal', label: 'Stealth Carbon', previewColor: '#1f2937' },
  { id: 'desert_storm', label: 'Desert Ochre', previewColor: '#d97706' },
  { id: 'arctic_white', label: 'Arctic Frost', previewColor: '#e2e8f0' },
  { id: 'cyber_titanium', label: 'Cyber Titanium', previewColor: '#334155' },
];

const AFTERBURNER_COLORS = [
  { label: 'Cyan Ion', color: '#00f0ff' },
  { label: 'Amber Fire', color: '#f59e0b' },
  { label: 'Crimson Plasma', color: '#ef4444' },
  { label: 'Emerald Turbo', color: '#10b981' },
];

export const HangarView: React.FC<HangarViewProps> = ({
  config,
  onChangeConfig,
  onLaunch,
  onBackToMenu,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const jetMeshRef = useRef<THREE.Group | null>(null);
  const animFrameRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const prevMouseXRef = useRef<number>(0);

  // Initialize Three.js Turntable Studio
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(0, 4.5, 7.5);
    camera.lookAt(0, 0, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Studio Lighting Rig
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(5, 10, 6);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
    rimLight.position.set(-6, -2, -6);
    scene.add(rimLight);

    const fillLight = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.8);
    scene.add(fillLight);

    // Circular hangar pedestal with soft radial shadow
    const floorGeo = new THREE.CylinderGeometry(4.2, 4.4, 0.2, 32);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.8,
      roughness: 0.3,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -1.2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Glowing hangar ring grid
    const ringGeo = new THREE.RingGeometry(3.5, 3.65, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x0284c7 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -1.09;
    scene.add(ring);

    // Load initial jet mesh
    const jet = createPlayerJetMesh(config);
    jet.position.set(0, 0, 0);
    jet.rotation.x = 0.2; // slight tilt for top/isometric inspection
    scene.add(jet);
    jetMeshRef.current = jet;

    // Turntable interaction
    const onPointerDown = (e: PointerEvent) => {
      isDraggingRef.current = true;
      prevMouseXRef.current = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (isDraggingRef.current && jetMeshRef.current) {
        const deltaX = e.clientX - prevMouseXRef.current;
        jetMeshRef.current.rotation.y += deltaX * 0.012;
        prevMouseXRef.current = e.clientX;
      }
    };
    const onPointerUp = () => {
      isDraggingRef.current = false;
    };

    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Render loop
    const animate = () => {
      if (jetMeshRef.current && !isDraggingRef.current) {
        jetMeshRef.current.rotation.y += 0.005; // Gentle auto turntable rotation
      }
      renderer.render(scene, camera);
      animFrameRef.current = requestAnimationFrame(animate);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Update 3D mesh when configuration changes
  useEffect(() => {
    if (!sceneRef.current || !jetMeshRef.current) return;
    const currentRotY = jetMeshRef.current.rotation.y;
    sceneRef.current.remove(jetMeshRef.current);

    const newJet = createPlayerJetMesh(config);
    newJet.position.set(0, 0, 0);
    newJet.rotation.x = 0.2;
    newJet.rotation.y = currentRotY;
    sceneRef.current.add(newJet);
    jetMeshRef.current = newJet;
  }, [config]);

  // Compute stats based on configuration
  const stats = {
    speed: config.wingType === 'swept_delta' ? 95 : config.wingType === 'stealth_wing' ? 82 : config.wingType === 'forward_strike' ? 88 : 75,
    agility: config.wingType === 'forward_strike' ? 96 : config.wingType === 'swept_delta' ? 88 : 74,
    armor: config.hullStyle === 'titan' ? 95 : config.wingType === 'twin_boom' ? 85 : 70,
    missileVolley: config.missilePod === 'cluster_quad' ? 92 : config.missilePod === 'heavy_hellfire' ? 98 : config.missilePod === 'emp_seeker' ? 86 : 80,
  };

  return (
    <div className="relative w-full h-full flex flex-col lg:flex-row bg-slate-950 text-slate-100 overflow-hidden">
      {/* 3D Turntable Viewport (60% width on desktop) */}
      <div className="relative flex-1 h-[45vh] lg:h-full flex items-center justify-center">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Viewport Badge */}
        <div className="absolute top-6 left-6 flex items-center gap-2 px-3 py-1.5 bg-slate-900/80 border border-slate-700/60 rounded-md pointer-events-none">
          <RotateCw className="w-4 h-4 text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
          <span className="text-xs uppercase tracking-wider text-slate-300 font-display">Drag to Rotate Airframe</span>
        </div>

        {/* Tactical Jet Name Tag */}
        <div className="absolute bottom-6 left-6 pointer-events-none">
          <span className="text-xs text-cyan-400 tracking-widest font-mono font-semibold">STRIKE JET CALLSIGN</span>
          <h2 className="text-2xl font-bold font-display text-white tracking-wide">{config.name}</h2>
          <span className="text-xs text-slate-400">Class-A Modular Interceptor</span>
        </div>
      </div>

      {/* Customization Control Dock (40% width on desktop) */}
      <div className="w-full lg:w-[460px] h-[55vh] lg:h-full bg-slate-900/95 border-t lg:border-t-0 lg:border-l border-slate-800 p-6 flex flex-col justify-between overflow-y-auto z-10 shadow-2xl">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <span className="text-xs text-cyan-400 tracking-widest uppercase font-mono font-semibold">Hangar Outfitting</span>
              <h1 className="text-xl font-bold font-display text-white tracking-wide">Aircraft Customizer</h1>
            </div>
            <button
              onClick={onBackToMenu}
              className="text-xs px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 transition-colors"
            >
              Back to Menu
            </button>
          </div>

          {/* 1. Wing Configuration */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-cyan-400" /> Wing Configuration
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {WING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChangeConfig({ ...config, wingType: opt.id })}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    config.wingType === opt.id
                      ? 'bg-cyan-950/60 border-cyan-500 text-white shadow-sm shadow-cyan-900/40'
                      : 'bg-slate-800/70 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold font-display">{opt.label}</div>
                  <div className="text-[11px] text-slate-400 line-clamp-1">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Missile Pod System */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Rocket className="w-3.5 h-3.5 text-amber-400" /> Missile Pod Weaponry
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MISSILE_POD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChangeConfig({ ...config, missilePod: opt.id })}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    config.missilePod === opt.id
                      ? 'bg-amber-950/50 border-amber-500 text-white shadow-sm shadow-amber-900/40'
                      : 'bg-slate-800/70 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold font-display">{opt.label}</div>
                  <div className="text-[10px] text-amber-400 font-mono">{opt.type}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 3. Hull & Canopy Style */}
          <div>
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Shield className="w-3.5 h-3.5 text-blue-400" /> Hull Aerodynamics
            </label>
            <div className="grid grid-cols-3 gap-2">
              {HULL_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChangeConfig({ ...config, hullStyle: opt.id })}
                  className={`py-2 px-2 text-center text-xs font-medium rounded-lg border transition-all ${
                    config.hullStyle === opt.id
                      ? 'bg-blue-950/60 border-blue-500 text-white'
                      : 'bg-slate-800/70 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Livery / Camo Finish */}
          <div>
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 block">
              Tactical Livery & Camo
            </label>
            <div className="flex items-center gap-2">
              {LIVERY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onChangeConfig({ ...config, livery: opt.id })}
                  className={`flex-1 py-1.5 px-2 rounded-lg border flex flex-col items-center gap-1 transition-all ${
                    config.livery === opt.id
                      ? 'bg-slate-800 border-white text-white ring-1 ring-white/50'
                      : 'bg-slate-800/50 border-slate-700 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <div
                    className="w-4 h-4 rounded-full border border-slate-600"
                    style={{ backgroundColor: opt.previewColor }}
                  />
                  <span className="text-[10px] truncate max-w-full">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 5. Afterburner Color */}
          <div>
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" /> Thruster Exhaust Glow
            </label>
            <div className="flex items-center gap-2">
              {AFTERBURNER_COLORS.map((opt) => (
                <button
                  key={opt.color}
                  onClick={() => onChangeConfig({ ...config, afterburnerColor: opt.color })}
                  className={`flex-1 py-1.5 px-2 rounded-lg border text-xs flex items-center justify-center gap-1.5 transition-all ${
                    config.afterburnerColor === opt.color
                      ? 'bg-slate-800 border-cyan-400 text-white'
                      : 'bg-slate-800/50 border-slate-700 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: opt.color }} />
                  <span className="text-[11px]">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Performance Radar Bar */}
          <div className="p-3 bg-slate-950/70 rounded-lg border border-slate-800 space-y-2">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Top Speed</span>
              <span className="font-mono text-cyan-400 font-semibold">{stats.speed}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${stats.speed}%` }} />
            </div>

            <div className="flex justify-between text-xs text-slate-400">
              <span>Maneuverability</span>
              <span className="font-mono text-emerald-400 font-semibold">{stats.agility}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${stats.agility}%` }} />
            </div>

            <div className="flex justify-between text-xs text-slate-400">
              <span>Airframe Armor</span>
              <span className="font-mono text-blue-400 font-semibold">{stats.armor}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full" style={{ width: `${stats.armor}%` }} />
            </div>
          </div>
        </div>

        {/* Launch Sortie Action Button */}
        <div className="pt-4 border-t border-slate-800">
          <button
            onClick={onLaunch}
            className="w-full py-3.5 px-6 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold font-display tracking-wider rounded-lg shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2 text-base transition-all active:scale-[0.98]"
          >
            <Play className="w-5 h-5 fill-current" />
            LAUNCH SORTIE INTO COMBAT
          </button>
        </div>
      </div>
    </div>
  );
};
