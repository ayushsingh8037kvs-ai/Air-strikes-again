import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { JetConfiguration, GameStats, WeatherType } from '../types/game';
import { createPlayerJetMesh, createEnemyMesh, createMissileMesh, createCloudMesh } from './meshBuilders';
import { WeatherSystem } from './weather';
import { soundEngine } from './audio';
import { ENEMY_ROSTER, CAMPAIGN_WAVES, WaveDefinition } from './enemyRoster';

// Preallocated math objects to guarantee zero GC during simulation
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

interface ActiveMissile {
  mesh: THREE.Group;
  type: 'sidewinder' | 'cluster' | 'hellfire' | 'emp';
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  target: ActiveEnemy | null;
  lifetime: number;
  damage: number;
  turnSpeed: number;
  isSplit?: boolean;
}

interface ActiveBullet {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  isEnemy: boolean;
  damage: number;
}

interface ActiveEnemy {
  id: string;
  blueprintId: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  health: number;
  maxHealth: number;
  scoreValue: number;
  missileCooldown: number;
  sizeCategory: 'light' | 'medium' | 'heavy' | 'boss';
  phaseTimer: number;
}

interface ActiveParticle {
  mesh: THREE.Mesh | THREE.Points;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  scaleDelta: number;
}

interface ActivePowerUp {
  mesh: THREE.Group;
  position: THREE.Vector3;
  type: 'health' | 'shield' | 'missile' | 'overcharge';
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;

  // Environment & Lighting
  private sunLight: THREE.DirectionalLight;
  private ambientLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  public weatherSystem: WeatherSystem;

  // Ocean & Terrain
  private oceanMesh: THREE.Mesh;
  private islandMeshes: THREE.Group[] = [];
  private cloudMeshes: THREE.Group[] = [];

  // Entities
  private playerJet: THREE.Group;
  private playerConfig: JetConfiguration;
  private playerPos: THREE.Vector3 = new THREE.Vector3(0, 0, 8);
  private playerVelocity: THREE.Vector3 = new THREE.Vector3(0, 0, 0);

  private bullets: ActiveBullet[] = [];
  private missiles: ActiveMissile[] = [];
  private enemies: ActiveEnemy[] = [];
  private particles: ActiveParticle[] = [];
  private powerUps: ActivePowerUp[] = [];

  // Reusable Shared Geometries & Materials
  private bulletPlayerGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6);
  private bulletEnemyGeo = new THREE.SphereGeometry(0.2, 8, 8);
  private bulletPlayerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  private bulletEnemyMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  private sparkMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true });

  // Input State
  private keys: Record<string, boolean> = {};
  private mouseAim: THREE.Vector2 = new THREE.Vector2(0, 0);
  private isPointerDown: boolean = false;
  private fireMissileRequested: boolean = false;

  // Combat Stats
  public stats: GameStats;
  private onStatsUpdate: (stats: GameStats) => void;
  private onGameOver: () => void;
  private onVictory: () => void;

  // Waves
  private currentWaveIndex: number = 0;
  private currentWaveDef: WaveDefinition | null = null;
  private waveSpawnQueue: { type: string; spawnTime: number }[] = [];
  private waveElapsed: number = 0;
  private waveCompleted: boolean = false;

  // Timers & Combat
  private vulcanCooldown: number = 0;
  private missileCooldown: number = 0;
  private superchargeTimer: number = 0;
  private cameraShake: number = 0;
  private isRunning: boolean = false;
  private animFrameId: number = 0;
  private lastTime: number = 0;
  private isSoftwareGl: boolean = false;

  constructor(
    container: HTMLElement,
    initialConfig: JetConfiguration,
    onStatsUpdate: (stats: GameStats) => void,
    onGameOver: () => void,
    onVictory: () => void
  ) {
    this.container = container;
    this.playerConfig = initialConfig;
    this.onStatsUpdate = onStatsUpdate;
    this.onGameOver = onGameOver;
    this.onVictory = onVictory;

    // Detect software WebGL
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 1. Renderer Setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, container.clientWidth / container.clientHeight, 0.5, 300);
    // Overhead angled top-down perspective
    this.camera.position.set(0, 34, 14);
    this.camera.lookAt(0, 0, -4);

    // 3. Studio Reflections
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

    // 4. Lighting Rig
    this.fog = new THREE.FogExp2(0x38bdf8, 0.012);
    this.scene.fog = this.fog;

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.6);
    this.sunLight.position.set(20, 45, 15);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.left = -25;
    this.sunLight.shadow.camera.right = 25;
    this.sunLight.shadow.camera.top = 25;
    this.sunLight.shadow.camera.bottom = -25;
    this.scene.add(this.sunLight);

    this.ambientLight = new THREE.HemisphereLight(0x93c5fd, 0x0284c7, 0.65);
    this.scene.add(this.ambientLight);

    // 5. Dynamic Weather Controller
    this.weatherSystem = new WeatherSystem(this.scene, this.sunLight, this.ambientLight, this.fog);

    // 6. Environment (Ocean & Islands & Clouds)
    this.oceanMesh = this.createOcean();
    this.scene.add(this.oceanMesh);
    this.createIslands();
    this.createClouds();

    // 7. Player Aircraft
    this.playerJet = createPlayerJetMesh(this.playerConfig);
    this.playerJet.position.copy(this.playerPos);
    this.scene.add(this.playerJet);

    // 8. Stats & Local HighScore
    const savedHighScore = parseInt(localStorage.getItem('airstrike_highscore') || '0', 10);
    this.stats = {
      score: 0,
      highScore: savedHighScore,
      wave: 1,
      health: 100,
      maxHealth: 100,
      shield: 100,
      maxShield: 100,
      vulcanHeat: 0,
      isOverheated: false,
      missiles: 6,
      maxMissiles: 6,
      currentWeather: 'sunny',
      enemiesRemaining: 0,
      killsBreakdown: {},
    };

    // 9. Input Listeners
    this.initInputListeners();
    window.addEventListener('resize', this.onResize);

    // 10. Start Wave 1
    this.loadWave(0);
  }

  private createOcean(): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(160, 240, 24, 24);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.15,
      metalness: 0.8,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, -6, 0);
    return mesh;
  }

  private createIslands() {
    for (let i = 0; i < 6; i++) {
      const island = new THREE.Group();
      const baseGeo = new THREE.CylinderGeometry(4 + Math.random() * 5, 6 + Math.random() * 6, 2.5, 8);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 });
      const islandBase = new THREE.Mesh(baseGeo, baseMat);

      const sandGeo = new THREE.CylinderGeometry(6 + Math.random() * 5, 8 + Math.random() * 6, 1.0, 8);
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 });
      const sandRing = new THREE.Mesh(sandGeo, sandMat);
      sandRing.position.y = -0.8;

      island.add(islandBase, sandRing);
      island.position.set((Math.random() - 0.5) * 60, -5.2, -60 + i * 35);
      this.scene.add(island);
      this.islandMeshes.push(island);
    }
  }

  private createClouds() {
    for (let i = 0; i < 14; i++) {
      const cloud = createCloudMesh(false);
      cloud.position.set(
        (Math.random() - 0.5) * 80,
        -1.5 + Math.random() * 5.0,
        (Math.random() - 0.5) * 120
      );
      this.scene.add(cloud);
      this.cloudMeshes.push(cloud);
    }
  }

  public updateConfig(newConfig: JetConfiguration) {
    this.playerConfig = newConfig;
    this.scene.remove(this.playerJet);
    this.playerJet = createPlayerJetMesh(this.playerConfig);
    this.playerJet.position.copy(this.playerPos);
    this.scene.add(this.playerJet);
  }

  private initInputListeners() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.fireMissileRequested = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
      this.isPointerDown = false;
    });

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => {
      soundEngine.resumeContext();
      this.isPointerDown = true;
      this.updatePointerCoords(e);
      if (e.button === 2) {
        this.fireMissileRequested = true;
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (this.isPointerDown) {
        this.updatePointerCoords(e);
      }
    });

    el.addEventListener('pointerup', () => {
      this.isPointerDown = false;
    });

    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private updatePointerCoords(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.mouseAim.set(x * 16, -y * 12);
  }

  public triggerMissileLaunch() {
    this.fireMissileRequested = true;
  }

  public setVirtualInput(dx: number, dy: number, isFiringVulcan: boolean, isFiringMissile: boolean) {
    if (dx !== 0 || dy !== 0) {
      this.playerPos.x += dx * 0.4;
      this.playerPos.z += dy * 0.4;
    }
    if (isFiringVulcan) {
      this.keys['Space'] = true;
    }
    if (isFiringMissile) {
      this.fireMissileRequested = true;
    }
  }

  private loadWave(waveIndex: number) {
    if (waveIndex >= CAMPAIGN_WAVES.length) {
      // Victory!
      this.onVictory();
      return;
    }

    this.currentWaveIndex = waveIndex;
    this.currentWaveDef = CAMPAIGN_WAVES[waveIndex];
    this.waveElapsed = 0;
    this.waveCompleted = false;
    this.waveSpawnQueue = [];

    this.stats.wave = waveIndex + 1;

    let timeAcc = 1.0;
    for (const group of this.currentWaveDef.enemies) {
      for (let i = 0; i < group.count; i++) {
        timeAcc += group.delay;
        this.waveSpawnQueue.push({
          type: group.type,
          spawnTime: timeAcc,
        });
      }
    }

    this.stats.enemiesRemaining = this.waveSpawnQueue.length;
    this.onStatsUpdate({ ...this.stats });
  }

  private spawnEnemy(blueprintId: string) {
    const blueprint = ENEMY_ROSTER[blueprintId];
    if (!blueprint) return;

    const mesh = createEnemyMesh(blueprint);
    const spawnX = (Math.random() - 0.5) * 26;
    const spawnZ = -28 - Math.random() * 8;
    mesh.position.set(spawnX, 0, spawnZ);
    this.scene.add(mesh);

    const enemy: ActiveEnemy = {
      id: Math.random().toString(36).substring(2, 9),
      blueprintId,
      mesh,
      position: mesh.position,
      velocity: new THREE.Vector3(0, 0, blueprint.speed),
      health: blueprint.health,
      maxHealth: blueprint.maxHealth,
      scoreValue: blueprint.scoreValue,
      missileCooldown: 1.5 + Math.random() * 2,
      sizeCategory: blueprint.sizeCategory,
      phaseTimer: Math.random() * 10,
    };

    this.enemies.push(enemy);

    if (blueprint.sizeCategory === 'boss') {
      this.stats.bossHealth = {
        current: enemy.health,
        max: enemy.maxHealth,
        name: blueprint.name,
      };
      this.onStatsUpdate({ ...this.stats });
    }
  }

  public start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    soundEngine.init();
    this.loop();
  }

  public stop() {
    this.isRunning = false;
    cancelAnimationFrame(this.animFrameId);
  }

  private loop = () => {
    if (!this.isRunning) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05); // Delta clamp for 60fps stability

    this.update(dt);
    this.render();

    this.animFrameId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    // 1. Player Movement & Banking
    this.updatePlayerMovement(dt);

    // 2. Player Weaponry (Vulcan & Missiles)
    this.updatePlayerWeapons(dt);

    // 3. Bullets Simulation
    this.updateBullets(dt);

    // 4. Missiles Simulation & Homing
    this.updateMissiles(dt);

    // 5. Enemy Fleet AI & Wave Spawning
    this.updateEnemies(dt);

    // 6. Particles & Debris
    this.updateParticles(dt);

    // 7. Power-ups
    this.updatePowerUps(dt);

    // 8. Environment & Scrolling Scenery
    this.updateEnvironment(dt);

    // 9. Weather Cycle Update
    this.weatherSystem.update(dt, this.playerPos.x, this.playerPos.z);
    this.stats.currentWeather = this.weatherSystem.currentWeather;

    // 10. Camera Shake decay
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 3.5);
      this.camera.position.x = (Math.random() - 0.5) * this.cameraShake * 0.8;
      this.camera.position.z = 14 + (Math.random() - 0.5) * this.cameraShake * 0.8;
    } else {
      this.camera.position.x = 0;
      this.camera.position.z = 14;
    }

    // Shield passive regeneration
    if (this.stats.shield < this.stats.maxShield) {
      this.stats.shield = Math.min(this.stats.maxShield, this.stats.shield + dt * 4);
    }

    // Sync stats callback periodically
    this.onStatsUpdate({ ...this.stats });
  }

  private updatePlayerMovement(dt: number) {
    const moveSpeed = 19;
    let dx = 0;
    let dz = 0;

    if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) dz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) dz += 1;

    // Pointer aim dragging
    if (this.isPointerDown) {
      const targetX = this.mouseAim.x;
      const targetZ = this.mouseAim.y;
      const distX = targetX - this.playerPos.x;
      const distZ = targetZ - this.playerPos.z;
      if (Math.abs(distX) > 0.4) dx += Math.sign(distX);
      if (Math.abs(distZ) > 0.4) dz += Math.sign(distZ);
    }

    if (dx !== 0 && dz !== 0) {
      dx *= 0.707;
      dz *= 0.707;
    }

    // Exponential velocity damping
    const targetVx = dx * moveSpeed;
    const targetVz = dz * moveSpeed;
    this.playerVelocity.x = THREE.MathUtils.damp(this.playerVelocity.x, targetVx, 12, dt);
    this.playerVelocity.z = THREE.MathUtils.damp(this.playerVelocity.z, targetVz, 12, dt);

    this.playerPos.x += this.playerVelocity.x * dt;
    this.playerPos.z += this.playerVelocity.z * dt;

    // Boundary constraints (top-down view arena bounds)
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -14, 14);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -12, 14);

    this.playerJet.position.copy(this.playerPos);

    // Roll banking into turns
    const targetRoll = -this.playerVelocity.x * 0.045;
    const targetPitch = -this.playerVelocity.z * 0.02;
    this.playerJet.rotation.z = THREE.MathUtils.damp(this.playerJet.rotation.z, targetRoll, 10, dt);
    this.playerJet.rotation.x = THREE.MathUtils.damp(this.playerJet.rotation.x, targetPitch, 8, dt);

    // Engine throttle audio modulation
    const speedRatio = this.playerVelocity.length() / moveSpeed;
    soundEngine.setEngineThrottle(speedRatio, dz < 0);
  }

  private updatePlayerWeapons(dt: number) {
    this.vulcanCooldown -= dt;
    this.missileCooldown -= dt;
    this.superchargeTimer = Math.max(0, this.superchargeTimer - dt);

    // Vulcan Cannon Heat Management
    if (this.stats.isOverheated) {
      this.stats.vulcanHeat = Math.max(0, this.stats.vulcanHeat - dt * 0.35);
      if (this.stats.vulcanHeat <= 0.1) {
        this.stats.isOverheated = false;
      }
    } else {
      this.stats.vulcanHeat = Math.max(0, this.stats.vulcanHeat - dt * 0.25);
    }

    // Fire Vulcan
    const fireButtonPressed = this.keys['Space'] || this.isPointerDown;
    if (fireButtonPressed && this.vulcanCooldown <= 0 && !this.stats.isOverheated) {
      this.fireVulcan();
      this.vulcanCooldown = this.superchargeTimer > 0 ? 0.06 : 0.1;
      this.stats.vulcanHeat = Math.min(1.0, this.stats.vulcanHeat + 0.04);
      if (this.stats.vulcanHeat >= 1.0) {
        this.stats.isOverheated = true;
      }
    }

    // Fire Guided Missiles
    if (this.fireMissileRequested && this.missileCooldown <= 0 && this.stats.missiles > 0) {
      this.fireMissileRequested = false;
      this.firePlayerMissile();
      this.stats.missiles--;
      this.missileCooldown = 1.0;
    } else {
      this.fireMissileRequested = false;
    }
  }

  private fireVulcan() {
    soundEngine.playVulcanFire();

    const isSuper = this.superchargeTimer > 0;
    const offsets = isSuper ? [-1.2, -0.4, 0.4, 1.2] : [-0.55, 0.55];

    for (const ox of offsets) {
      this.bulletPlayerGeo.computeBoundingSphere();
      const bulletMesh = new THREE.Mesh(this.bulletPlayerGeo, this.bulletPlayerMat);
      bulletMesh.rotation.x = Math.PI / 2;
      const bPos = new THREE.Vector3(this.playerPos.x + ox, 0, this.playerPos.z - 2.0);
      bulletMesh.position.copy(bPos);
      this.scene.add(bulletMesh);

      const vx = isSuper ? ox * 4 : 0;
      this.bullets.push({
        mesh: bulletMesh,
        position: bPos,
        velocity: new THREE.Vector3(vx, 0, -42),
        isEnemy: false,
        damage: 18,
      });
    }

    // Cannon muzzle flash sparks
    this.createMuzzleSparks(this.playerPos.x, this.playerPos.z - 2.0);
  }

  private firePlayerMissile() {
    const podType = this.playerConfig.missilePod;
    let missileType: 'sidewinder' | 'cluster' | 'hellfire' | 'emp' = 'sidewinder';
    if (podType === 'cluster_quad') missileType = 'cluster';
    else if (podType === 'heavy_hellfire') missileType = 'hellfire';
    else if (podType === 'emp_seeker') missileType = 'emp';

    soundEngine.playMissileLaunch(missileType);

    const target = this.findNearestEnemy();
    const count = missileType === 'cluster' ? 2 : podType === 'sidewinder_dual' ? 2 : 1;

    for (let i = 0; i < count; i++) {
      const side = i === 0 ? -1.4 : 1.4;
      const mMesh = createMissileMesh(missileType);
      const startPos = new THREE.Vector3(this.playerPos.x + side, 0, this.playerPos.z - 0.5);
      mMesh.position.copy(startPos);
      this.scene.add(mMesh);

      this.missiles.push({
        mesh: mMesh,
        type: missileType,
        position: startPos,
        velocity: new THREE.Vector3(side * 2, 0, -18),
        target,
        lifetime: 5.0,
        damage: missileType === 'hellfire' ? 220 : missileType === 'emp' ? 120 : 85,
        turnSpeed: missileType === 'hellfire' ? 3.5 : 6.5,
      });
    }
  }

  private findNearestEnemy(): ActiveEnemy | null {
    let nearest: ActiveEnemy | null = null;
    let minDist = Infinity;
    for (const e of this.enemies) {
      const d = this.playerPos.distanceTo(e.position);
      if (d < minDist) {
        minDist = d;
        nearest = e;
      }
    }
    return nearest;
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.position.addScaledVector(b.velocity, dt);
      b.mesh.position.copy(b.position);

      // Despawn off-screen
      if (b.position.z < -34 || b.position.z > 22 || Math.abs(b.position.x) > 22) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
        continue;
      }

      if (!b.isEnemy) {
        // Player bullet hitting enemy
        let hit = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          const hitRadius = e.sizeCategory === 'boss' ? 4.2 : e.sizeCategory === 'heavy' ? 2.2 : 1.4;
          if (b.position.distanceTo(e.position) < hitRadius) {
            e.health -= b.damage;
            soundEngine.playHit();
            this.createHitImpact(b.position);

            if (e.health <= 0) {
              this.destroyEnemy(j);
            }
            hit = true;
            break;
          }
        }
        if (hit) {
          this.scene.remove(b.mesh);
          this.bullets.splice(i, 1);
        }
      } else {
        // Enemy bullet hitting player
        if (b.position.distanceTo(this.playerPos) < 1.3) {
          this.damagePlayer(b.damage);
          this.scene.remove(b.mesh);
          this.bullets.splice(i, 1);
        }
      }
    }
  }

  private updateMissiles(dt: number) {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.lifetime -= dt;

      // Exhaust smoke particles
      this.createExhaustParticle(m.position);

      // Homing guidance
      if (m.target && this.enemies.includes(m.target)) {
        _v1.subVectors(m.target.position, m.position).normalize();
        m.velocity.lerp(_v1.multiplyScalar(28), m.turnSpeed * dt);
      } else {
        // Reacquire nearest target
        m.target = this.findNearestEnemy();
      }

      m.position.addScaledVector(m.velocity, dt);
      m.mesh.position.copy(m.position);

      // Orient missile to face its velocity
      m.mesh.quaternion.setFromUnitVectors(_v2.set(0, 0, -1), m.velocity.clone().normalize());

      // Cluster missile split logic
      if (m.type === 'cluster' && !m.isSplit && m.lifetime < 4.2) {
        m.isSplit = true;
        this.splitClusterMissile(m);
      }

      // Check hit against enemies
      let hit = false;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
        const hitRadius = e.sizeCategory === 'boss' ? 4.5 : e.sizeCategory === 'heavy' ? 2.5 : 1.6;
        if (m.position.distanceTo(e.position) < hitRadius) {
          hit = true;
          this.explodeMissile(m, e, j);
          break;
        }
      }

      if (hit || m.lifetime <= 0) {
        this.scene.remove(m.mesh);
        this.missiles.splice(i, 1);
      }
    }
  }

  private splitClusterMissile(m: ActiveMissile) {
    soundEngine.playMissileLaunch('cluster');
    for (let k = 0; k < 3; k++) {
      const subMesh = createMissileMesh('cluster');
      subMesh.scale.set(0.65, 0.65, 0.65);
      const pos = m.position.clone();
      subMesh.position.copy(pos);
      this.scene.add(subMesh);

      const angle = (k - 1) * 0.45;
      const vel = m.velocity.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);

      this.missiles.push({
        mesh: subMesh,
        type: 'cluster',
        position: pos,
        velocity: vel,
        target: this.findNearestEnemy(),
        lifetime: 3.0,
        damage: 55,
        turnSpeed: 8.0,
        isSplit: true,
      });
    }
  }

  private explodeMissile(m: ActiveMissile, directTarget: ActiveEnemy, targetIndex: number) {
    soundEngine.playExplosion(m.type === 'hellfire' ? 'boss' : 'medium');
    this.createExplosionEffect(m.position, m.type === 'hellfire' ? 3.5 : 2.0);
    this.cameraShake = m.type === 'hellfire' ? 2.4 : 1.2;

    if (m.type === 'emp') {
      // Clear enemy bullets in radius and stun enemies
      for (let bIdx = this.bullets.length - 1; bIdx >= 0; bIdx--) {
        if (this.bullets[bIdx].isEnemy && this.bullets[bIdx].position.distanceTo(m.position) < 14) {
          this.scene.remove(this.bullets[bIdx].mesh);
          this.bullets.splice(bIdx, 1);
        }
      }
    }

    // Splash damage
    const splashRadius = m.type === 'hellfire' ? 9.0 : 4.5;
    for (let eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
      const other = this.enemies[eIdx];
      const dist = m.position.distanceTo(other.position);
      if (dist < splashRadius) {
        const falloff = 1 - dist / splashRadius;
        other.health -= m.damage * falloff;
        if (other.health <= 0) {
          this.destroyEnemy(eIdx);
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    this.waveElapsed += dt;

    // Spawn queued enemies
    for (let i = this.waveSpawnQueue.length - 1; i >= 0; i--) {
      const q = this.waveSpawnQueue[i];
      if (this.waveElapsed >= q.spawnTime) {
        this.spawnEnemy(q.type);
        this.waveSpawnQueue.splice(i, 1);
      }
    }

    // Update active enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.phaseTimer += dt;
      e.missileCooldown -= dt;

      // Behavior patterns
      if (e.blueprintId === 'hornet_x') {
        // Fast strafing zigzag
        e.position.z += e.velocity.z * dt;
        e.position.x += Math.sin(e.phaseTimer * 3.5) * 8 * dt;
        e.mesh.rotation.z = Math.sin(e.phaseTimer * 3.5) * 0.4;
      } else if (e.blueprintId === 'viper_9') {
        // Swept delta dive with aimed missiles
        e.position.z += e.velocity.z * dt;
        e.position.x += Math.cos(e.phaseTimer * 2.0) * 4 * dt;
      } else if (e.blueprintId === 'spectre_b') {
        // Heavy stealth glide
        e.position.z += e.velocity.z * dt;
      } else if (e.blueprintId === 'titan_x') {
        // Boss stays at top sector and sweeps horizontally
        if (e.position.z < -10) {
          e.position.z += e.velocity.z * dt;
        } else {
          e.position.x = Math.sin(e.phaseTimer * 0.6) * 9;
        }
        // Rotate boss turrets
        e.mesh.traverse((child) => {
          if (child.name === 'boss_turret') {
            child.rotation.y += dt * 1.5;
          }
        });
      } else {
        e.position.z += e.velocity.z * dt;
      }

      e.mesh.position.copy(e.position);

      // Enemy weapons fire
      if (e.missileCooldown <= 0 && e.position.z < this.playerPos.z && e.position.z > -22) {
        this.fireEnemyWeapons(e);
        e.missileCooldown = e.sizeCategory === 'boss' ? 1.4 : e.sizeCategory === 'heavy' ? 2.5 : 3.0;
      }

      // Despawn passed enemies
      if (e.position.z > 22) {
        this.scene.remove(e.mesh);
        this.enemies.splice(i, 1);
        this.stats.enemiesRemaining = this.enemies.length + this.waveSpawnQueue.length;
      }
    }

    // Check wave complete
    if (this.waveSpawnQueue.length === 0 && this.enemies.length === 0 && !this.waveCompleted) {
      this.waveCompleted = true;
      // Refill player missiles on wave clear
      this.stats.missiles = Math.min(this.stats.maxMissiles, this.stats.missiles + 3);
      setTimeout(() => {
        this.loadWave(this.currentWaveIndex + 1);
      }, 2500);
    }
  }

  private fireEnemyWeapons(e: ActiveEnemy) {
    if (e.sizeCategory === 'boss') {
      // Boss fires 3-way spread volley
      for (const ang of [-0.3, 0, 0.3]) {
        const bulletMesh = new THREE.Mesh(this.bulletEnemyGeo, this.bulletEnemyMat);
        bulletMesh.position.copy(e.position);
        this.scene.add(bulletMesh);

        const vel = new THREE.Vector3(Math.sin(ang) * 16, 0, Math.cos(ang) * 16);
        this.bullets.push({
          mesh: bulletMesh,
          position: bulletMesh.position,
          velocity: vel,
          isEnemy: true,
          damage: 22,
        });
      }
    } else {
      // Single aimed projectile toward player
      const bulletMesh = new THREE.Mesh(this.bulletEnemyGeo, this.bulletEnemyMat);
      bulletMesh.position.copy(e.position);
      this.scene.add(bulletMesh);

      _v1.subVectors(this.playerPos, e.position).normalize().multiplyScalar(18);
      this.bullets.push({
        mesh: bulletMesh,
        position: bulletMesh.position,
        velocity: _v1.clone(),
        isEnemy: true,
        damage: 15,
      });
    }
  }

  private destroyEnemy(index: number) {
    const e = this.enemies[index];
    soundEngine.playExplosion(e.sizeCategory === 'boss' ? 'boss' : e.sizeCategory === 'heavy' ? 'medium' : 'small');
    this.createExplosionEffect(e.position, e.sizeCategory === 'boss' ? 4.5 : e.sizeCategory === 'heavy' ? 2.5 : 1.5);

    this.stats.score += e.scoreValue;
    if (this.stats.score > this.stats.highScore) {
      this.stats.highScore = this.stats.score;
      localStorage.setItem('airstrike_highscore', String(this.stats.highScore));
    }

    this.stats.killsBreakdown[e.blueprintId] = (this.stats.killsBreakdown[e.blueprintId] || 0) + 1;

    // Chance to spawn power-up
    if (Math.random() < 0.35 || e.sizeCategory === 'boss' || e.sizeCategory === 'heavy') {
      this.spawnPowerUp(e.position);
    }

    this.scene.remove(e.mesh);
    this.enemies.splice(index, 1);
    this.stats.enemiesRemaining = this.enemies.length + this.waveSpawnQueue.length;

    if (e.sizeCategory === 'boss') {
      this.stats.bossHealth = undefined;
    }
  }

  private damagePlayer(amount: number) {
    soundEngine.playHit();
    this.cameraShake = 0.8;

    if (this.stats.shield > 0) {
      const shieldDmg = Math.min(this.stats.shield, amount);
      this.stats.shield -= shieldDmg;
      amount -= shieldDmg;
    }

    if (amount > 0) {
      this.stats.health = Math.max(0, this.stats.health - amount);
      if (this.stats.health <= 0) {
        soundEngine.playExplosion('boss');
        this.createExplosionEffect(this.playerPos, 3.5);
        this.stop();
        this.onGameOver();
      }
    }
  }

  private spawnPowerUp(pos: THREE.Vector3) {
    const types: ('health' | 'shield' | 'missile' | 'overcharge')[] = ['health', 'shield', 'missile', 'overcharge'];
    const pType = types[Math.floor(Math.random() * types.length)];

    const pGroup = new THREE.Group();
    const coreGeo = new THREE.OctahedronGeometry(0.7, 0);
    const color = pType === 'health' ? 0x10b981 : pType === 'shield' ? 0x06b6d4 : pType === 'missile' ? 0xf59e0b : 0xa855f7;
    const coreMat = new THREE.MeshBasicMaterial({ color, wireframe: false });
    const core = new THREE.Mesh(coreGeo, coreMat);
    pGroup.add(core);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 6, 16), new THREE.MeshBasicMaterial({ color }));
    ring.rotation.x = Math.PI / 2;
    pGroup.add(ring);

    pGroup.position.copy(pos);
    this.scene.add(pGroup);

    this.powerUps.push({
      mesh: pGroup,
      position: pGroup.position,
      type: pType,
    });
  }

  private updatePowerUps(dt: number) {
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      p.position.z += 6.5 * dt;
      p.mesh.rotation.y += dt * 3.0;
      p.mesh.rotation.z += dt * 2.0;

      // Pickup collision
      if (p.position.distanceTo(this.playerPos) < 2.0) {
        soundEngine.playPowerup();
        if (p.type === 'health') {
          this.stats.health = Math.min(this.stats.maxHealth, this.stats.health + 40);
        } else if (p.type === 'shield') {
          this.stats.shield = Math.min(this.stats.maxShield, this.stats.shield + 60);
        } else if (p.type === 'missile') {
          this.stats.missiles = Math.min(this.stats.maxMissiles, this.stats.missiles + 3);
        } else if (p.type === 'overcharge') {
          this.superchargeTimer = 8.0;
        }

        this.scene.remove(p.mesh);
        this.powerUps.splice(i, 1);
        continue;
      }

      if (p.position.z > 22) {
        this.scene.remove(p.mesh);
        this.powerUps.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.scale.addScalar(p.scaleDelta * dt);

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private createMuzzleSparks(x: number, z: number) {
    const count = 4;
    for (let i = 0; i < count; i++) {
      const spark = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), this.sparkMat);
      spark.position.set(x + (Math.random() - 0.5) * 0.4, 0, z);
      this.scene.add(spark);
      this.particles.push({
        mesh: spark,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 6, 0, -10 - Math.random() * 8),
        life: 0.12,
        maxLife: 0.12,
        scaleDelta: -0.5,
      });
    }
  }

  private createHitImpact(pos: THREE.Vector3) {
    for (let i = 0; i < 5; i++) {
      const spark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), this.sparkMat);
      spark.position.copy(pos);
      this.scene.add(spark);
      this.particles.push({
        mesh: spark,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 12),
        life: 0.2,
        maxLife: 0.2,
        scaleDelta: -0.8,
      });
    }
  }

  private createExhaustParticle(pos: THREE.Vector3) {
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.6 });
    const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), smokeMat);
    smoke.position.copy(pos);
    this.scene.add(smoke);
    this.particles.push({
      mesh: smoke,
      velocity: new THREE.Vector3((Math.random() - 0.5) * 0.8, 0, 6),
      life: 0.25,
      maxLife: 0.25,
      scaleDelta: 1.2,
    });
  }

  private createExplosionEffect(pos: THREE.Vector3, scale: number) {
    // Fireball
    const fireGeo = new THREE.SphereGeometry(1.2 * scale, 8, 8);
    const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const fire = new THREE.Mesh(fireGeo, fireMat);
    fire.position.copy(pos);
    this.scene.add(fire);
    this.particles.push({
      mesh: fire,
      velocity: new THREE.Vector3(0, 0, 0),
      life: 0.25,
      maxLife: 0.25,
      scaleDelta: 3.5 * scale,
    });

    // Shrapnel Debris
    const debrisCount = Math.floor(10 * scale);
    for (let i = 0; i < debrisCount; i++) {
      const dMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), this.sparkMat);
      dMesh.position.copy(pos);
      this.scene.add(dMesh);
      this.particles.push({
        mesh: dMesh,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 22 * scale,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 22 * scale
        ),
        life: 0.45,
        maxLife: 0.45,
        scaleDelta: -0.4,
      });
    }
  }

  private updateEnvironment(dt: number) {
    const scrollSpeed = 16.0;

    // Scroll Islands
    for (const island of this.islandMeshes) {
      island.position.z += scrollSpeed * dt * 0.7;
      if (island.position.z > 60) {
        island.position.z = -120;
        island.position.x = (Math.random() - 0.5) * 60;
      }
    }

    // Scroll Clouds with parallax
    for (const cloud of this.cloudMeshes) {
      cloud.position.z += scrollSpeed * dt * 1.1;
      if (cloud.position.z > 50) {
        cloud.position.z = -100;
        cloud.position.x = (Math.random() - 0.5) * 80;
      }
    }
  }

  private render() {
    this.renderer.render(this.scene, this.camera);
  }

  private onResize = () => {
    if (!this.container) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  public dispose() {
    this.stop();
    window.removeEventListener('resize', this.onResize);
    this.weatherSystem.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
