export type WeatherType = 'sunny' | 'overcast' | 'rainy_storm';

export type WingType = 'swept_delta' | 'forward_strike' | 'twin_boom' | 'stealth_wing';
export type HullStyle = 'aerodynamic' | 'stealth' | 'titan';
export type MissilePodType = 'sidewinder_dual' | 'cluster_quad' | 'heavy_hellfire' | 'emp_seeker';
export type LiveryType = 'tactical_navy' | 'stealth_charcoal' | 'desert_storm' | 'arctic_white' | 'cyber_titanium';

export interface JetConfiguration {
  name: string;
  hullStyle: HullStyle;
  wingType: WingType;
  missilePod: MissilePodType;
  livery: LiveryType;
  afterburnerColor: string;
}

export interface AircraftStats {
  speed: number;
  agility: number;
  armor: number;
  firepower: number;
  missileCapacity: number;
}

export interface EnemyBlueprint {
  id: string;
  name: string;
  codename: string;
  sizeCategory: 'light' | 'medium' | 'heavy' | 'boss';
  health: number;
  maxHealth: number;
  speed: number;
  scoreValue: number;
  geometryType: 'interceptor' | 'bomber' | 'stealth' | 'gunship' | 'boss_fortress';
  attackPattern: 'dive_strafe' | 'circle_flak' | 'carpet_bomb' | 'boss_barrage';
  color: number;
  accentColor: number;
  missileInterval: number;
}

export interface WeaponLoadout {
  missileType: 'sidewinder' | 'cluster' | 'hellfire' | 'emp';
  missileName: string;
  description: string;
  maxAmmo: number;
  ammo: number;
  cooldown: number; // in seconds
  icon: string;
}

export interface GameStats {
  score: number;
  highScore: number;
  wave: number;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  vulcanHeat: number; // 0 to 1
  isOverheated: boolean;
  missiles: number;
  maxMissiles: number;
  currentWeather: WeatherType;
  enemiesRemaining: number;
  bossHealth?: { current: number; max: number; name: string };
  killsBreakdown: Record<string, number>;
}
