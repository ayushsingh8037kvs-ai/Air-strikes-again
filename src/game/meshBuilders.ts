import * as THREE from 'three';
import { JetConfiguration, EnemyBlueprint, MissilePodType, WingType, HullStyle } from '../types/game';

// Color presets for aircraft liveries
export const LIVERY_PALETTES = {
  tactical_navy: {
    primary: 0x1e3a8a, // Deep Navy
    secondary: 0x3b82f6, // Bright Blue accent
    trim: 0x0f172a, // Dark Slate
    canopy: 0x38bdf8, // Cyan glass
    metalness: 0.6,
    roughness: 0.35,
  },
  stealth_charcoal: {
    primary: 0x1f2937, // Matte Carbon
    secondary: 0x374151, // Gunmetal
    trim: 0x111827, // Obsidian
    canopy: 0xf59e0b, // Amber Gold reflective glass
    metalness: 0.8,
    roughness: 0.25,
  },
  desert_storm: {
    primary: 0xd97706, // Desert Ochre
    secondary: 0x78350f, // Earth Tan
    trim: 0x451a03, // Camo brown
    canopy: 0x60a5fa, // Sky Blue glass
    metalness: 0.4,
    roughness: 0.55,
  },
  arctic_white: {
    primary: 0xe2e8f0, // Pure Frost White
    secondary: 0x94a3b8, // Light Slate Camo
    trim: 0x475569, // Dark Trim
    canopy: 0x06b6d4, // Ice Cyan glass
    metalness: 0.5,
    roughness: 0.3,
  },
  cyber_titanium: {
    primary: 0x334155, // Titanium Blue-Grey
    secondary: 0x10b981, // Tactical Emerald accents
    trim: 0x0284c7, // Neon Cyan pinstripe
    canopy: 0xa855f7, // Purple Ion glass
    metalness: 0.85,
    roughness: 0.15,
  },
};

/**
 * Procedural composite Player Jet (3–12 parts grouped in a THREE.Group)
 */
export function createPlayerJetMesh(config: JetConfiguration): THREE.Group {
  const jet = new THREE.Group();
  jet.name = 'player_jet';

  const palette = LIVERY_PALETTES[config.livery] || LIVERY_PALETTES.tactical_navy;

  const hullMat = new THREE.MeshStandardMaterial({
    color: palette.primary,
    metalness: palette.metalness,
    roughness: palette.roughness,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.secondary,
    metalness: palette.metalness * 0.9,
    roughness: palette.roughness + 0.1,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    metalness: 0.7,
    roughness: 0.4,
  });

  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: palette.canopy,
    metalness: 0.9,
    roughness: 0.1,
    transmission: 0.4,
    transparent: true,
    opacity: 0.85,
    reflectivity: 0.9,
  });

  const engineNozzleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.9,
    roughness: 0.2,
  });

  const thrusterColor = new THREE.Color(config.afterburnerColor || '#00f0ff');
  const thrusterGlowMat = new THREE.MeshBasicMaterial({
    color: thrusterColor,
  });

  // 1. FUSELAGE / HULL
  createHull(jet, config.hullStyle, hullMat, accentMat, darkTrimMat);

  // 2. COCKPIT CANOPY
  createCanopy(jet, config.hullStyle, canopyMat);

  // 3. WINGS
  createWings(jet, config.wingType, hullMat, accentMat);

  // 4. VERTICAL STABILIZERS / TAILS
  createTailFins(jet, config.hullStyle, accentMat, darkTrimMat);

  // 5. MISSILE PYLONS & RAILS
  createMissilePods(jet, config.missilePod, darkTrimMat, thrusterColor);

  // 6. AFTERBURNER EXHAUST NOZZLES & GLOW
  createEngines(jet, engineNozzleMat, thrusterGlowMat);

  return jet;
}

function createHull(
  group: THREE.Group,
  style: HullStyle,
  hullMat: THREE.Material,
  accentMat: THREE.Material,
  trimMat: THREE.Material
) {
  if (style === 'stealth') {
    // Faceted stealth wedge fuselage
    const bodyGeo = new THREE.CylinderGeometry(0.2, 0.95, 3.8, 6);
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, hullMat);
    body.scale.set(1.4, 0.45, 1);
    body.position.set(0, 0, 0);
    group.add(body);

    // Chiseled nose cone
    const noseGeo = new THREE.ConeGeometry(0.7, 1.8, 4);
    noseGeo.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, accentMat);
    nose.scale.set(1.1, 0.4, 1);
    nose.position.set(0, 0, -2.5);
    group.add(nose);
  } else if (style === 'titan') {
    // Armored reinforced heavy hull
    const bodyGeo = new THREE.BoxGeometry(1.4, 0.7, 3.6);
    const body = new THREE.Mesh(bodyGeo, hullMat);
    group.add(body);

    const armorGeo = new THREE.BoxGeometry(1.6, 0.25, 2.2);
    const armor = new THREE.Mesh(armorGeo, trimMat);
    armor.position.set(0, 0.25, 0.2);
    group.add(armor);

    const noseGeo = new THREE.CylinderGeometry(0.4, 0.8, 1.6, 8);
    noseGeo.rotateX(Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, accentMat);
    nose.position.set(0, 0, -2.4);
    group.add(nose);
  } else {
    // Sleek aerodynamic needle
    const bodyGeo = new THREE.ConeGeometry(0.7, 4.4, 12);
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, hullMat);
    body.scale.set(1.2, 0.5, 1);
    body.position.set(0, 0, -0.4);
    group.add(body);

    const midGeo = new THREE.CylinderGeometry(0.7, 0.65, 1.8, 12);
    midGeo.rotateX(Math.PI / 2);
    const mid = new THREE.Mesh(midGeo, accentMat);
    mid.scale.set(1.1, 0.45, 1);
    mid.position.set(0, 0, 1.2);
    group.add(mid);
  }
}

function createCanopy(group: THREE.Group, style: HullStyle, canopyMat: THREE.Material) {
  const canopyGeo = new THREE.SphereGeometry(0.4, 16, 12);
  canopyGeo.scale(0.8, 0.6, 2.2);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.35, -0.7);
  group.add(canopy);
}

function createWings(group: THREE.Group, wingType: WingType, wingMat: THREE.Material, accentMat: THREE.Material) {
  const wingGroup = new THREE.Group();

  if (wingType === 'swept_delta') {
    // Classic high-speed swept delta wing
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(3.2, 1.6);
    shape.lineTo(2.9, 2.2);
    shape.lineTo(0.4, 1.8);
    shape.lineTo(0, 1.2);
    shape.closePath();

    const extrudeSettings = { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03 };
    const wingGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    wingGeo.rotateX(-Math.PI / 2);

    // Right wing
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0.4, 0, -0.4);
    wingGroup.add(rightWing);

    // Left wing
    const leftWing = rightWing.clone();
    leftWing.scale.set(-1, 1, 1);
    leftWing.position.set(-0.4, 0, -0.4);
    wingGroup.add(leftWing);

    // Wingtip missile rails / winglets
    const railGeo = new THREE.BoxGeometry(0.12, 0.4, 1.4);
    const rightRail = new THREE.Mesh(railGeo, accentMat);
    rightRail.position.set(3.3, 0.1, 1.2);
    const leftRail = rightRail.clone();
    leftRail.position.x = -3.3;
    wingGroup.add(rightRail, leftRail);
  } else if (wingType === 'forward_strike') {
    // Forward-swept aerodynamic wing
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(3.0, -1.2);
    shape.lineTo(2.7, -0.5);
    shape.lineTo(0.5, 1.4);
    shape.lineTo(0, 1.0);
    shape.closePath();

    const extrudeSettings = { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03 };
    const wingGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    wingGeo.rotateX(-Math.PI / 2);

    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0.4, 0, 0.4);
    wingGroup.add(rightWing);

    const leftWing = rightWing.clone();
    leftWing.scale.set(-1, 1, 1);
    leftWing.position.set(-0.4, 0, 0.4);
    wingGroup.add(leftWing);

    // Canards on forward fuselage
    const canardGeo = new THREE.BoxGeometry(1.2, 0.04, 0.6);
    const rightCanard = new THREE.Mesh(canardGeo, accentMat);
    rightCanard.position.set(1.0, 0.05, -1.8);
    rightCanard.rotation.y = 0.2;
    const leftCanard = rightCanard.clone();
    leftCanard.position.x = -1.0;
    leftCanard.rotation.y = -0.2;
    wingGroup.add(rightCanard, leftCanard);
  } else if (wingType === 'twin_boom') {
    // Twin boom heavy intercepter
    const mainWingGeo = new THREE.BoxGeometry(5.4, 0.12, 1.2);
    const mainWing = new THREE.Mesh(mainWingGeo, wingMat);
    mainWing.position.set(0, 0, 0.2);
    wingGroup.add(mainWing);

    // Twin tail booms extending backwards
    const boomGeo = new THREE.CylinderGeometry(0.2, 0.22, 3.4, 8);
    boomGeo.rotateX(Math.PI / 2);
    const rightBoom = new THREE.Mesh(boomGeo, accentMat);
    rightBoom.position.set(1.5, 0.1, 1.2);
    const leftBoom = rightBoom.clone();
    leftBoom.position.x = -1.5;
    wingGroup.add(rightBoom, leftBoom);

    // Rear horizontal stabilizer connecting the twin booms
    const rearWingGeo = new THREE.BoxGeometry(3.2, 0.08, 0.8);
    const rearWing = new THREE.Mesh(rearWingGeo, wingMat);
    rearWing.position.set(0, 0.4, 2.7);
    wingGroup.add(rearWing);
  } else {
    // Stealth flying wing
    const shape = new THREE.Shape();
    shape.moveTo(0, -1.8);
    shape.lineTo(3.8, 1.6);
    shape.lineTo(2.2, 2.0);
    shape.lineTo(0, 1.2);
    shape.closePath();

    const extrudeSettings = { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04 };
    const wingGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    wingGeo.rotateX(-Math.PI / 2);

    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.position.set(0, 0, 0);
    wingGroup.add(rightWing);

    const leftWing = rightWing.clone();
    leftWing.scale.set(-1, 1, 1);
    wingGroup.add(leftWing);
  }

  group.add(wingGroup);
}

function createTailFins(group: THREE.Group, hullStyle: HullStyle, finMat: THREE.Material, trimMat: THREE.Material) {
  // Canted twin vertical stabilizers
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.4, 1.3);
  finShape.lineTo(0.9, 1.3);
  finShape.lineTo(1.4, 0);
  finShape.closePath();

  const extrudeSettings = { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 };
  const finGeo = new THREE.ExtrudeGeometry(finShape, extrudeSettings);

  const rightFin = new THREE.Mesh(finGeo, finMat);
  rightFin.position.set(0.65, 0.1, 1.2);
  rightFin.rotation.z = -0.25; // Canted outward
  rightFin.rotation.y = -Math.PI / 2;

  const leftFin = rightFin.clone();
  leftFin.position.x = -0.65;
  leftFin.rotation.z = 0.25;

  group.add(rightFin, leftFin);
}

function createMissilePods(
  group: THREE.Group,
  podType: MissilePodType,
  pylonMat: THREE.Material,
  accentColor: THREE.Color
) {
  const podsGroup = new THREE.Group();
  podsGroup.name = 'missile_pods';

  const missileMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.5,
    roughness: 0.3,
  });

  const tipMat = new THREE.MeshBasicMaterial({ color: accentColor });

  if (podType === 'cluster_quad') {
    // 4 rocket tubes per side
    for (const side of [-1, 1]) {
      const pylonGeo = new THREE.BoxGeometry(0.12, 0.25, 0.9);
      const pylon = new THREE.Mesh(pylonGeo, pylonMat);
      pylon.position.set(side * 1.5, -0.2, 0.2);
      podsGroup.add(pylon);

      for (let i = 0; i < 4; i++) {
        const ox = ((i % 2) - 0.5) * 0.18;
        const oy = (Math.floor(i / 2) - 0.5) * 0.18;
        const tubeGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8);
        tubeGeo.rotateX(Math.PI / 2);
        const tube = new THREE.Mesh(tubeGeo, pylonMat);
        tube.position.set(side * 1.5 + ox, -0.3 + oy, 0.3);
        podsGroup.add(tube);
      }
    }
  } else if (podType === 'heavy_hellfire') {
    // Single heavy torpedo rack on each wing
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 1.2), pylonMat);
      pylon.position.set(side * 1.6, -0.22, 0.3);
      podsGroup.add(pylon);

      // Heavy missile body
      const missGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.6, 8);
      missGeo.rotateX(Math.PI / 2);
      const heavyMissile = new THREE.Mesh(missGeo, missileMat);
      heavyMissile.position.set(side * 1.6, -0.45, 0.3);

      const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 8), tipMat);
      noseCone.rotateX(-Math.PI / 2);
      noseCone.position.set(side * 1.6, -0.45, -0.7);

      podsGroup.add(heavyMissile, noseCone);
    }
  } else if (podType === 'emp_seeker') {
    // EMP emitter coils
    for (const side of [-1, 1]) {
      const coilPod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 8), pylonMat);
      coilPod.rotateX(Math.PI / 2);
      coilPod.position.set(side * 1.4, -0.25, 0.2);

      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 16), tipMat);
      glowRing.position.set(side * 1.4, -0.25, -0.3);
      glowRing.rotateX(Math.PI / 2);

      podsGroup.add(coilPod, glowRing);
    }
  } else {
    // Dual Sidewinder Rails
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 1.3), pylonMat);
      rail.position.set(side * 1.6, -0.15, 0.2);
      podsGroup.add(rail);

      const miss = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 8), missileMat);
      miss.rotateX(Math.PI / 2);
      miss.position.set(side * 1.6, -0.28, 0.25);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 8), tipMat);
      tip.rotateX(-Math.PI / 2);
      tip.position.set(side * 1.6, -0.28, -0.55);

      podsGroup.add(miss, tip);
    }
  }

  group.add(podsGroup);
}

function createEngines(group: THREE.Group, nozzleMat: THREE.Material, glowMat: THREE.Material) {
  for (const side of [-1, 1]) {
    const nozzleGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.7, 12);
    nozzleGeo.rotateX(Math.PI / 2);
    const nozzle = new THREE.Mesh(nozzleGeo, nozzleMat);
    nozzle.position.set(side * 0.45, 0, 2.0);

    const glowGeo = new THREE.CylinderGeometry(0.2, 0.02, 0.8, 12);
    glowGeo.rotateX(Math.PI / 2);
    const flame = new THREE.Mesh(glowGeo, glowMat);
    flame.name = 'engine_flame';
    flame.position.set(side * 0.45, 0, 2.6);

    group.add(nozzle, flame);
  }
}

/**
 * Procedural composite Enemy Aeroplanes (Diverse shapes, sizes, and names)
 */
export function createEnemyMesh(blueprint: EnemyBlueprint): THREE.Group {
  const enemy = new THREE.Group();
  enemy.name = `enemy_${blueprint.id}`;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: blueprint.color,
    metalness: 0.65,
    roughness: 0.35,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: blueprint.accentColor,
    metalness: 0.5,
    roughness: 0.4,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.8,
    roughness: 0.3,
  });

  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xef4444, // menacing red scanner
  });

  if (blueprint.geometryType === 'interceptor') {
    // "Hornet-X" Dart Interceptor (Light, dart-winged, agile, double-needle nose)
    const hullGeo = new THREE.ConeGeometry(0.5, 3.2, 6);
    hullGeo.rotateX(-Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, bodyMat);
    hull.scale.set(1.1, 0.45, 1);
    enemy.add(hull);

    // Needle wings
    const wingGeo = new THREE.BoxGeometry(3.6, 0.05, 0.9);
    const wing = new THREE.Mesh(wingGeo, accentMat);
    wing.position.set(0, 0, 0.2);
    enemy.add(wing);

    // Glowing red scanner visor
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.2), eyeMat);
    eye.position.set(0, 0.1, 1.4);
    enemy.add(eye);

    // Jet engine thruster
    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.5, 8), darkMat);
    thruster.rotateX(Math.PI / 2);
    thruster.position.set(0, 0, -1.6);
    enemy.add(thruster);
  } else if (blueprint.geometryType === 'bomber') {
    // "Viper-9" Swept Fighter (Medium fighter with swept delta, twin tails)
    const bodyGeo = new THREE.CylinderGeometry(0.3, 0.7, 3.8, 8);
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.scale.set(1.2, 0.55, 1);
    enemy.add(body);

    const noseGeo = new THREE.ConeGeometry(0.6, 1.6, 8);
    noseGeo.rotateX(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, accentMat);
    nose.scale.set(1.2, 0.5, 1);
    nose.position.set(0, 0, 2.5);
    enemy.add(nose);

    // Swept delta wings
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(2.8, -1.8);
    shape.lineTo(2.4, -2.4);
    shape.lineTo(0.5, -1.2);
    shape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
    wingGeo.rotateX(-Math.PI / 2);

    const rWing = new THREE.Mesh(wingGeo, accentMat);
    rWing.position.set(0.4, 0, 0.5);
    const lWing = rWing.clone();
    lWing.scale.set(-1, 1, 1);
    lWing.position.set(-0.4, 0, 0.5);
    enemy.add(rWing, lWing);

    // Twin tail fins
    const finGeo = new THREE.BoxGeometry(0.06, 0.9, 0.8);
    const rFin = new THREE.Mesh(finGeo, darkMat);
    rFin.position.set(0.5, 0.45, -1.4);
    const lFin = rFin.clone();
    lFin.position.x = -0.5;
    enemy.add(rFin, lFin);
  } else if (blueprint.geometryType === 'stealth') {
    // "Spectre-B" Stealth Flying Wing (Heavy stealth wedge)
    const shape = new THREE.Shape();
    shape.moveTo(0, 2.2);
    shape.lineTo(4.6, -1.4);
    shape.lineTo(2.8, -2.2);
    shape.lineTo(0, -1.2);
    shape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05 });
    wingGeo.rotateX(-Math.PI / 2);

    const rWing = new THREE.Mesh(wingGeo, bodyMat);
    const lWing = rWing.clone();
    lWing.scale.set(-1, 1, 1);
    enemy.add(rWing, lWing);

    // Stealth canopy & faceted dorsal spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 2.8), accentMat);
    spine.position.set(0, 0.2, 0);
    enemy.add(spine);
  } else if (blueprint.geometryType === 'gunship') {
    // "Goliath-IV" Twin-Fuselage Gunship (Heavy dual rotor/turbine craft)
    const leftHull = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 4.2, 8), bodyMat);
    leftHull.rotateX(Math.PI / 2);
    leftHull.position.set(-1.4, 0, 0);

    const rightHull = leftHull.clone();
    rightHull.position.x = 1.4;

    const crossWing = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 1.6), accentMat);
    crossWing.position.set(0, 0.1, 0.4);

    const centerCockpit = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 2.2), darkMat);
    centerCockpit.position.set(0, 0.25, 0.8);

    // Twin chin turrets
    const turretGeo = new THREE.SphereGeometry(0.25, 8, 8);
    const turret = new THREE.Mesh(turretGeo, eyeMat);
    turret.position.set(0, -0.3, 1.8);

    enemy.add(leftHull, rightHull, crossWing, centerCockpit, turret);
  } else {
    // "Titan-X" Aerial Fortress Boss (Giant multi-section flying dreadnought)
    const mainHull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 6.5), bodyMat);
    enemy.add(mainHull);

    // Upper command deck
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 3.2), accentMat);
    bridge.position.set(0, 0.8, 0.5);
    enemy.add(bridge);

    // Glowing core reactor
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 16), coreMat);
    core.name = 'boss_core';
    core.position.set(0, 1.25, -0.4);
    enemy.add(core);

    // 4 Heavy Outrigger Engine Nacelles
    for (const x of [-2.6, 2.6]) {
      for (const z of [-1.8, 1.8]) {
        const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 3.0, 10), darkMat);
        engine.rotateX(Math.PI / 2);
        engine.position.set(x, -0.2, z);
        enemy.add(engine);

        // Heavy wing pylons
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.9), accentMat);
        pylon.position.set(x * 0.5, 0, z);
        enemy.add(pylon);
      }
    }

    // 3 Rotating Flak Turrets
    for (const tPos of [
      [0, 1.1, 1.6],
      [-1.4, 0.6, -1.0],
      [1.4, 0.6, -1.0],
    ]) {
      const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.25, 12), darkMat);
      turretBase.position.set(tPos[0], tPos[1], tPos[2]);
      const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8), accentMat);
      gunBarrel.rotateX(Math.PI / 2);
      gunBarrel.position.set(0, 0.1, 0.4);
      turretBase.add(gunBarrel);
      turretBase.name = 'boss_turret';
      enemy.add(turretBase);
    }
  }

  // Scale according to size category
  const scaleMult = blueprint.sizeCategory === 'boss' ? 2.2 : blueprint.sizeCategory === 'heavy' ? 1.5 : blueprint.sizeCategory === 'medium' ? 1.1 : 0.85;
  enemy.scale.set(scaleMult, scaleMult, scaleMult);

  return enemy;
}

/**
 * Procedural Missile 3D Mesh
 */
export function createMissileMesh(type: 'sidewinder' | 'cluster' | 'hellfire' | 'emp'): THREE.Group {
  const missile = new THREE.Group();
  missile.name = 'missile';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: type === 'hellfire' ? 0x1e293b : type === 'emp' ? 0x0284c7 : 0xf8fafc,
    metalness: 0.7,
    roughness: 0.3,
  });

  const tipColor = type === 'emp' ? 0x00f0ff : type === 'hellfire' ? 0xff5500 : 0xf59e0b;
  const tipMat = new THREE.MeshBasicMaterial({ color: tipColor });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });

  // Main rocket cylinder
  const length = type === 'hellfire' ? 1.4 : 1.1;
  const radius = type === 'hellfire' ? 0.14 : 0.09;
  const bodyGeo = new THREE.CylinderGeometry(radius, radius, length, 8);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  missile.add(body);

  // Nose tip
  const tipGeo = new THREE.ConeGeometry(radius, 0.35, 8);
  tipGeo.rotateX(-Math.PI / 2);
  const tip = new THREE.Mesh(tipGeo, tipMat);
  tip.position.set(0, 0, -length / 2 - 0.17);
  missile.add(tip);

  // 4 Tail fins
  for (let i = 0; i < 4; i++) {
    const finGeo = new THREE.BoxGeometry(0.02, 0.28, 0.3);
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.rotation.z = (i * Math.PI) / 2;
    fin.position.set(0, 0, length / 2 - 0.15);
    missile.add(fin);
  }

  // Rocket exhaust flame
  const flameGeo = new THREE.ConeGeometry(radius * 0.9, 0.6, 8);
  flameGeo.rotateX(Math.PI / 2);
  const flame = new THREE.Mesh(flameGeo, tipMat);
  flame.position.set(0, 0, length / 2 + 0.3);
  missile.add(flame);

  return missile;
}

/**
 * Procedural volumetric-looking Cloud Cluster
 */
export function createCloudMesh(isStorm: boolean = false): THREE.Group {
  const cloud = new THREE.Group();
  const color = isStorm ? 0x334155 : 0xffffff;
  const opacity = isStorm ? 0.75 : 0.6;

  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.95,
    metalness: 0.05,
    transparent: true,
    opacity,
    depthWrite: false,
  });

  const puffCount = 5 + Math.floor(Math.random() * 4);
  for (let i = 0; i < puffCount; i++) {
    const r = 2.5 + Math.random() * 2.8;
    const geo = new THREE.SphereGeometry(r, 8, 8);
    const puff = new THREE.Mesh(geo, mat);
    puff.position.set(
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 1.5,
      (Math.random() - 0.5) * 5
    );
    cloud.add(puff);
  }

  cloud.scale.set(1.4, 0.7, 1.4);
  return cloud;
}
