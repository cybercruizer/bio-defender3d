/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export type StructureType =
  | 'COMMAND'
  | 'WALL'
  | 'PEASHOOTER'
  | 'FREEZER'
  | 'SPLASHER'
  | 'SOLAR'
  | 'TESLA';

export interface Structure {
  id: string;
  type: StructureType;
  x: number; // grid coordinates (integer)
  y: number;
  level: number;
  health: number;
  maxHealth: number;
  lastShotTime: number; // game time
  energyCooldown: number;
}

export type ZombieType =
  | 'NORMAL'
  | 'FAST'
  | 'TANK'
  | 'FLYER'
  | 'BOSS';

export interface Zombie {
  id: string;
  type: ZombieType;
  x: number; // game world coordinate (float)
  y: number; // game world coordinate (float)
  z: number; // height (e.g. flyers will have z > 0)
  health: number;
  maxHealth: number;
  speed: number;
  rewardValue: number;
  path: { x: number; y: number }[];
  pathIndex: number;
  slowDuration: number; // remaining frames of frost slow
  lastDamageTime: number;
}

export interface Projectile {
  id: string;
  type: 'PLASMA' | 'FROST' | 'MORTAR' | 'TESLA_ARC';
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  speed: number;
  damage: number;
  splashRadius: number;
  isCustomArc?: boolean;
  arcProgress?: number; // for mortar paths (0 to 1)
  slowDuration?: number;
  curveHeight?: number;
}

export interface SunMineral {
  id: string;
  x: number;
  y: number;
  z: number;
  value: number;
  lifeTime: number; // remaining frames
  isGeyserSource?: boolean;
}

export interface ParticleEffect {
  id: string;
  x: number;
  y: number;
  z: number;
  color: string;
  vx: number;
  vy: number;
  vz: number;
  life: number; // 0 to 1
  size: number;
}

export interface GameState {
  score: number;
  suns: number; // equivalent of sun points
  scrap: number; // metal scraps / secondary currency for base/upgrades
  wave: number;
  isWaveActive: boolean;
  lives: number;
  isGameOver: boolean;
  hasWon: boolean;
  structures: Structure[];
  zombies: Zombie[];
  projectiles: Projectile[];
  sunsMinerals: SunMineral[];
  particles: ParticleEffect[];
  selectedStructureType: StructureType | null;
  baseUpgradeLevel: number;
}

export interface StructureConfig {
  name: string;
  description: string;
  sunCost: number;
  scrapCost: number;
  maxHealth: number;
  damage: number;
  range: number;
  cooldown: number; // in frames
}

export const STRUCTURE_CONFIGS: Record<StructureType, StructureConfig> = {
  COMMAND: {
    name: 'Command Center',
    description: 'The heart of your operations. Protect at all costs.',
    sunCost: 200,
    scrapCost: 100,
    maxHealth: 2000,
    damage: 0,
    range: 0,
    cooldown: 0,
  },
  WALL: {
    name: 'Bio-Shield Wall',
    description: 'Extremely durable barricade. Forces zombies to detour.',
    sunCost: 50,
    scrapCost: 10,
    maxHealth: 600,
    damage: 0,
    range: 0,
    cooldown: 0,
  },
  PEASHOOTER: {
    name: 'Spore Turret',
    description: 'Fires fast, single-target biological spores.',
    sunCost: 100,
    scrapCost: 0,
    maxHealth: 150,
    damage: 18,
    range: 5.5,
    cooldown: 50, // fast
  },
  FREEZER: {
    name: 'Cryo Spire',
    description: 'Emits freezing pulses, slowing down zombies by 50%.',
    sunCost: 150,
    scrapCost: 15,
    maxHealth: 150,
    damage: 8,
    range: 4.5,
    cooldown: 75,
  },
  SPLASHER: {
    name: 'Plasma Mortar',
    description: 'Fires high-arc mortar shells. Heavy area-of-effect damage.',
    sunCost: 175,
    scrapCost: 40,
    maxHealth: 180,
    damage: 45,
    range: 7.0,
    cooldown: 120, // slow, high damage
  },
  SOLAR: {
    name: 'Bio-Collector',
    description: 'Harvests solar bio-energy over time.',
    sunCost: 50,
    scrapCost: 0,
    maxHealth: 120,
    damage: 0,
    range: 0,
    cooldown: 250, // triggers energy generation
  },
  TESLA: {
    name: 'Lightning Coil',
    description: 'Zaps multiple zombies simultaneously with chained electricity.',
    sunCost: 200,
    scrapCost: 50,
    maxHealth: 160,
    damage: 25,
    range: 4.8,
    cooldown: 90,
  },
};
