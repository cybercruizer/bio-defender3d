/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface Point {
  x: number;
  y: number;
}

/**
 * BFS Path Finder for standard grid layout.
 * Returns an array of grid cells to traverse from start to target.
 */
export function findPath(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  cols: number,
  rows: number,
  obstacles: Set<string> // Set of "x,y" strings
): Point[] {
  // If start is same as target
  if (startX === targetX && startY === targetY) {
    return [{ x: startX, y: startY }];
  }

  const queue: Point[] = [{ x: startX, y: startY }];
  const visited = new Set<string>();
  visited.add(`${startX},${startY}`);

  // parent map to reconstruct path: key "childX,childY" -> Point parent
  const parentMap = new Map<string, Point>();

  let found = false;

  const directions = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.x === targetX && curr.y === targetY) {
      found = true;
      break;
    }

    for (const dir of directions) {
      const nx = curr.x + dir.x;
      const ny = curr.y + dir.y;
      const key = `${nx},${ny}`;

      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
        // Must not be visited
        if (!visited.has(key)) {
          // Can traverse if not an obstacle OR if it's the target cell (so we can reach the tower to attack it!)
          const isObstacle = obstacles.has(key) && !(nx === targetX && ny === targetY);
          if (!isObstacle) {
            visited.add(key);
            parentMap.set(key, curr);
            queue.push({ x: nx, y: ny });
          }
        }
      }
    }
  }

  if (!found) {
    // If blocked, find path ignoring obstacles (to let zombies smash through the closest wall)
    return findPathIgnoringObstacles(startX, startY, targetX, targetY, cols, rows);
  }

  // Reconstruct path
  const path: Point[] = [];
  let currKey = `${targetX},${targetY}`;
  while (currKey !== `${startX},${startY}`) {
    const p = parentMap.get(currKey);
    if (!p) break;
    path.push({ x: parseInt(currKey.split(',')[0]), y: parseInt(currKey.split(',')[1]) });
    currKey = `${p.x},${p.y}`;
  }
  path.push({ x: startX, y: startY });
  return path.reverse();
}

/**
 * Fallback finder when map is fully barricaded. Calculates path ignoring walls.
 */
function findPathIgnoringObstacles(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  cols: number,
  rows: number
): Point[] {
  const queue: Point[] = [{ x: startX, y: startY }];
  const visited = new Set<string>();
  visited.add(`${startX},${startY}`);
  const parentMap = new Map<string, Point>();

  let found = false;
  const directions = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr.x === targetX && curr.y === targetY) {
      found = true;
      break;
    }

    for (const dir of directions) {
      const nx = curr.x + dir.x;
      const ny = curr.y + dir.y;
      const key = `${nx},${ny}`;

      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
        if (!visited.has(key)) {
          visited.add(key);
          parentMap.set(key, curr);
          queue.push({ x: nx, y: ny });
        }
      }
    }
  }

  const path: Point[] = [];
  if (found) {
    let currKey = `${targetX},${targetY}`;
    while (currKey !== `${startX},${startY}`) {
      const p = parentMap.get(currKey);
      if (!p) break;
      path.push({ x: parseInt(currKey.split(',')[0]), y: parseInt(currKey.split(',')[1]) });
      currKey = `${p.x},${p.y}`;
    }
    path.push({ x: startX, y: startY });
  } else {
    // Return direct lerp route if everything else fails
    return [{ x: startX, y: startY }, { x: targetX, y: targetY }];
  }
  return path.reverse();
}
