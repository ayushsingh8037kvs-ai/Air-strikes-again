import * as THREE from 'three';
import { WeatherType } from '../types/game';
import { soundEngine } from './audio';

export interface WeatherColors {
  sky: number;
  sun: number;
  ambient: number;
  ocean: number;
  fog: number;
}

export const WEATHER_CONFIGS: Record<WeatherType, {
  sunIntensity: number;
  ambientIntensity: number;
  rainIntensity: number;
  cloudOpacity: number;
  colors: WeatherColors;
}> = {
  sunny: {
    sunIntensity: 1.6,
    ambientIntensity: 0.65,
    rainIntensity: 0.0,
    cloudOpacity: 0.45,
    colors: {
      sky: 0x38bdf8, // Vibrant Sky Azure
      sun: 0xfffbeb, // Golden White Sunlight
      ambient: 0x93c5fd, // Light Blue Sky Fill
      ocean: 0x0284c7, // Azure Ocean
      fog: 0x38bdf8,
    },
  },
  overcast: {
    sunIntensity: 0.6,
    ambientIntensity: 0.45,
    rainIntensity: 0.05,
    cloudOpacity: 0.75,
    colors: {
      sky: 0x64748b, // Slate Gray
      sun: 0xe2e8f0, // Muted Daylight
      ambient: 0x475569, // Cool Slate Fill
      ocean: 0x1e293b, // Deep Navy Slate
      fog: 0x64748b,
    },
  },
  rainy_storm: {
    sunIntensity: 0.15,
    ambientIntensity: 0.25,
    rainIntensity: 1.0,
    cloudOpacity: 0.9,
    colors: {
      sky: 0x0f172a, // Deep Charcoal Night Storm
      sun: 0x94a3b8, // Dim Lightning Rim
      ambient: 0x1e293b, // Dark Storm Ambient
      ocean: 0x0b0f19, // Inky Sea
      fog: 0x0f172a,
    },
  },
};

export class WeatherSystem {
  public currentWeather: WeatherType = 'sunny';
  private targetWeather: WeatherType = 'sunny';
  private transitionTimer: number = 0;
  private readonly cycleDuration: number = 45; // Auto cycle every 45s if enabled
  private autoCycle: boolean = true;
  private weatherElapsed: number = 0;

  // Scene references
  private scene: THREE.Scene;
  private sunLight: THREE.DirectionalLight;
  private ambientLight: THREE.HemisphereLight;
  private lightningLight: THREE.PointLight;
  private fog: THREE.FogExp2;

  // Rain particle system
  private rainLines: THREE.LineSegments | null = null;
  private rainCount: number = 1500;
  private rainVelocities: Float32Array;
  private rainPositions: Float32Array;

  // Lightning state
  private lightningTimer: number = 5.0;
  private isFlashing: boolean = false;
  private flashProgress: number = 0;

  // Wind offset
  public wind: THREE.Vector2 = new THREE.Vector2(0, 0);

  constructor(
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    ambientLight: THREE.HemisphereLight,
    fog: THREE.FogExp2
  ) {
    this.scene = scene;
    this.sunLight = sunLight;
    this.ambientLight = ambientLight;
    this.fog = fog;

    // Lightning flash point light
    this.lightningLight = new THREE.PointLight(0xffffff, 0, 120);
    this.lightningLight.position.set(0, 30, -10);
    this.scene.add(this.lightningLight);

    // Initialize Rain System
    this.rainPositions = new Float32Array(this.rainCount * 6); // 2 vertices per line * 3 coordinates
    this.rainVelocities = new Float32Array(this.rainCount);
    this.initRain();
  }

  private initRain() {
    const geo = new THREE.BufferGeometry();
    const boxSize = 70;

    for (let i = 0; i < this.rainCount; i++) {
      const x = (Math.random() - 0.5) * boxSize;
      const y = Math.random() * 35;
      const z = (Math.random() - 0.5) * boxSize;
      const len = 1.2 + Math.random() * 1.5;

      const idx = i * 6;
      // Vertex 1: top
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;

      // Vertex 2: bottom (slight wind tilt)
      this.rainPositions[idx + 3] = x - 0.15;
      this.rainPositions[idx + 4] = y - len;
      this.rainPositions[idx + 5] = z;

      this.rainVelocities[i] = 35 + Math.random() * 25;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));

    const mat = new THREE.LineBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.0, // Starts invisible in sunny
      depthWrite: false,
    });

    this.rainLines = new THREE.LineSegments(geo, mat);
    this.scene.add(this.rainLines);
  }

  public setWeather(weather: WeatherType, immediate: boolean = false) {
    this.targetWeather = weather;
    if (immediate) {
      this.currentWeather = weather;
      this.transitionTimer = 1.0;
      this.applyWeatherState(1.0);
    } else {
      this.transitionTimer = 0.0;
    }
  }

  public toggleWeather(): WeatherType {
    const sequence: WeatherType[] = ['sunny', 'overcast', 'rainy_storm'];
    const nextIdx = (sequence.indexOf(this.targetWeather) + 1) % sequence.length;
    this.setWeather(sequence[nextIdx]);
    return sequence[nextIdx];
  }

  public setAutoCycle(enabled: boolean) {
    this.autoCycle = enabled;
  }

  public update(dt: number, playerX: number, playerZ: number) {
    this.weatherElapsed += dt;

    // Automatic weather progression if autoCycle is on
    if (this.autoCycle && this.weatherElapsed > this.cycleDuration) {
      this.weatherElapsed = 0;
      this.toggleWeather();
    }

    // Weather transition interpolation
    if (this.currentWeather !== this.targetWeather) {
      this.transitionTimer += dt * 0.4; // 2.5s transition
      if (this.transitionTimer >= 1.0) {
        this.currentWeather = this.targetWeather;
        this.transitionTimer = 1.0;
      }
      this.applyWeatherState(this.transitionTimer);
    }

    // Update Rain Particles
    this.updateRain(dt, playerX, playerZ);

    // Update Lightning during rainy storm
    if (this.currentWeather === 'rainy_storm' || this.targetWeather === 'rainy_storm') {
      this.updateLightning(dt, playerX, playerZ);
    } else {
      this.lightningLight.intensity = 0;
    }
  }

  private applyWeatherState(t: number) {
    const fromCfg = WEATHER_CONFIGS[this.currentWeather];
    const toCfg = WEATHER_CONFIGS[this.targetWeather];

    // Lerp lighting intensities
    const sunInt = THREE.MathUtils.lerp(fromCfg.sunIntensity, toCfg.sunIntensity, t);
    const ambInt = THREE.MathUtils.lerp(fromCfg.ambientIntensity, toCfg.ambientIntensity, t);
    const rainInt = THREE.MathUtils.lerp(fromCfg.rainIntensity, toCfg.rainIntensity, t);

    this.sunLight.intensity = sunInt;
    this.ambientLight.intensity = ambInt;

    // Lerp colors
    const fromSky = new THREE.Color(fromCfg.colors.sky);
    const toSky = new THREE.Color(toCfg.colors.sky);
    const currentSky = fromSky.clone().lerp(toSky, t);
    this.scene.background = currentSky;
    this.fog.color = currentSky;

    const fromSun = new THREE.Color(fromCfg.colors.sun);
    const toSun = new THREE.Color(toCfg.colors.sun);
    this.sunLight.color.copy(fromSun.lerp(toSun, t));

    // Update rain lines opacity
    if (this.rainLines) {
      (this.rainLines.material as THREE.LineBasicMaterial).opacity = rainInt * 0.75;
    }

    // Web Audio rain ambient
    soundEngine.setRainIntensity(rainInt);
  }

  private updateRain(dt: number, px: number, pz: number) {
    if (!this.rainLines) return;
    const posAttr = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
    const array = posAttr.array as Float32Array;
    const boxSize = 70;

    for (let i = 0; i < this.rainCount; i++) {
      const idx = i * 6;
      const speed = this.rainVelocities[i];

      // Fall down
      array[idx + 1] -= speed * dt;
      array[idx + 4] -= speed * dt;

      // Wrap around player's position
      if (array[idx + 4] < -1.0) {
        const x = px + (Math.random() - 0.5) * boxSize;
        const z = pz + (Math.random() - 0.5) * boxSize;
        const y = 25 + Math.random() * 10;
        const len = 1.2 + Math.random() * 1.5;

        array[idx] = x;
        array[idx + 1] = y;
        array[idx + 2] = z;

        array[idx + 3] = x - 0.2;
        array[idx + 4] = y - len;
        array[idx + 5] = z;
      }
    }

    posAttr.needsUpdate = true;
  }

  private updateLightning(dt: number, px: number, pz: number) {
    this.lightningTimer -= dt;

    if (this.lightningTimer <= 0 && !this.isFlashing) {
      // Trigger lightning strike!
      this.isFlashing = true;
      this.flashProgress = 0;
      this.lightningTimer = 5.0 + Math.random() * 6.0; // Next in 5-11 seconds

      // Position lightning close to combat area
      this.lightningLight.position.set(
        px + (Math.random() - 0.5) * 30,
        28,
        pz + (Math.random() - 0.5) * 20
      );

      soundEngine.playLightningThunder();
    }

    if (this.isFlashing) {
      this.flashProgress += dt * 10; // ~0.15s duration
      // Double flash signature
      let intensity = 0;
      if (this.flashProgress < 0.4) {
        intensity = 6.0 * (1 - this.flashProgress / 0.4);
      } else if (this.flashProgress > 0.5 && this.flashProgress < 0.8) {
        intensity = 4.0 * (1 - (this.flashProgress - 0.5) / 0.3);
      } else if (this.flashProgress >= 1.0) {
        this.isFlashing = false;
        intensity = 0;
      }

      this.lightningLight.intensity = intensity;
      if (intensity > 0) {
        this.fog.color.setHex(0xe2e8f0);
      } else {
        this.fog.color.setHex(WEATHER_CONFIGS.rainy_storm.colors.fog);
      }
    }
  }

  public dispose() {
    if (this.rainLines) {
      this.rainLines.geometry.dispose();
      (this.rainLines.material as THREE.Material).dispose();
      this.scene.remove(this.rainLines);
    }
  }
}
