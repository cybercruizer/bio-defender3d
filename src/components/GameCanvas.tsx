/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState } from 'react';
import {
  GameState,
  StructureType,
  Structure,
  Zombie,
  Projectile,
  SunMineral,
  ParticleEffect,
  STRUCTURE_CONFIGS,
} from '../types';
import {
  CameraConfig,
  Polygon3D,
  project3D,
  generateBox,
  generateCylinder,
  generatePyramid,
  generateSphere,
} from '../utils/math3d';
import { sound } from '../utils/audio';

interface GameCanvasProps {
  gameState: GameState;
  onCellClick: (col: number, row: number) => void;
  onCollectSun: (id: string) => void;
}

const COLS = 12;
const ROWS = 8;
const CELL_SIZE = 1.6; // size of each grid cell in world units

export default function GameCanvas({ gameState, onCellClick, onCollectSun }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Camera Settings
  const [camera, setCamera] = useState<CameraConfig>({
    yaw: -0.45,       // orbital rotations (around Z)
    pitch: 0.9,     // tilt angle (around X)
    zoom: 35,       // scale sizing
    offsetX: 0,
    offsetY: -40,
  });

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [hoveredCell, setHoveredCell] = useState<{ col: number; row: number } | null>(null);
  const [isDraggingCam, setIsDraggingCam] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, yaw: 0, pitch: 0 });

  // Handle resizing
  const [dimensions, setDimensions] = useState({ width: 800, height: 500 });

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setDimensions({
          width: Math.floor(entry.contentRect.width),
          height: Math.floor(entry.contentRect.height || 500),
        });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Update mouse position and hover cells
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    setMousePos({ x: mx, y: my });

    if (isDraggingCam) {
      const dx = mx - dragStartRef.current.x;
      const dy = my - dragStartRef.current.y;
      // compute change in camera rotation
      setCamera((prev) => ({
        ...prev,
        yaw: dragStartRef.current.yaw - dx * 0.007,
        pitch: Math.max(0.2, Math.min(Math.PI / 2 - 0.05, dragStartRef.current.pitch + dy * 0.005)),
      }));
      return;
    }

    // Collect Suns immediately when cursor hovers closely over them! (Aesthetic & convenient PvZ feature)
    const worldW = dimensions.width;
    const worldH = dimensions.height;

    gameState.sunsMinerals.forEach((sun) => {
      const sunWorldX = (sun.x - COLS / 2) * CELL_SIZE;
      const sunWorldY = (sun.y - ROWS / 2) * CELL_SIZE;
      const proj = project3D({ x: sunWorldX, y: sunWorldY, z: sun.z }, worldW, worldH, camera);
      const dist = Math.hypot(mx - proj.x, my - proj.y);
      if (dist < 28) {
        onCollectSun(sun.id);
      }
    });

    // Find grid square sitting under current screen mouse coordinate
    let closestCell: { col: number; row: number; dist: number } | null = null;
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        // center of cell c, r
        const cx = (c - COLS / 2 + 0.5) * CELL_SIZE;
        const cy = (r - ROWS / 2 + 0.5) * CELL_SIZE;
        const proj = project3D({ x: cx, y: cy, z: 0 }, worldW, worldH, camera);
        const dist = Math.hypot(mx - proj.x, my - proj.y);
        
        if (closestCell === null || dist < closestCell.dist) {
          closestCell = { col: c, row: r, dist };
        }
      }
    }

    // Threshold of hovering range
    if (closestCell && closestCell.dist < camera.zoom * 1.5) {
      setHoveredCell({ col: closestCell.col, row: closestCell.row });
    } else {
      setHoveredCell(null);
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 2 || e.shiftKey) {
      // Right-click or Shift-drag to rotate view
      e.preventDefault();
      setIsDraggingCam(true);
      dragStartRef.current = {
        x: mousePos.x,
        y: mousePos.y,
        yaw: camera.yaw,
        pitch: camera.pitch,
      };
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDraggingCam) {
      setIsDraggingCam(false);
      return;
    }

    if (e.button === 0) {
      // Left click to build or remove
      if (hoveredCell) {
        onCellClick(hoveredCell.col, hoveredCell.row);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setCamera((prev) => ({
      ...prev,
      zoom: Math.max(15, Math.min(90, prev.zoom - e.deltaY * 0.04)),
    }));
  };

  // Main rendering engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = dimensions;
    ctx.clearRect(0, 0, width, height);

    // Render beautiful dynamic stars/particles background for cyber look
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#020617'); // slate-950
    grad.addColorStop(1, '#0f172a'); // slate-900
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Collect all polygons in the 3D space
    const polygons: Polygon3D[] = [];

    // Auxiliary grid helpers
    const getGridWorldPos = (col: number, row: number) => {
      return {
        x: (col - COLS / 2 + 0.5) * CELL_SIZE,
        y: (row - ROWS / 2 + 0.5) * CELL_SIZE,
      };
    };

    // 1. Generate checkboard floor layout polygons (Y-centric ordering)
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const { x: gx, y: gy } = getGridWorldPos(c, r);
        const w = CELL_SIZE;
        const h = CELL_SIZE;

        const isAltCell = (c + r) % 2 === 0;
        let baseCol = isAltCell ? '#1e293b' : '#334155'; // Dark tech cyber-grid feel
        
        // Make active tower zones look nice
        const isZombieSpawner = c === COLS - 1;
        if (isZombieSpawner) {
          baseCol = isAltCell ? '#450a0a' : '#7f1d1d'; // Spawn lanes are reddish
        }

        // Generate tiny tile border polygons
        const tileHeight = -0.05;
        const boxPolys = generateBox(gx, gy, tileHeight / 2, w * 0.94, h * 0.94, 0.05, baseCol, '#00f2fe22');
        polygons.push(...boxPolys);

        // Hover highlight overlay
        if (hoveredCell && hoveredCell.col === c && hoveredCell.row === r) {
          const isOccupied = gameState.structures.some(s => s.x === c && s.y === r);
          let hoverCol = '#10b981'; // green empty
          if (gameState.selectedStructureType === null && isOccupied) {
            hoverCol = '#ef4444'; // Red sell/delete mode
          } else if (gameState.selectedStructureType && isOccupied) {
            hoverCol = '#f59e0b'; // Occupied warning
          } else if (gameState.selectedStructureType) {
            const config = STRUCTURE_CONFIGS[gameState.selectedStructureType];
            if (gameState.suns < config.sunCost || gameState.scrap < config.scrapCost) {
              hoverCol = '#ef4444'; // too expensive
            }
          }
          // Glowing top face hover polygon
          const topFaceY = generateBox(gx, gy, 0, w * 0.94, h * 0.94, 0.02, hoverCol);
          polygons.push(...topFaceY);
        }
      }
    }

    // 2. Generate structures
    gameState.structures.forEach((struct) => {
      const { x: gx, y: gy } = getGridWorldPos(struct.x, struct.y);
      const structPolys: Polygon3D[] = [];

      // Render health bar floating above structures as a tiny 3D box or lines
      const hpRatio = struct.health / struct.maxHealth;
      if (hpRatio < 1.0) {
        const barColor = hpRatio > 0.5 ? '#10b981' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
        const barX = gx;
        const barY = gy;
        const barZ = 1.6;
        structPolys.push(
          ...generateBox(barX, barY - 0.4, barZ, 0.8, 0.08, 0.04, '#1e293b'),
          ...generateBox(barX - (1 - hpRatio) * 0.4, barY - 0.4, barZ + 0.01, 0.8 * hpRatio, 0.06, 0.04, barColor)
        );
      }

      switch (struct.type) {
        case 'COMMAND': {
          // Command Center: giant cyber dome base, supporting core, antenna
          structPolys.push(
            ...generateCylinder(gx, gy, 0, 0.65, 0.4, 8, '#0369a1'), // Dark base
            ...generateSphere(gx, gy, 0.5, 0.5, 5, 8, '#38bdf8'),    // Energy Dome core
            ...generateCylinder(gx, gy, 0.9, 0.05, 0.5, 4, '#94a3b8'), // Antenna Spindle
            ...generateSphere(gx, gy, 1.4, 0.12, 4, 6, '#f13a3a')    // Glowing signaling star
          );
          // Highlight spinning shield orbits
          const frame = Math.floor(Date.now() / 150);
          const orbitAngle = frame * 0.08;
          const sx = gx + Math.cos(orbitAngle) * 0.8;
          const sy = gy + Math.sin(orbitAngle) * 0.8;
          structPolys.push(...generateSphere(sx, sy, 0.6, 0.12, 4, 4, '#10b981'));
          break;
        }

        case 'WALL': {
          // Bio-Shield: double metal wall block
          structPolys.push(
            ...generateBox(gx, gy, 0.4, 1.3, 0.5, 0.8, '#475569'), // center steel blocks
            ...generateBox(gx, gy, 0.6, 1.4, 0.1, 0.12, '#00f2fe') // neon shield bar
          );
          break;
        }

        case 'PEASHOOTER': {
          // Spore Turret: mechanical green shooter
          structPolys.push(
            ...generateCylinder(gx, gy, 0, 0.45, 0.15, 6, '#14532d'), // Base ring
            ...generateCylinder(gx, gy, 0.15, 0.1, 0.6, 5, '#15803d'), // Stem stalk
            ...generateSphere(gx, gy + 0.1, 0.75, 0.35, 6, 8, '#22c55e') // Cannon head
          );
          // Small gun barrel pointing right (+X orientation)
          structPolys.push(
            ...generateCylinder(gx + 0.25, gy + 0.1, 0.75, 0.14, 0.25, 5, '#166534')
          );
          break;
        }

        case 'FREEZER': {
          // Cryo Spire: high cyan crystal structure
          structPolys.push(
            ...generateCylinder(gx, gy, 0, 0.45, 0.12, 6, '#0f766e'), // Cyan base
            ...generatePyramid(gx, gy, 0.12, 0.5, 1.1, '#2dd4bf')     // Teal Ice crystal core
          );
          // Orbiting icy particles
          const orbitTime = Date.now() * 0.003;
          const ox = gx + Math.cos(orbitTime) * 0.45;
          const oy = gy + Math.sin(orbitTime) * 0.45;
          structPolys.push(...generatePyramid(ox, oy, 0.6, 0.15, 0.2, '#99f6e4'));
          break;
        }

        case 'SPLASHER': {
          // Heavy plasma mortar: large yellow cannon
          structPolys.push(
            ...generateBox(gx, gy, 0.15, 1.1, 1.1, 0.3, '#78350f'), // heavy base plate
            ...generateCylinder(gx, gy, 0.3, 0.25, 0.7, 6, '#d97706') // tilted pipe cylinder
          );
          // Heavy ammunition gears on side
          structPolys.push(
            ...generateCylinder(gx, gy - 0.4, 0.3, 0.16, 0.1, 5, '#1e293b'),
            ...generateCylinder(gx, gy + 0.4, 0.3, 0.16, 0.1, 5, '#1e293b')
          );
          break;
        }

        case 'SOLAR': {
          // Bio-Collector: gold disk tracking sunflower style
          const floatOffset = Math.sin(Date.now() * 0.004) * 0.06;
          structPolys.push(
            ...generateCylinder(gx, gy, 0, 0.4, 0.15, 8, '#854d0e'), // green pedestal
            ...generateCylinder(gx, gy, 0.15, 0.1, 0.5, 4, '#15803d'), // stalk
            ...generateSphere(gx, gy, 0.75 + floatOffset, 0.35, 6, 8, '#eab308') // Golden solar core sphere
          );
          // Solar collector petals surrounding core
          structPolys.push(
            ...generateBox(gx, gy - 0.38, 0.75 + floatOffset, 0.08, 0.18, 0.4, '#facc15'),
            ...generateBox(gx, gy + 0.38, 0.75 + floatOffset, 0.08, 0.18, 0.4, '#facc15'),
            ...generateBox(gx - 0.38, gy, 0.75 + floatOffset, 0.18, 0.08, 0.4, '#facc15'),
            ...generateBox(gx + 0.38, gy, 0.75 + floatOffset, 0.18, 0.08, 0.4, '#facc15')
          );
          break;
        }

        case 'TESLA': {
          // Tesla Lightning Coil: metallic cylinder rod with spikes
          structPolys.push(
            ...generateCylinder(gx, gy, 0, 0.4, 0.18, 5, '#4a044e'), // purple base
            ...generateCylinder(gx, gy, 0.18, 0.12, 0.75, 4, '#9d174d'), // stem
            ...generateSphere(gx, gy, 0.95, 0.28, 6, 6, '#f472b6'), // glowing power capacitor
            ...generateSphere(gx, gy, 1.25, 0.14, 4, 4, '#eb4899') // minor tip sphere
          );
          break;
        }
      }

      polygons.push(...structPolys);
    });

    // 3. Generate Zombies
    gameState.zombies.forEach((zombie) => {
      // Calculate real-time coordinates
      const zWorldX = (zombie.x - COLS / 2) * CELL_SIZE;
      const zWorldY = (zombie.y - ROWS / 2) * CELL_SIZE;
      const hWorldZ = zombie.z;

      // Zombie visual animations based on system coordinates
      const swingSpeed = zombie.type === 'FAST' ? 0.015 : 0.006;
      const walkBounce = Math.sin(Date.now() * swingSpeed) * 0.08;
      const legSwing = Math.sin(Date.now() * swingSpeed) * 0.3;

      const zpolys: Polygon3D[] = [];

      // Floating HP bar
      const hpR = zombie.health / zombie.maxHealth;
      if (hpR < 1.0) {
        const barX = zWorldX;
        const barY = zWorldY;
        const barZ = hWorldZ + 1.4;
        zpolys.push(
          ...generateBox(barX, barY - 0.3, barZ, 0.6, 0.06, 0.03, '#1e293b'),
          ...generateBox(barX - (1 - hpR) * 0.3, barY - 0.3, barZ + 0.01, 0.6 * hpR, 0.05, 0.03, '#ef4444')
        );
      }

      // Frost-Slow color overlay helper
      const zColor = zombie.slowDuration > 0 ? '#38bdf8' : '#3f6212'; // cyan-blue if slow, dark green normal
      const skinCol = zombie.slowDuration > 0 ? '#67e8f9' : '#4d7c0f'; // cyan skin
      const clothCol = zombie.type === 'TANK' ? '#581c87' : zombie.type === 'BOSS' ? '#1e1b4b' : '#334155';

      switch (zombie.type) {
        case 'NORMAL': {
          // Humanoid mutant
          zpolys.push(
            ...generateCylinder(zWorldX, zWorldY, hWorldZ, 0.2, 0.5 + walkBounce, 5, clothCol), // torso
            ...generateSphere(zWorldX, zWorldY, hWorldZ + 0.65 + walkBounce, 0.18, 5, 6, skinCol), // head
            // Left & Right limbs
            ...generateCylinder(zWorldX - 0.15, zWorldY + legSwing * 0.2, hWorldZ, 0.08, 0.35, 4, skinCol), // leg L
            ...generateCylinder(zWorldX + 0.15, zWorldY - legSwing * 0.2, hWorldZ, 0.08, 0.35, 4, skinCol), // leg R
            // Swinging arms out-stretched (PvZ zombie pose)
            ...generateCylinder(zWorldX - 0.2, zWorldY + 0.25, hWorldZ + 0.45 + walkBounce, 0.07, 0.4, 4, skinCol), // arm L
            ...generateCylinder(zWorldX + 0.2, zWorldY + 0.25, hWorldZ + 0.45 + walkBounce, 0.07, 0.4, 4, skinCol)  // arm R
          );
          break;
        }

        case 'FAST': {
          // Agile Runner inside violet gear
          zpolys.push(
            ...generateCylinder(zWorldX, zWorldY, hWorldZ, 0.16, 0.5 + walkBounce, 5, '#86198f'), // purple runner shirt
            ...generateSphere(zWorldX, zWorldY, hWorldZ + 0.63 + walkBounce, 0.16, 5, 6, skinCol), // head
            ...generatePyramid(zWorldX, zWorldY, hWorldZ + 0.8 + walkBounce, 0.22, 0.3, '#d946ef'), // speed cap
            ...generateCylinder(zWorldX - 0.12, zWorldY + legSwing * 0.3, hWorldZ, 0.07, 0.33, 4, skinCol),
            ...generateCylinder(zWorldX + 0.12, zWorldY - legSwing * 0.3, hWorldZ, 0.07, 0.33, 4, skinCol)
          );
          break;
        }

        case 'TANK': {
          // Goliath bulky heavy mutant
          zpolys.push(
            ...generateBox(zWorldX, zWorldY, hWorldZ + 0.4, 0.7, 0.7, 0.8 + walkBounce, clothCol), // Huge blocky chest
            ...generateSphere(zWorldX, zWorldY, hWorldZ + 1.05 + walkBounce, 0.24, 6, 8, skinCol),   // angry head
            ...generateCylinder(zWorldX - 0.25, zWorldY + legSwing * 0.15, hWorldZ, 0.14, 0.4, 4, skinCol), // chunky leg L
            ...generateCylinder(zWorldX + 0.25, zWorldY - legSwing * 0.15, hWorldZ, 0.14, 0.4, 4, skinCol), // chunky leg R
            // Shield spikes on shoulders
            ...generatePyramid(zWorldX - 0.4, zWorldY, hWorldZ + 0.7 + walkBounce, 0.2, 0.3, '#f97316'),
            ...generatePyramid(zWorldX + 0.4, zWorldY, hWorldZ + 0.7 + walkBounce, 0.2, 0.3, '#f97316')
          );
          break;
        }

        case 'FLYER': {
          // Floating swarmer with wing flapping coordinates
          const wingFlap = Math.sin(Date.now() * 0.02) * 0.4;
          zpolys.push(
            ...generateSphere(zWorldX, zWorldY, hWorldZ + 0.3, 0.18, 5, 6, '#be185d'), // Bat core
            ...generateSphere(zWorldX, zWorldY, hWorldZ + 0.55, 0.14, 4, 4, '#df73ff'), // head
            // Triangular styled folding wings
            ...generatePyramid(zWorldX - 0.3, zWorldY, hWorldZ + 0.3, 0.2, wingFlap + 0.3, '#9d174d'),
            ...generatePyramid(zWorldX + 0.3, zWorldY, hWorldZ + 0.3, 0.2, wingFlap + 0.3, '#9d174d')
          );
          break;
        }

        case 'BOSS': {
          // Giant crown spikes mecha-zombie
          zpolys.push(
            ...generateBox(zWorldX, zWorldY, hWorldZ + 0.6, 0.9, 0.9, 1.2 + walkBounce, '#1e1b4b'), // massive body
            ...generateSphere(zWorldX, zWorldY, hWorldZ + 1.5 + walkBounce, 0.33, 6, 8, '#f43f5e'), // Glowing core robotic head
            ...generateCylinder(zWorldX - 0.35, zWorldY + legSwing * 0.15, hWorldZ, 0.18, 0.6, 6, '#312e81'),
            ...generateCylinder(zWorldX + 0.35, zWorldY - legSwing * 0.15, hWorldZ, 0.18, 0.6, 6, '#312e81'),
            // Crown spikes
            ...generatePyramid(zWorldX, zWorldY, hWorldZ + 1.8 + walkBounce, 0.2, 0.4, '#e11d48')
          );
          break;
        }
      }

      polygons.push(...zpolys);
    });

    // 4. Generate Projectiles
    gameState.projectiles.forEach((proj) => {
      const px = (proj.x - COLS / 2) * CELL_SIZE;
      const py = (proj.y - ROWS / 2) * CELL_SIZE;
      const pz = proj.z;

      let pCol = '#38bdf8'; // light blue spore
      let size = 0.14;

      if (proj.type === 'FROST') {
        pCol = '#2dd4bf'; // teal cyan
        size = 0.12;
      } else if (proj.type === 'MORTAR') {
        pCol = '#f97316'; // orange plasma
        size = 0.22;
      } else if (proj.type === 'TESLA_ARC') {
        pCol = '#a855f7'; // lightning chain
        size = 0.15;
      }

      polygons.push(...generateSphere(px, py, pz, size, 4, 5, pCol));
    });

    // 5. Generate Suns & Minerals
    gameState.sunsMinerals.forEach((sun) => {
      const sx = (sun.x - COLS / 2) * CELL_SIZE;
      const sy = (sun.y - ROWS / 2) * CELL_SIZE;
      const sz = sun.z;

      const spin = Date.now() * 0.003;
      const pulse = 0.24 + Math.sin(Date.now() * 0.008) * 0.04;
      
      const sunCol = sun.isGeyserSource ? '#38bdf8' : '#eab308'; // Cyan mineral vs Yellow Energy Collector suns

      // Glowing multi-faceted 3D star
      polygons.push(
        ...generateSphere(sx, sy, sz, pulse, 4, 6, sunCol)
      );
    });

    // 6. Generate Particles
    gameState.particles.forEach((part) => {
      const px = (part.x - COLS / 2) * CELL_SIZE;
      const py = (part.y - ROWS / 2) * CELL_SIZE;
      const pz = part.z;

      polygons.push(
        ...generateBox(px, py, pz, part.size, part.size, part.size, part.color)
      );
    });

    // Project all polygons to 2D canvas coordinates
    interface ProjectedPoly {
      svgPoints: { x: number; y: number }[];
      color: string;
      outlineColor?: string;
      depth: number;
    }

    const projectedPolys: ProjectedPoly[] = [];

    polygons.forEach((poly) => {
      // Apply projection matrices to points
      let outside = false;
      const points2D = poly.points.map((v) => {
        const proj = project3D(v, width, height, camera);
        return proj;
      });

      // Quick screen boundaries cropping (skip polygons completely out of bounds)
      let allLeft = true, allRight = true, allTop = true, allBottom = true;
      points2D.forEach((p) => {
        if (p.x >= 0) allLeft = false;
        if (p.x <= width) allRight = false;
        if (p.y >= 0) allTop = false;
        if (p.y <= height) allBottom = false;
      });

      if (allLeft || allRight || allTop || allBottom) return;

      // Depth is based on calculated world Y sorting
      const avgDepth = points2D.reduce((acc, p) => acc + p.depth, 0) / points2D.length;

      projectedPolys.push({
        svgPoints: points2D,
        color: poly.color,
        outlineColor: poly.outlineColor,
        depth: avgDepth,
      });
    });

    // Painters Algorithm: Sort back-to-front (descending depth, i.e., larger depth coordinates are physically closer in isometric view layout matrix)
    projectedPolys.sort((a, b) => b.depth - a.depth);

    // Draw polygons!
    projectedPolys.forEach((p) => {
      if (p.svgPoints.length === 0) return;

      ctx.beginPath();
      ctx.moveTo(p.svgPoints[0].x, p.svgPoints[0].y);
      for (let i = 1; i < p.svgPoints.length; i++) {
        ctx.lineTo(p.svgPoints[i].x, p.svgPoints[i].y);
      }
      ctx.closePath();

      // Flat shading face color
      ctx.fillStyle = p.color;
      ctx.fill();

      // Stylized light outline for comic neon grid feeling
      if (p.outlineColor) {
        ctx.strokeStyle = p.outlineColor;
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    });

    // Direct Overlay details in 2D (like current range circle when placing a turret)
    if (gameState.selectedStructureType && hoveredCell) {
      const config = STRUCTURE_CONFIGS[gameState.selectedStructureType];
      if (config.range > 0) {
        // Draw real-time dotted range overlay circle in 3D perspective projection!
        ctx.beginPath();
        const { x: gx, y: gy } = getGridWorldPos(hoveredCell.col, hoveredCell.row);
        
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([5, 4]);

        const steps = 40;
        for (let i = 0; i <= steps; i++) {
          const angle = (i * 2 * Math.PI) / steps;
          const rx = gx + Math.cos(angle) * config.range;
          const ry = gy + Math.sin(angle) * config.range;
          const proj = project3D({ x: rx, y: ry, z: 0.1 }, width, height, camera);
          if (i === 0) ctx.moveTo(proj.x, proj.y);
          else ctx.lineTo(proj.x, proj.y);
        }
        ctx.stroke();
        ctx.setLineDash([]); // restore
      }
    }

    // Floating text feedback/indicators:
    // (e.g. Draw level indicator labels above towers)
    gameState.structures.forEach((struct) => {
      if (struct.level > 1) {
        const { x: gx, y: gy } = getGridWorldPos(struct.x, struct.y);
        const proj = project3D({ x: gx, y: gy, z: 1.1 }, width, height, camera);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.shadowColor = '#000000';
        ctx.shadowBlur = 2;
        ctx.fillText(`Lvl ${struct.level}`, proj.x, proj.y);
        ctx.shadowBlur = 0; // reset
      }
    });

    // Draw active base upgrade state at Center of Base Command
    const commandCenter = gameState.structures.find((s) => s.type === 'COMMAND');
    if (commandCenter) {
      const { x: gx, y: gy } = getGridWorldPos(commandCenter.x, commandCenter.y);
      const proj = project3D({ x: gx, y: gy, z: 1.5 }, width, height, camera);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`MAIN BASE`, proj.x, proj.y - 12);
    }

  }, [dimensions, camera, gameState, hoveredCell, isDraggingCam, mousePos]);

  return (
    <div ref={containerRef} className="relative w-full h-[360px] md:h-[500px] border border-slate-800 rounded-xl overflow-hidden shadow-2xl bg-slate-950 select-none">
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        className="block cursor-grab active:cursor-grabbing w-full h-full"
        onContextMenu={(e) => e.preventDefault()}
        id="base-3d-canvas"
      />

      {/* Floater UI manual tooltip */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5 p-3.5 bg-slate-900/90 backdrop-blur-md rounded-lg border border-slate-800 text-xs text-slate-300 pointer-events-none max-w-xs transition-opacity duration-300">
        <div className="font-semibold text-sky-400 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          Navigasi Terapung 3D
        </div>
        <p className="text-[11px] text-slate-400">
          • <b className="text-slate-200">Klik Kanan + Seret</b>: Putar Kamera 3D
        </p>
        <p className="text-[11px] text-slate-400">
          • <b className="text-slate-200">Scroll Wheel</b>: Zoom In / Out
        </p>
        <p className="text-[11px] text-slate-400">
          • <b className="text-slate-200">Arahkan Mouse</b>: Kumpul Suns Energi
        </p>
      </div>

      {/* Floating Interactive camera direct adjustment triggers */}
      <div className="absolute right-3 top-3 flex items-center gap-1.5 p-1 bg-slate-900/80 backdrop-blur border border-slate-800 rounded-lg">
        <button
          onClick={() => setCamera(prev => ({ ...prev, yaw: prev.yaw - 0.4 }))}
          className="p-1 px-2.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-[11px] hover:text-white font-mono text-slate-300 transition"
          title="Rotate Left"
          id="btn-rotate-left"
        >
          ⟲ Putar
        </button>
        <button
          onClick={() => setCamera(prev => ({ ...prev, yaw: prev.yaw + 0.4 }))}
          className="p-1 px-2.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-[11px] hover:text-white font-mono text-slate-300 transition"
          title="Rotate Right"
          id="btn-rotate-right"
        >
          Putar ⟳
        </button>
        <button
          onClick={() => setCamera(prev => ({ ...prev, pitch: Math.min(1.4, prev.pitch + 0.15) }))}
          className="p-1 px-2.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-[11px] hover:text-white font-mono text-slate-300 transition"
          title="Tilt Up"
          id="btn-tilt-up"
        >
          ▲ Dongak
        </button>
        <button
          onClick={() => setCamera(prev => ({ ...prev, pitch: Math.max(0.3, prev.pitch - 0.15) }))}
          className="p-1 px-2.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-[11px] hover:text-white font-mono text-slate-300 transition"
          title="Tilt Down"
          id="btn-tilt-down"
        >
          ▼ Tunduk
        </button>
        <button
          onClick={() => setCamera(prev => ({ ...prev, yaw: -0.45, pitch: 0.9, zoom: 35 }))}
          className="p-1 px-2 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded text-[11px] hover:text-white font-mono text-slate-300 transition"
          title="Reset View"
          id="btn-reset-cam"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
