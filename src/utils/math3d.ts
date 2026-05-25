/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Vector3D } from '../types';

export interface CameraConfig {
  yaw: number;     // Rotation around Z axis (radians)
  pitch: number;   // Tilting angle (radians)
  zoom: number;    // View scale multiplier
  offsetX: number; // Center screen screenX offset
  offsetY: number; // Center screen screenY offset
}

export interface Polygon3D {
  points: Vector3D[];
  color: string;
  outlineColor?: string;
  normal?: Vector3D;
  depth: number;
}

// Global light source direction
const LIGHT_SOURCE: Vector3D = { x: -0.5, y: -0.8, z: 1.0 };
// Normalize helper
const normalizeVector = (v: Vector3D): Vector3D => {
  const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  if (len === 0) return { x: 0, y: 0, z: 1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
};

const normalizedLight = normalizeVector(LIGHT_SOURCE);

// Apply isometric and perspective rotation and translation to compute screen coordinates
export function project3D(
  vec: Vector3D,
  width: number,
  height: number,
  camera: CameraConfig
): { x: number; y: number; depth: number } {
  // 1. Rotate around Z axis (yaw)
  const cy = Math.cos(camera.yaw);
  const sy = Math.sin(camera.yaw);
  let rx1 = vec.x * cy - vec.y * sy;
  let ry1 = vec.x * sy + vec.y * cy;
  let rz1 = vec.z;

  // 2. Rotate around X axis (pitch)
  const cp = Math.cos(camera.pitch);
  const sp = Math.sin(camera.pitch);
  let rx2 = rx1;
  let ry2 = ry1 * cp - rz1 * sp;
  let rz2 = ry1 * sp + rz1 * cp;

  // Orthographic projection with scaling
  const screenX = width / 2 + camera.offsetX + rx2 * camera.zoom;
  // Canvas Y coordinate is flipped from world Z axis
  const screenY = height / 2 + camera.offsetY - rz2 * camera.zoom + ry2 * (camera.zoom * 0.5);

  return {
    x: screenX,
    y: screenY,
    depth: ry2, // depth is distance from background to foreground (Y axis in rotated frame)
  };
}

// Compute normal of a Face
export function computeNormal(p1: Vector3D, p2: Vector3D, p3: Vector3D): Vector3D {
  const v1 = { x: p2.x - p1.x, y: p2.y - p1.y, z: p2.z - p1.z };
  const v2 = { x: p3.x - p1.x, y: p3.y - p1.y, z: p3.z - p1.z };

  const cross = {
    x: v1.y * v2.z - v1.z * v2.y,
    y: v1.z * v2.x - v1.x * v2.z,
    z: v1.x * v2.y - v1.y * v2.x,
  };

  return normalizeVector(cross);
}

// Calculate lighting factor based on face normal
export function calculateLighting(normal: Vector3D, baseColor: string): string {
  const dot = normal.x * normalizedLight.x + normal.y * normalizedLight.y + normal.z * normalizedLight.z;
  const intensity = Math.max(0.2, (dot + 1) / 2); // Map -1..1 to 0.2..1.0
  const ambient = 0.25;
  const finalFactor = Math.min(1.0, intensity + ambient);

  // Simple hex / hsl / rgb parser helper for nice shading
  if (baseColor.startsWith('#')) {
    let hex = baseColor.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map(c => c + c).join('');
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgb(${Math.floor(r * finalFactor)}, ${Math.floor(g * finalFactor)}, ${Math.floor(b * finalFactor)})`;
  } else if (baseColor.startsWith('rgb')) {
    const parts = baseColor.match(/\d+/g);
    if (parts && parts.length >= 3) {
      const r = parseInt(parts[0]);
      const g = parseInt(parts[1]);
      const b = parseInt(parts[2]);
      return `rgb(${Math.floor(r * finalFactor)}, ${Math.floor(g * finalFactor)}, ${Math.floor(b * finalFactor)})`;
    }
  } else if (baseColor.startsWith('hsl')) {
    // Return modified lightness
    const match = baseColor.match(/hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/);
    if (match) {
      const h = match[1];
      const s = match[2];
      const l = Math.max(10, Math.min(95, Math.floor(parseInt(match[3]) * finalFactor)));
      return `hsl(${h}, ${s}%, ${l}%)`;
    }
  }
  return baseColor; // default fallback if string named
}

// Poly generators for our assets in 3D:
// Generate dynamic faceted Cube/Box
export function generateBox(
  centerX: number,
  centerY: number,
  centerZ: number,
  dx: number,
  dy: number,
  dz: number,
  baseColor: string,
  outlineColor?: string
): Polygon3D[] {
  const hx = dx / 2;
  const hy = dy / 2;
  const hz = dz / 2;

  // 8 Vertices
  const v: Vector3D[] = [
    { x: centerX - hx, y: centerY - hy, z: centerZ - hz }, // 0
    { x: centerX + hx, y: centerY - hy, z: centerZ - hz }, // 1
    { x: centerX + hx, y: centerY + hy, z: centerZ - hz }, // 2
    { x: centerX - hx, y: centerY + hy, z: centerZ - hz }, // 3
    { x: centerX - hx, y: centerY - hy, z: centerZ + hz }, // 4
    { x: centerX + hx, y: centerY - hy, z: centerZ + hz }, // 5
    { x: centerX + hx, y: centerY + hy, z: centerZ + hz }, // 6
    { x: centerX - hx, y: centerY + hy, z: centerZ + hz }, // 7
  ];

  // 6 Faces (defined by standard vertex indices)
  const faceIndices = [
    [0, 1, 5, 4], // Back or front side depending on perspective
    [1, 2, 6, 5], // Right
    [2, 3, 7, 6], // Top etc
    [3, 0, 4, 7], // Left
    [4, 5, 6, 7], // Top
    [3, 2, 1, 0], // Bottom
  ];

  return faceIndices.map((indices) => {
    const points = indices.map((i) => v[i]);
    const normal = computeNormal(points[0], points[1], points[2]);
    const avgDepth = points.reduce((acc, p) => acc + p.y, 0) / points.length; // sorting center
    const shadedColor = calculateLighting(normal, baseColor);

    return {
      points,
      color: shadedColor,
      outlineColor: outlineColor || shadedColor,
      normal,
      depth: avgDepth,
    };
  });
}

// Generate an isometric Prism (Cone or Pyramid)
export function generatePyramid(
  centerX: number,
  centerY: number,
  centerZ: number,
  baseW: number,
  height: number,
  baseColor: string,
  outlineColor?: string
): Polygon3D[] {
  const hw = baseW / 2;
  // 5 Vertices: 4 for base, 1 for peak
  const peak: Vector3D = { x: centerX, y: centerY, z: centerZ + height };
  const base: Vector3D[] = [
    { x: centerX - hw, y: centerY - hw, z: centerZ },
    { x: centerX + hw, y: centerY - hw, z: centerZ },
    { x: centerX + hw, y: centerY + hw, z: centerZ },
    { x: centerX - hw, y: centerY + hw, z: centerZ },
  ];

  const polygons: Polygon3D[] = [];

  // Draw 4 triangular sides
  for (let i = 0; i < 4; i++) {
    const p1 = base[i];
    const p2 = base[(i + 1) % 4];
    const points = [p1, p2, peak];
    const normal = computeNormal(points[0], points[1], points[2]);
    const avgDepth = points.reduce((acc, p) => acc + p.y, 0) / points.length;
    const shadedColor = calculateLighting(normal, baseColor);

    polygons.push({
      points,
      color: shadedColor,
      outlineColor: outlineColor || shadedColor,
      normal,
      depth: avgDepth,
    });
  }

  // Base polygon
  const basePoints = [base[3], base[2], base[1], base[0]];
  const baseNormal = computeNormal(basePoints[0], basePoints[1], basePoints[2]);
  const baseDepth = basePoints.reduce((acc, p) => acc + p.y, 0) / basePoints.length;
  polygons.push({
    points: basePoints,
    color: calculateLighting(baseNormal, baseColor),
    outlineColor: outlineColor,
    normal: baseNormal,
    depth: baseDepth,
  });

  return polygons;
}

// Generate Cylinder
export function generateCylinder(
  centerX: number,
  centerY: number,
  centerZ: number,
  radius: number,
  height: number,
  segments: number,
  baseColor: string,
  outlineColor?: string
): Polygon3D[] {
  const polygons: Polygon3D[] = [];
  const bottomRing: Vector3D[] = [];
  const topRing: Vector3D[] = [];

  for (let i = 0; i < segments; i++) {
    const angle = (i * 2 * Math.PI) / segments;
    const cosVal = Math.cos(angle);
    const sinVal = Math.sin(angle);

    bottomRing.push({
      x: centerX + cosVal * radius,
      y: centerY + sinVal * radius,
      z: centerZ,
    });

    topRing.push({
      x: centerX + cosVal * radius,
      y: centerY + sinVal * radius,
      z: centerZ + height,
    });
  }

  // Upper top ring cover
  const topNormal = { x: 0, y: 0, z: 1 };
  const topShaded = calculateLighting(topNormal, baseColor);
  const avgTopDepth = topRing.reduce((acc, p) => acc + p.y, 0) / segments;
  polygons.push({
    points: [...topRing].reverse(), // correct winding order
    color: topShaded,
    outlineColor: outlineColor || topShaded,
    normal: topNormal,
    depth: avgTopDepth,
  });

  // Vertical side panels
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    const p1 = bottomRing[i];
    const p2 = bottomRing[next];
    const p3 = topRing[next];
    const p4 = topRing[i];

    const points = [p1, p2, p3, p4];
    const normal = computeNormal(points[0], points[1], points[2]);
    const avgDepth = points.reduce((acc, p) => acc + p.y, 0) / points.length;
    const shadedColor = calculateLighting(normal, baseColor);

    polygons.push({
      points,
      color: shadedColor,
      outlineColor: outlineColor || shadedColor,
      normal,
      depth: avgDepth,
    });
  }

  return polygons;
}

// Spherical model generator using dynamic rings
export function generateSphere(
  centerX: number,
  centerY: number,
  centerZ: number,
  radius: number,
  rings: number,
  sectors: number,
  baseColor: string,
  outlineColor?: string
): Polygon3D[] {
  const polygons: Polygon3D[] = [];
  const vertices: Vector3D[][] = [];

  for (let r = 0; r <= rings; r++) {
    const theta = (r * Math.PI) / rings;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);
    const ringVertices: Vector3D[] = [];

    for (let s = 0; s < sectors; s++) {
      const phi = (s * 2 * Math.PI) / sectors;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);

      ringVertices.push({
        x: centerX + cosPhi * sinTheta * radius,
        y: centerY + sinPhi * sinTheta * radius,
        z: centerZ + cosTheta * radius,
      });
    }
    vertices.push(ringVertices);
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sectors; s++) {
      const nextS = (s + 1) % sectors;
      const p1 = vertices[r][s];
      const p2 = vertices[r][nextS];
      const p3 = vertices[r + 1][nextS];
      const p4 = vertices[r + 1][s];

      const points = [p1, p2, p3, p4];
      const normal = computeNormal(points[0], points[1], points[2]);
      const avgDepth = points.reduce((acc, p) => acc + p.y, 0) / points.length;
      const shadedColor = calculateLighting(normal, baseColor);

      polygons.push({
        points,
        color: shadedColor,
        outlineColor: outlineColor || shadedColor,
        normal,
        depth: avgDepth,
      });
    }
  }

  return polygons;
}
