/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import GameCanvas from './components/GameCanvas';
import StructureShop from './components/StructureShop';
import BaseCustomizer from './components/BaseCustomizer';
import TutorialScreen from './components/TutorialScreen';
import GameOverScreen from './components/GameOverScreen';
import {
  GameState,
  Structure,
  Zombie,
  Projectile,
  SunMineral,
  ParticleEffect,
  STRUCTURE_CONFIGS,
  StructureType,
  ZombieType,
} from './types';
import { findPath } from './utils/pathfinding';
import { sound } from './utils/audio';
import {
  Sun as SunIcon,
  Zap,
  RotateCcw,
  Volume2,
  VolumeX,
  HelpCircle,
  Play,
  ArrowRight,
  Shield,
  Award,
} from 'lucide-react';

const COLS = 12;
const ROWS = 8;

export default function App() {
  const [showTutorial, setShowTutorial] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [sellModeActive, setSellModeActive] = useState(false);
  
  // Tactical action active states
  const [currentAirstrikesPending, setCurrentAirstrikesPending] = useState(0); // non-zero if user triggers Airstrike targeting
  const [gameSpeed, setGameSpeed] = useState<1 | 2>(1);

  // Overdrive timer state (for active UI feedback)
  const [overdriveFrames, setOverdriveFrames] = useState(0);

  // React State for drawing. We shallow-update this from the game loop of stateRef.current
  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    suns: 250, // Decent initial starting suns to configure first defense nodes!
    scrap: 30, // Some initial scraps to play with wall repairs
    wave: 0,
    isWaveActive: false,
    lives: 5,
    isGameOver: false,
    hasWon: false,
    structures: [
      {
        id: 'cmd-center',
        type: 'COMMAND',
        x: 1,
        y: 4,
        level: 1,
        health: 2000,
        maxHealth: 2000,
        lastShotTime: 0,
        energyCooldown: 0,
      },
      {
        id: 'init-sh-1',
        type: 'SOLAR',
        x: 1,
        y: 2,
        level: 1,
        health: 120,
        maxHealth: 120,
        lastShotTime: 0,
        energyCooldown: 0,
      },
      {
        id: 'init-wall',
        type: 'WALL',
        x: 4,
        y: 3,
        level: 1,
        health: 600,
        maxHealth: 600,
        lastShotTime: 0,
        energyCooldown: 0,
      }
    ],
    zombies: [],
    projectiles: [],
    sunsMinerals: [],
    particles: [],
    selectedStructureType: null,
    baseUpgradeLevel: 1,
  });

  // Master Ref keeping fully synchronized, high-performance mutability for physics ticks
  const stateRef = useRef<GameState>({ ...gameState });

  // Sync state back to stateRef when state is initialized or shallow edited
  const updateGameState = (newFields: Partial<GameState>) => {
    stateRef.current = { ...stateRef.current, ...newFields };
    setGameState({ ...stateRef.current });
  };

  // Sound toggling handler
  const handleToggleSound = () => {
    const nextVal = sound.toggleSound();
    setSoundEnabled(nextVal);
  };

  // Spawning queues & timing state inside ref to keep loop clean from re-renders
  const waveSpawningRef = useRef<{
    queue: ZombieType[];
    spawnTimer: number;
    delayBetweenSpawns: number;
    waveTotalCount: number;
    waveSpawnedCount: number;
  }>({
    queue: [],
    spawnTimer: 0,
    delayBetweenSpawns: 80,
    waveTotalCount: 0,
    waveSpawnedCount: 0,
  });

  // Generate particles function inside stateRef helper
  const spawnParticles = (x: number, y: number, z: number, color: string, count: number) => {
    const list = stateRef.current.particles;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.05 + Math.random() * 0.12;
      list.push({
        id: `particle-${Date.now()}-${Math.random()}`,
        x,
        y,
        z,
        color,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        vz: 0.05 + Math.random() * 0.2, // always moves upward
        life: 1.0,
        size: 0.05 + Math.random() * 0.08,
      });
    }
  };

  // Triggers path recalculation for all active ground zombies
  const recalculateZombiesPaths = () => {
    const cmdCenter = stateRef.current.structures.find(s => s.type === 'COMMAND');
    const targetX = cmdCenter ? cmdCenter.x : 0;
    const targetY = cmdCenter ? cmdCenter.y : 4;

    // Compile set of grid cell coordinates occupied by solid structures (except flyers bypass them)
    const obstacleKeys = new Set<string>();
    stateRef.current.structures.forEach((s) => {
      // Command Center & Wall and other towers are physical blockades
      obstacleKeys.add(`${s.x},${s.y}`);
    });

    stateRef.current.zombies.forEach((zombie) => {
      if (zombie.type === 'FLYER') {
        // Flyers fly straight to the Command Center target
        zombie.path = [{ x: Math.floor(zombie.x), y: Math.floor(zombie.y) }, { x: targetX, y: targetY }];
        zombie.pathIndex = 0;
        return;
      }

      // Ground pathfinders using our dynamic cell BFS
      const currentCellX = Math.floor(zombie.x);
      const currentCellY = Math.floor(zombie.y);

      const path = findPath(currentCellX, currentCellY, targetX, targetY, COLS, ROWS, obstacleKeys);
      zombie.path = path;
      zombie.pathIndex = 0;
    });
  };

  // Handle building grids & selling
  const handleCellClick = (col: number, row: number) => {
    const state = stateRef.current;

    // 1. If active airstrike precision bombardment targeting mode is active!
    if (currentAirstrikesPending > 0) {
      sound.playExplosion();
      spawnParticles(col, row, 0.1, '#f97316', 30); // massive orange impact
      spawnParticles(col, row, 0.1, '#ef4444', 15);

      // Hit any zombie within 2.5 grids of clicked coordinates
      state.zombies.forEach((z) => {
        const dist = Math.hypot(z.x - col, z.y - row);
        if (dist <= 2.2) {
          z.health -= 380; // Heavy airstrike damage
          z.slowDuration = 120; // EMP blast slow
          spawnParticles(z.x, z.y, z.z, '#ef4444', 10);
        }
      });

      setCurrentAirstrikesPending(0);
      return;
    }

    // Sell Mode checks
    if (sellModeActive) {
      const idx = state.structures.findIndex(s => s.x === col && s.y === row);
      if (idx !== -1) {
        const struct = state.structures[idx];
        if (struct.type === 'COMMAND') {
          // You are forbidden from deleting the Command Center core
          return;
        }
        const config = STRUCTURE_CONFIGS[struct.type];
        // Refund 50%
        const refundSuns = Math.floor(config.sunCost * 0.5);
        const refundScrap = Math.floor(config.scrapCost * 0.5);
        state.suns += refundSuns;
        state.scrap += refundScrap;

        // Visual sparks
        spawnParticles(col, row, 0.3, '#38bdf8', 15);
        sound.playImpact();

        state.structures.splice(idx, 1);
        updateGameState({
          structures: state.structures,
          suns: state.suns,
          scrap: state.scrap,
        });

        recalculateZombiesPaths();
      }
      return;
    }

    // Placing active selected structure checks
    if (state.selectedStructureType) {
      const type = state.selectedStructureType;
      const config = STRUCTURE_CONFIGS[type];

      // Verify slot is vacant
      const isOccupied = state.structures.some(s => s.x === col && s.y === row);
      if (isOccupied) return;

      // Spawner lane check (Right column is designated for spawning, forbidden to build)
      if (col === COLS - 1) return;

      // Check costs
      if (state.suns < config.sunCost || state.scrap < config.scrapCost) return;

      // Subtract resources
      state.suns -= config.sunCost;
      state.scrap -= config.scrapCost;

      // Build structure
      const newStruct: Structure = {
        id: `structure-${Date.now()}-${Math.random()}`,
        type,
        x: col,
        y: row,
        level: 1,
        health: config.maxHealth,
        maxHealth: config.maxHealth,
        lastShotTime: 0,
        energyCooldown: 0,
      };

      state.structures.push(newStruct);
      sound.playBuild();
      spawnParticles(col, row, 0.2, '#10b981', 12);

      updateGameState({
        structures: state.structures,
        suns: state.suns,
        scrap: state.scrap,
        selectedStructureType: null, // clear selection after assembly
      });

      // Update paths for ground zombies to route around newly constructed walls
      recalculateZombiesPaths();
    }
  };

  // Collect collected energy sun bubbles
  const handleCollectSun = (id: string) => {
    const state = stateRef.current;
    const idx = state.sunsMinerals.findIndex(s => s.id === id);
    if (idx !== -1) {
      const sun = state.sunsMinerals[idx];
      sound.playCollect();

      if (sun.isGeyserSource) {
        state.scrap += sun.value; // Cyan mineral awards scrap metals
        spawnParticles(sun.x, sun.y, sun.z, '#06b6d4', 15);
      } else {
        state.suns += sun.value; // Sun awards energy
        spawnParticles(sun.x, sun.y, sun.z, '#eab308', 12);
      }

      state.sunsMinerals.splice(idx, 1);
      updateGameState({
        suns: state.suns,
        scrap: state.scrap,
        sunsMinerals: state.sunsMinerals,
      });
    }
  };

  // Base Command Center Upgrader
  const handleUpgradeBase = () => {
    const state = stateRef.current;
    const currentBaseLvl = state.baseUpgradeLevel;
    if (currentBaseLvl >= 3) return;

    const sunCost = currentBaseLvl * 180;
    const scrapCost = currentBaseLvl * 60;

    if (state.suns >= sunCost && state.scrap >= scrapCost) {
      state.suns -= sunCost;
      state.scrap -= scrapCost;
      state.baseUpgradeLevel += 1;

      // Upgrade Command Center health and level
      const cmdCenter = state.structures.find(s => s.type === 'COMMAND');
      if (cmdCenter) {
        cmdCenter.level = state.baseUpgradeLevel;
        cmdCenter.maxHealth += 1000;
        cmdCenter.health = cmdCenter.maxHealth; // fully heal on upgrade
      }

      sound.playUpgrade();
      // Massive splash of blue celebration spark particles
      if (cmdCenter) {
        spawnParticles(cmdCenter.x, cmdCenter.y, 0.8, '#38bdf8', 40);
      }

      updateGameState({
        baseUpgradeLevel: state.baseUpgradeLevel,
        suns: state.suns,
        scrap: state.scrap,
        structures: state.structures,
      });
    }
  };

  // Strategic RTS abilities dispatcher
  const handleTriggerAbility = (abilityType: 'OVERDRIVE' | 'AIRSTRIKE' | 'REPAIR_ALL') => {
    const state = stateRef.current;

    switch (abilityType) {
      case 'OVERDRIVE': {
        if (state.suns < 80) return;
        state.suns -= 80;
        // set timer representing 10 seconds of overdrive running at 30 FPS => 300 physics frames
        setOverdriveFrames(300);
        sound.playUpgrade();
        // trigger gold ring explosion
        state.structures.forEach((s) => {
          if (s.type !== 'WALL' && s.type !== 'SOLAR') {
            spawnParticles(s.x, s.y, 1.0, '#f59e0b', 10);
          }
        });
        updateGameState({ suns: state.suns });
        break;
      }

      case 'AIRSTRIKE': {
        if (state.scrap < 45) return;
        state.scrap -= 45;
        // Set state indicating airstrike targeting has been initialized
        setCurrentAirstrikesPending(1);
        updateGameState({ scrap: state.scrap });
        break;
      }

      case 'REPAIR_ALL': {
        if (state.scrap < 30) return;
        state.scrap -= 30;

        // Fully restore HP on all Walls placed!
        state.structures.forEach((s) => {
          if (s.type === 'WALL') {
            s.health = s.maxHealth;
            spawnParticles(s.x, s.y, 0.5, '#10b981', 8);
          }
        });

        sound.playUpgrade();
        updateGameState({ scrap: state.scrap, structures: state.structures });
        break;
      }
    }
  };

  const handleManualStartNextWave = () => {
    const state = stateRef.current;
    if (state.isWaveActive) return;

    const nextWave = state.wave + 1;
    state.wave = nextWave;
    state.isWaveActive = true;

    // Generate procedural zombie spawning list based on wave difficulties
    // PvZ style queue: increasing scale
    const queue: ZombieType[] = [];

    // Wave formulas to structure different mutant types
    const normalCount = 4 + nextWave * 2;
    const fastCount = Math.max(0, -2 + nextWave * 2);
    const tankCount = Math.max(0, -4 + nextWave * 1.5);
    const flyerCount = Math.max(0, -3 + nextWave * 1.2);
    const bossCount = nextWave % 5 === 0 ? Math.floor(nextWave / 5) : 0;

    for (let i = 0; i < normalCount; i++) queue.push('NORMAL');
    for (let i = 0; i < fastCount; i++) queue.push('FAST');
    for (let i = 0; i < tankCount; i++) queue.push('TANK');
    for (let i = 0; i < flyerCount; i++) queue.push('FLYER');
    for (let i = 0; i < bossCount; i++) queue.push('BOSS');

    // Shuffle spawning queue slightly to mix mutant lanes
    queue.sort(() => Math.random() - 0.5);

    waveSpawningRef.current = {
      queue,
      spawnTimer: 0,
      delayBetweenSpawns: Math.max(30, 100 - nextWave * 3), // speed up spawns for later waves
      waveTotalCount: queue.length,
      waveSpawnedCount: 0,
    };

    updateGameState({
      wave: nextWave,
      isWaveActive: true,
    });
  };

  // Start complete Game Loop (30 FPS physics update is optimal, extremely stable)
  useEffect(() => {
    const interval = setInterval(() => {
      // Pause updates if tutorial screen is active Or GameOver
      if (showTutorial || stateRef.current.isGameOver) {
        return;
      }

      // Execute physics tick (takes game speed into consideration: fast-forward 2x loops 2 steps instead of 1)
      const loops = gameSpeed;
      for (let l = 0; l < loops; l++) {
        tickPhysics();
      }

      // Refresh react render
      setGameState({ ...stateRef.current });

    }, 33); // approx 30 FPS

    return () => clearInterval(interval);
  }, [showTutorial, gameSpeed]);

  // Handle overdrive framings decrease
  useEffect(() => {
    if (overdriveFrames > 0) {
      const timer = setTimeout(() => {
        setOverdriveFrames((prev) => Math.max(0, prev - gameSpeed));
      }, 33);
      return () => clearTimeout(timer);
    }
  }, [overdriveFrames, gameSpeed]);

  // Main ticking physics loop
  const tickPhysics = () => {
    const s = stateRef.current;
    
    // Increment global frame step counter implicitly
    s.projectiles.forEach(p => p.id); // placeholder logic

    // A. SUNS & MINERALS FALLING ENGINE
    // Suns spawn randomly from skylines (e.g. 1% chance per step)
    if (Math.random() < 0.006) {
      const dropCol = Math.floor(Math.random() * (COLS - 2)) + 1; // avoid borders
      const dropRow = Math.floor(Math.random() * ROWS);
      s.sunsMinerals.push({
        id: `falling-sun-${Date.now()}-${Math.random()}`,
        x: dropCol,
        y: dropRow,
        z: 3.5, // starts high
        value: 25,
        lifeTime: 400, // ticks
      });
    }

    // Geysers occasionally erupt cyan scraps minerals from the ground
    if (Math.random() < 0.003) {
      const gCol = Math.floor(Math.random() * 3) + 7; // Right-middle zone eruptions
      const gRow = Math.floor(Math.random() * ROWS);
      s.sunsMinerals.push({
        id: `geyser-scrap-${Date.now()}-${Math.random()}`,
        x: gCol,
        y: gRow,
        z: 0,
        value: 15,
        lifeTime: 300,
        isGeyserSource: true,
      });
      // shoot cyan smoke particles
      spawnParticles(gCol, gRow, 0.1, '#06b6d4', 8);
    }

    // Tick sun elements (falling down, disappearing, fading)
    s.sunsMinerals.forEach((sun, idx) => {
      if (sun.z > 0.15) {
        sun.z -= 0.06; // descent
      }
      sun.lifeTime -= 1;
      if (sun.lifeTime <= 0) {
        s.sunsMinerals.splice(idx, 1);
      }
    });

    // B. OVERDRIVE TIMER TICKING FOR PHYSICS
    const isOverdriveActive = overdriveFrames > 0;

    // C. ACTIVE DEFENSE STRUCTURE OPERATIONS
    s.structures.forEach((struct) => {
      // 1. Solar Bio-Collector generation ticker
      if (struct.type === 'SOLAR') {
        struct.energyCooldown += 1;
        const targetGoal = isOverdriveActive ? 120 : 250; // speed up generator in overdrive!
        if (struct.energyCooldown >= targetGoal) {
          struct.energyCooldown = 0;
          // Spawn sun floating near building
          s.sunsMinerals.push({
            id: `solar-generate-${Date.now()}-${Math.random()}`,
            x: struct.x + 0.15,
            y: struct.y + 0.15,
            z: 0.6,
            value: 25,
            lifeTime: 330,
          });
          spawnParticles(struct.x, struct.y, 0.7, '#facc15', 8);
        }
      }

      // 2. Offense Turrets: Target & Shoot
      const config = STRUCTURE_CONFIGS[struct.type];
      if (config.damage > 0) {
        struct.energyCooldown += 1;
        const cooldownGate = isOverdriveActive ? Math.floor(config.cooldown * 0.45) : config.cooldown;

        if (struct.energyCooldown >= cooldownGate) {
          // Find candidates in range
          const candidates = s.zombies.filter((z) => {
            const dist = Math.hypot(z.x - struct.x, z.y - struct.y);
            return dist <= config.range;
          });

          if (candidates.length > 0) {
            // Target closest zombie to left (furthest progressed in PvZ)
            candidates.sort((a, b) => a.x - b.x);
            const target = candidates[0];

            struct.energyCooldown = 0; // reset shoot timer

            // Determine projectile parameters
            if (struct.type === 'PEASHOOTER') {
              sound.playShoot();
              s.projectiles.push({
                id: `proj-${Date.now()}-${Math.random()}`,
                type: 'PLASMA',
                x: struct.x + 0.3,
                y: struct.y,
                z: 0.72,
                targetX: target.x,
                targetY: target.y,
                targetZ: target.type === 'FLYER' ? 1.0 : 0.3,
                speed: 0.16,
                damage: config.damage,
                splashRadius: 0,
              });
            } else if (struct.type === 'FREEZER') {
              sound.playFreeze();
              s.projectiles.push({
                id: `proj-${Date.now()}-${Math.random()}`,
                type: 'FROST',
                x: struct.x,
                y: struct.y,
                z: 0.88,
                targetX: target.x,
                targetY: target.y,
                targetZ: target.type === 'FLYER' ? 1.0 : 0.3,
                speed: 0.14,
                damage: config.damage,
                splashRadius: 0,
                slowDuration: 120, // 4 seconds slow down
              });
            } else if (struct.type === 'SPLASHER') {
              sound.playExplosion();
              s.projectiles.push({
                id: `proj-${Date.now()}-${Math.random()}`,
                type: 'MORTAR',
                x: struct.x,
                y: struct.y,
                z: 0.9,
                targetX: target.x,
                targetY: target.y,
                targetZ: 0.1,
                speed: 0.08,
                damage: config.damage,
                splashRadius: 1.8, // wide shell AoE
                isCustomArc: true,
                arcProgress: 0,
                curveHeight: 1.8, // high lob
              });
            } else if (struct.type === 'TESLA') {
              sound.playTesla();
              // Chain Strike: hits nearby targets directly without projectile layout travel
              const extraTargets = candidates.slice(0, 3);
              extraTargets.forEach((ex) => {
                ex.health -= config.damage;
                ex.lastDamageTime = Date.now();
                spawnParticles(ex.x, ex.y, ex.z + 0.3, '#c084fc', 6);
                
                // Add electrical particles chaining from tower to zombie
                for (let i = 0; i < 5; i++) {
                  const tRatio = i / 5;
                  const lx = struct.x + (ex.x - struct.x) * tRatio;
                  const ly = struct.y + (ex.y - struct.y) * tRatio;
                  s.particles.push({
                    id: `lightning-bolt-${Date.now()}-${Math.random()}`,
                    x: lx,
                    y: ly,
                    z: 1.0 - tRatio * 0.7,
                    color: '#c084fc',
                    vx: (Math.random() - 0.5) * 0.03,
                    vy: (Math.random() - 0.5) * 0.03,
                    vz: (Math.random() - 0.5) * 0.03,
                    life: 0.7,
                    size: 0.04,
                  });
                }
              });
            }
          }
        }
      }
    });

    // D. PROJECTILES PHYSICS TICKING
    s.projectiles.forEach((proj, pIdx) => {
      if (proj.isCustomArc) {
        // High mortar parabolic math interpolation
        proj.arcProgress = (proj.arcProgress || 0) + 0.04;
        if (proj.arcProgress >= 1.0) {
          // Morton hits grid floor! Trigger cluster impact explosions
          sound.playExplosion();
          spawnParticles(proj.targetX, proj.targetY, 0.15, '#f97316', 22);

          // Area-of-Effect devastation check
          s.zombies.forEach((z) => {
            const d = Math.hypot(z.x - proj.targetX, z.y - proj.targetY);
            if (d <= proj.splashRadius) {
              z.health -= proj.damage;
              z.lastDamageTime = Date.now();
              spawnParticles(z.x, z.y, z.z, '#ef4444', 6);
            }
          });

          s.projectiles.splice(pIdx, 1);
          return;
        }

        // Lerp positional elements
        proj.x = proj.x + (proj.targetX - proj.x) * 0.05;
        proj.y = proj.y + (proj.targetY - proj.y) * 0.05;
        // height parabolic calculation: starts high and drops
        proj.z = Math.sin(proj.arcProgress * Math.PI) * (proj.curveHeight || 1.4);
      } else {
        // Direct linear bullets standard flight
        const dx = proj.targetX - proj.x;
        const dy = proj.targetY - proj.y;
        const dz = proj.targetZ - proj.z;
        const dTotal = Math.hypot(dx, Math.hypot(dy, dz));

        if (dTotal < proj.speed + 0.02) {
          // Bullet reached destination coordinate! Strike nearest target
          sound.playImpact();
          
          let hitAny = false;
          s.zombies.forEach((z) => {
            const d = Math.hypot(z.x - proj.targetX, z.y - proj.targetY);
            if (d <= 0.8 && !hitAny) {
              z.health -= proj.damage;
              z.lastDamageTime = Date.now();
              hitAny = true;

              if (proj.slowDuration && proj.slowDuration > 0) {
                z.slowDuration = Math.max(z.slowDuration, proj.slowDuration);
                spawnParticles(z.x, z.y, z.z, '#2dd4bf', 8); // nice frost splash sparkles
              } else {
                spawnParticles(z.x, z.y, z.z, '#22c55e', 8); // regular bio-spore splash
              }
            }
          });

          s.projectiles.splice(pIdx, 1);
        } else {
          // Propagate forward
          proj.x += (dx / dTotal) * proj.speed;
          proj.y += (dy / dTotal) * proj.speed;
          proj.z += (dz / dTotal) * proj.speed;
        }
      }
    });

    // E. ACTIVE ZOMBIE SPAWNER PROCESS
    const pool = waveSpawningRef.current;
    if (s.isWaveActive && pool.queue.length > 0) {
      pool.spawnTimer += 1;
      if (pool.spawnTimer >= pool.delayBetweenSpawns) {
        pool.spawnTimer = 0;
        const nextZombieType = pool.queue.shift()!;

        // Determine spawn parameters (height z > 0 for flyers)
        const spawnRow = Math.floor(Math.random() * ROWS);
        
        // Base coefficients for health and speed
        let scaleHp = 1.0 + (s.wave - 1) * 0.22; // levels scale HP
        let maxHp = 100;
        let baseSpeed = 0.012; // slow pacing
        let rewardScrap = 6;

        if (nextZombieType === 'FAST') {
          maxHp = 70;
          baseSpeed = 0.025;
          rewardScrap = 10;
        } else if (nextZombieType === 'TANK') {
          maxHp = 350;
          baseSpeed = 0.006;
          rewardScrap = 18;
        } else if (nextZombieType === 'FLYER') {
          maxHp = 80;
          baseSpeed = 0.016;
          rewardScrap = 12;
        } else if (nextZombieType === 'BOSS') {
          maxHp = 1600;
          baseSpeed = 0.005;
          rewardScrap = 60;
        }

        const spawnedZombie: Zombie = {
          id: `zombie-${Date.now()}-${Math.random()}`,
          type: nextZombieType,
          x: COLS - 0.5, // spawn rightmost edge
          y: spawnRow,
          z: nextZombieType === 'FLYER' ? 1.2 : 0, // flyers fly high
          health: Math.floor(maxHp * scaleHp),
          maxHealth: Math.floor(maxHp * scaleHp),
          speed: baseSpeed,
          rewardValue: rewardScrap,
          path: [],
          pathIndex: 0,
          slowDuration: 0,
          lastDamageTime: 0,
        };

        s.zombies.push(spawnedZombie);
        pool.waveSpawnedCount += 1;

        // Visual cloud particles on spawn
        spawnParticles(COLS - 0.5, spawnRow, spawnedZombie.z, '#ef4444', 10);

        // Recalculate shortest BFS maze routes immediately for the unit
        recalculateZombiesPaths();
      }
    }

    // F. ZOMBIES MOVEMENT, DETOURING, BLOCKAGE ATTACK PHYSICS
    s.zombies.forEach((zombie, zIdx) => {
      // 1. Tick slow frames
      if (zombie.slowDuration > 0) {
        zombie.slowDuration -= 1;
      }

      // Check if zombie has flatlined/died
      if (zombie.health <= 0) {
        // Drop Scrap metals immediately as currency
        s.scrap += zombie.rewardValue;
        s.score += zombie.rewardValue * 4;

        // Spawn a bundle of nice green/blue mechanical debris particles
        spawnParticles(zombie.x, zombie.y, zombie.z + 0.3, '#10b981', 12);
        spawnParticles(zombie.x, zombie.y, zombie.z + 0.3, '#334155', 6);

        s.zombies.splice(zIdx, 1);
        return;
      }

      // 2. Damage Command or Border Crossing
      if (zombie.x < 0.2) {
        // Zombie crossed border lines! Inflict damage on base lives
        s.lives -= zombie.type === 'BOSS' ? 3 : 1;
        sound.playExplosion();
        // screen flash particles
        spawnParticles(0.5, zombie.y, 0.4, '#f43f5e', 20);

        s.zombies.splice(zIdx, 1);

        if (s.lives <= 0) {
          s.lives = 0;
          s.isGameOver = true;
        }
        return;
      }

      // 3. Wall Blockage Attack mechanics
      // Identify cell matching current coordinate
      const curCellX = Math.floor(zombie.x);
      const curCellY = Math.floor(zombie.y);

      // Search if a physical target tower is obstructing this current tile
      const obstructingTower = s.structures.find(t => t.x === curCellX && t.y === curCellY);

      // Obstruction damage: flyers completely bypass walls, walkers have to hack through
      if (obstructingTower && zombie.type !== 'FLYER') {
        zombie.lastDamageTime += 1; // recycle frame slot for attack rate
        if (zombie.lastDamageTime >= 35) { // attacks every 35 physics steps
          zombie.lastDamageTime = 0;
          
          let power = zombie.type === 'TANK' ? 45 : zombie.type === 'BOSS' ? 120 : 15;
          obstructingTower.health -= power;
          
          sound.playImpact();
          spawnParticles(obstructingTower.x, obstructingTower.y, 0.4, '#ef4444', 8);

          if (obstructingTower.health <= 0) {
            // Block destroyed! Remove from structures list
            const index = s.structures.indexOf(obstructingTower);
            if (index !== -1) {
              s.structures.splice(index, 1);
              sound.playExplosion();
              spawnParticles(obstructingTower.x, obstructingTower.y, 0.4, '#475569', 15);
            }
            // Trigger complete landscape path recalculation for all ground zombies
            recalculateZombiesPaths();
          }
        }
        return; // Zombie does not walk when attacking! It remains stationary until wall collapses.
      }

      // 4. Standard path walking
      if (zombie.path && zombie.path.length > 0) {
        const nextNodeIndex = Math.min(zombie.path.length - 1, zombie.pathIndex + 1);
        const targetNode = zombie.path[nextNodeIndex];

        if (targetNode) {
          // target coordinates in floats
          const targetWorldX = targetNode.x;
          const targetWorldY = targetNode.y;

          const dx = targetWorldX - zombie.x;
          const dy = targetWorldY - zombie.y;
          const dist = Math.hypot(dx, dy);

          const stepSpeed = zombie.slowDuration > 0 ? zombie.speed * 0.45 : zombie.speed;

          if (dist < stepSpeed + 0.05) {
            // reached segment cell
            zombie.x = targetWorldX;
            zombie.y = targetWorldY;
            zombie.pathIndex = nextNodeIndex;

            // Recalculate routes occasionally to catch real-time player walls layout edits
            if (Math.random() < 0.25) {
              const cmdCenter = s.structures.find(st => st.type === 'COMMAND');
              const tx = cmdCenter ? cmdCenter.x : 0;
              const ty = cmdCenter ? cmdCenter.y : 4;
              const obstacleKeys = new Set<string>();
              s.structures.forEach(o => obstacleKeys.add(`${o.x},${o.y}`));

              zombie.path = findPath(Math.floor(zombie.x), Math.floor(zombie.y), tx, ty, COLS, ROWS, obstacleKeys);
              zombie.pathIndex = 0;
            }
          } else {
            // Propagate walk vector
            zombie.x += (dx / dist) * stepSpeed;
            zombie.y += (dy / dist) * stepSpeed;
          }
        }
      } else {
        // Fallback slow walk left
        zombie.x -= zombie.slowDuration > 0 ? zombie.speed * 0.5 : zombie.speed;
      }
    });

    // G. PARTICLES TICKING & ANIMATIONS
    s.particles.forEach((part, idx) => {
      part.x += part.vx;
      part.y += part.vy;
      part.z += part.vz;
      // apply micro gravity
      part.vz -= 0.015;
      part.life -= 0.04; // fade rate

      if (part.life <= 0) {
        s.particles.splice(idx, 1);
      }
    });

    // H. WAVE COMPLETION INTERMISSIONS
    if (s.isWaveActive && s.zombies.length === 0 && pool.queue.length === 0) {
      // Wave completely neutralized! Awards final wave scrap bonuses
      s.isWaveActive = false;
      const bon = 50 + s.wave * 15;
      s.scrap += bon;
      s.suns += 75; // Wave solar reward
      s.score += s.wave * 25;

      sound.playUpgrade();
      // release golden sky sparks
      spawnParticles(COLS / 2, ROWS / 2, 2.0, '#facc15', 30);
    }
  };

  // Triggering the complete reset
  const handleRestartGame = () => {
    stateRef.current = {
      score: 0,
      suns: 250,
      scrap: 30,
      wave: 0,
      isWaveActive: false,
      lives: 5,
      isGameOver: false,
      hasWon: false,
      structures: [
        {
          id: 'cmd-center',
          type: 'COMMAND',
          x: 1,
          y: 4,
          level: 1,
          health: 2000,
          maxHealth: 2000,
          lastShotTime: 0,
          energyCooldown: 0,
        },
        {
          id: 'init-sh-1',
          type: 'SOLAR',
          x: 1,
          y: 2,
          level: 1,
          health: 120,
          maxHealth: 120,
          lastShotTime: 0,
          energyCooldown: 0,
        },
        {
          id: 'init-wall',
          type: 'WALL',
          x: 4,
          y: 3,
          level: 1,
          health: 600,
          maxHealth: 600,
          lastShotTime: 0,
          energyCooldown: 0,
        }
      ],
      zombies: [],
      projectiles: [],
      sunsMinerals: [],
      particles: [],
      selectedStructureType: null,
      baseUpgradeLevel: 1,
    };

    setGameState({ ...stateRef.current });
    setSellModeActive(false);
    setCurrentAirstrikesPending(0);
    setOverdriveFrames(0);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans transition-all duration-300">
      
      {/* 1. Header Navigation HUD */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-40 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row gap-3 items-center justify-between">
          
          {/* Logo Title */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-teal-500 flex items-center justify-center shadow-lg shadow-cyan-950/40">
              <Shield className="w-5 h-5 text-slate-950 font-bold" />
            </div>
            <div>
              <h1 className="text-base font-extrabold uppercase tracking-widest text-slate-100 flex items-center gap-1.5">
                Bio-Defenders 3D
              </h1>
              <p className="text-[10px] text-slate-400 font-medium">Real-Time Tower Defense &amp; Base Sandbox</p>
            </div>
          </div>

          {/* Core HUD status bars */}
          <div className="flex flex-wrap items-center gap-3">
            
            {/* Energy sun */}
            <div className="flex items-center gap-1.5 bg-slate-950/70 border border-slate-800 px-3 py-1.5 rounded-lg text-sm font-mono font-bold" title="Energi Suns">
              <span className="text-yellow-400 text-base animate-pulse">🔆</span>
              <span className="text-yellow-300">{gameState.suns}</span>
            </div>

            {/* Scrap steel */}
            <div className="flex items-center gap-1.5 bg-slate-950/70 border border-slate-800 px-3 py-1.5 rounded-lg text-sm font-mono font-bold" title="Rongsokan Scrap">
              <span className="text-sky-400 text-sm">⚙️</span>
              <span className="text-sky-300">{gameState.scrap}</span>
            </div>

            {/* Lives counts */}
            <div className="flex items-center gap-1.5 bg-slate-950/70 border border-slate-800 px-3 py-1.5 rounded-lg text-sm font-mono font-bold" title="Stabilitas Nyawa Base">
              <span className="text-rose-500">❤️</span>
              <span className="text-rose-400">{gameState.lives} <span className="text-[10px] text-slate-500">HP</span></span>
            </div>

            {/* Wave level Indicator */}
            <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold">
              <span className="text-slate-400">GELOMBANG:</span>
              <span className="text-cyan-400 font-extrabold">{gameState.wave}</span>
            </div>

            {/* Score */}
            <div className="flex items-center gap-1 bg-slate-950/40 px-3 py-1.5 rounded-lg text-xs font-mono">
              <Award className="w-4 h-4 text-amber-400" />
              <span className="text-amber-400 font-bold">{gameState.score} PTS</span>
            </div>
          </div>

          {/* Sound & Tutorial utility triggers */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleSound}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition cursor-pointer"
              title="Toggle Audio Feedback"
              id="btn-sound-toggle"
            >
              {soundEnabled ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5" />}
            </button>
            <button
              onClick={() => setShowTutorial(true)}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition flex items-center gap-1.5 text-xs font-medium cursor-pointer"
              title="Tampilkan Bantuan"
              id="btn-tutorial-toggle"
            >
              <HelpCircle className="w-4.5 h-4.5" />
              <span className="hidden md:inline">Panduan</span>
            </button>
          </div>

        </div>
      </header>

      {/* 2. Main Game Body grid */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 flex flex-col gap-4">
        
        {/* Playback speed & interactive state logs */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-slate-900/40 border border-slate-800 p-3.5 rounded-xl">
          <div className="flex items-center gap-3">
            {gameState.isWaveActive ? (
              <div className="flex items-center gap-2 bg-rose-950/30 border border-rose-800/60 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-rose-300">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                MUTANT MENYERANG GRID! SEDANG MENANGKIS...
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-emerald-950/30 border border-emerald-800/60 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                FASE AMAN: BANGUN MARKAS DAN LAKUKAN KUSTOMISASI
              </div>
            )}

            {/* Total Zombie count left */}
            {gameState.isWaveActive && (
              <div className="text-xs font-mono text-slate-400">
                Zombies tersisa:{' '}
                <strong className="text-slate-200">{gameState.zombies.length} unit</strong>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {/* Speed triggers */}
            <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs">
              <span className="text-slate-500 font-semibold px-2">Kecepatan:</span>
              <button
                onClick={() => setGameSpeed(1)}
                className={`px-2.5 py-1 rounded font-mono font-bold transition cursor-pointer ${
                  gameSpeed === 1 ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
                id="btn-speed-1x"
              >
                1x
              </button>
              <button
                onClick={() => setGameSpeed(2)}
                className={`px-2.5 py-1 rounded font-mono font-bold transition cursor-pointer ${
                  gameSpeed === 2 ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
                id="btn-speed-2x"
              >
                2x Fast
              </button>
            </div>

            {/* Start Next Wave trigger */}
            <button
              onClick={handleManualStartNextWave}
              disabled={gameState.isWaveActive}
              className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-lg transition duration-200 transform hover:scale-[1.02] cursor-pointer ${
                gameState.isWaveActive
                  ? 'bg-slate-950 border border-slate-800 text-slate-600 cursor-not-allowed'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold'
              }`}
              id="btn-start-wave"
            >
              <Play className="w-3.5 h-3.5 text-slate-950 fill-slate-950" />
              MULAI GELOMBANG {gameState.wave + 1}
            </button>
          </div>
        </div>

        {/* 3. Core 3D Canvas rendering + Controller splits */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-stretch">
          
          {/* Main 3D Canvas column */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            {/* 3D Viewport itself */}
            {currentAirstrikesPending > 0 && (
              <div className="bg-red-950/40 border border-red-500 p-2 text-center text-xs text-red-200 animate-pulse rounded-lg">
                ⚠️ [Sinyal Mortar Precision Aktif] - KLIK DI MANA SAJA di kanvas peta untuk meluncurkan bom pembersih!
              </div>
            )}
            
            <GameCanvas
              gameState={gameState}
              onCellClick={handleCellClick}
              onCollectSun={handleCollectSun}
            />

            {/* Towers Selection shop bottom docking */}
            <StructureShop
              gameState={gameState}
              onSelectStructure={(type) => {
                setSellModeActive(false); // cancel sell layout
                updateGameState({ selectedStructureType: type });
              }}
              onSellMode={() => {
                updateGameState({ selectedStructureType: null }); // cancel build
                setSellModeActive(!sellModeActive);
              }}
              isSellModeActive={sellModeActive}
            />
          </div>

          {/* Sidebar upgrades and RTS system controllers */}
          <div className="lg:col-span-1">
            <BaseCustomizer
              gameState={gameState}
              onUpgradeBase={handleUpgradeBase}
              onTriggerAbility={handleTriggerAbility}
              activeAirstrikeTargeting={currentAirstrikesPending > 0}
              onCancelAirstrike={() => setCurrentAirstrikesPending(0)}
              overdriveRemaining={overdriveFrames}
            />
          </div>

        </div>

        {/* 4. Strategic Guide Footnotes */}
        <footer className="mt-4 p-4 rounded-xl bg-slate-900/20 border border-slate-800/40 text-center text-[11px] text-slate-500">
          <p>
            Bio-Defenders 3D • Dimensi Voxel Taktis dibangun di Google AI Studio dengan React 19 + Tailwind v4.
          </p>
          <p className="mt-1 text-slate-400">
            Posisikan <strong>Bio-Shield Wall</strong> untuk mengarahkan rute mob-mutant menuju ranjau mortar Anda!
          </p>
        </footer>

      </main>

      {/* 5. Tutorial Overlays */}
      {showTutorial && (
        <TutorialScreen onClose={() => {
          setShowTutorial(false);
          // Auto-init visual music context
          sound.init();
        }} />
      )}

      {/* 6. Game Over / Win Overlays */}
      {gameState.isGameOver && (
        <GameOverScreen
          score={gameState.score}
          wave={gameState.wave}
          isWon={gameState.hasWon}
          onRestart={handleRestartGame}
        />
      )}

    </div>
  );
}
