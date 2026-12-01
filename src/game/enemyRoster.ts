import { EnemyBlueprint } from '../types/game';

export const ENEMY_ROSTER: Record<string, EnemyBlueprint> = {
  hornet_x: {
    id: 'hornet_x',
    name: 'Hornet-X',
    codename: 'Hornet-X Dart Drone',
    sizeCategory: 'light',
    health: 30,
    maxHealth: 30,
    speed: 16,
    scoreValue: 120,
    geometryType: 'interceptor',
    attackPattern: 'dive_strafe',
    color: 0x991b1b, // Crimson red
    accentColor: 0xf97316, // Orange
    missileInterval: 3.5,
  },
  viper_9: {
    id: 'viper_9',
    name: 'Viper-9',
    codename: 'Viper-9 Swept Interceptor',
    sizeCategory: 'medium',
    health: 90,
    maxHealth: 90,
    speed: 12,
    scoreValue: 280,
    geometryType: 'bomber',
    attackPattern: 'dive_strafe',
    color: 0x374151, // Charcoal gunmetal
    accentColor: 0xeab308, // Hazard yellow
    missileInterval: 2.8,
  },
  spectre_b: {
    id: 'spectre_b',
    name: 'Spectre-B',
    codename: 'Spectre-B Stealth Wing',
    sizeCategory: 'heavy',
    health: 220,
    maxHealth: 220,
    speed: 8.5,
    scoreValue: 550,
    geometryType: 'stealth',
    attackPattern: 'carpet_bomb',
    color: 0x18181b, // Radar black
    accentColor: 0x06b6d4, // Cyan stealth grid
    missileInterval: 3.2,
  },
  goliath_iv: {
    id: 'goliath_iv',
    name: 'Goliath-IV',
    codename: 'Goliath-IV Armored Gunship',
    sizeCategory: 'heavy',
    health: 380,
    maxHealth: 380,
    speed: 6.5,
    scoreValue: 800,
    geometryType: 'gunship',
    attackPattern: 'circle_flak',
    color: 0x166534, // Military olive green
    accentColor: 0x84cc16, // Lime accent
    missileInterval: 2.2,
  },
  titan_x: {
    id: 'titan_x',
    name: 'Titan-X Dreadnought',
    codename: 'Titan-X Flying Fortress',
    sizeCategory: 'boss',
    health: 2400,
    maxHealth: 2400,
    speed: 4.0,
    scoreValue: 4000,
    geometryType: 'boss_fortress',
    attackPattern: 'boss_barrage',
    color: 0x312e81, // Imperial navy/indigo
    accentColor: 0xef4444, // Red reactor core
    missileInterval: 1.4,
  },
};

export interface WaveDefinition {
  waveNumber: number;
  banner: string;
  subtext: string;
  enemies: { type: keyof typeof ENEMY_ROSTER; count: number; delay: number }[];
  isBossWave?: boolean;
}

export const CAMPAIGN_WAVES: WaveDefinition[] = [
  {
    waveNumber: 1,
    banner: 'RECON PATROL INCOMING',
    subtext: 'Intercept the high-speed Hornet-X scout swarm',
    enemies: [
      { type: 'hornet_x', count: 6, delay: 0.8 },
      { type: 'viper_9', count: 2, delay: 2.5 },
    ],
  },
  {
    waveNumber: 2,
    banner: 'INTERCEPTOR SQUADRON',
    subtext: 'Multiple Viper-9 delta fighters detected',
    enemies: [
      { type: 'hornet_x', count: 6, delay: 0.7 },
      { type: 'viper_9', count: 5, delay: 1.5 },
      { type: 'spectre_b', count: 1, delay: 4.0 },
    ],
  },
  {
    waveNumber: 3,
    banner: 'HEAVY BOMBER ESCORT',
    subtext: 'Spectre-B stealth wings carpet bombing the sector',
    enemies: [
      { type: 'viper_9', count: 4, delay: 1.2 },
      { type: 'spectre_b', count: 3, delay: 2.5 },
      { type: 'goliath_iv', count: 1, delay: 4.5 },
    ],
  },
  {
    waveNumber: 4,
    banner: 'ARMORED GUNSHIP SIEGE',
    subtext: 'Twin-hull Goliath-IV gunships deploying flak barriers',
    enemies: [
      { type: 'hornet_x', count: 8, delay: 0.5 },
      { type: 'goliath_iv', count: 3, delay: 2.0 },
      { type: 'spectre_b', count: 2, delay: 3.0 },
    ],
  },
  {
    waveNumber: 5,
    banner: 'CRITICAL THREAT: TITAN-X DREADNOUGHT',
    subtext: 'All units focus fire on the flagship aerial fortress!',
    isBossWave: true,
    enemies: [
      { type: 'viper_9', count: 4, delay: 1.5 },
      { type: 'titan_x', count: 1, delay: 3.5 },
      { type: 'hornet_x', count: 6, delay: 6.0 },
    ],
  },
];
