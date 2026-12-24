import Phaser from "phaser";
import {
  BEACONS, CHUNK_SIZE, CHUNK_TILES, LIMITS, RUINS, TILE, WORLD_CENTER, WORLD_SIZE,
  beaconPosition, type BeaconId, type BiomeId,
} from "./config";

export type TerrainId = "ground" | "path" | "water" | "deep";

export interface PlantNode {
  id: string;
  x: number;
  y: number;
  image: Phaser.GameObjects.Image;
  harvested: boolean;
}

interface Chunk {
  cx: number;
  cy: number;
  canvas: Phaser.GameObjects.RenderTexture;
  decor: Phaser.GameObjects.Image[];
  plants: PlantNode[];
  water: Phaser.GameObjects.Image[];
}

const CARDINALS = [
  { side: "north", dx: 0, dy: -1 }, { side: "south", dx: 0, dy: 1 },
  { side: "west", dx: -1, dy: 0 }, { side: "east", dx: 1, dy: 0 },
] as const;

function smooth(t: number): number { return t * t * (3 - 2 * t); }
function mix(a: number, b: number, t: number): number { return a + (b - a) * t; }
function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const tx = smooth(x - xi), ty = smooth(y - yi);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return mix(mix(a, b, tx), mix(c, d, tx), ty);
}
function fbm(x: number, y: number, seed: number): number {
  return noise(x, y, seed) * 0.57 + noise(x * 2.03, y * 2.03, seed + 17) * 0.28 + noise(x * 4.07, y * 4.07, seed + 41) * 0.15;
}
function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const t = Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Phaser.Math.Distance.Between(px, py, ax + dx * t, ay + dy * t);
}
function distance(x: number, y: number, tx: number, ty: number): number {
  return Math.hypot(x - tx, y - ty);
}

export class WorldStream {
  readonly seed = 731942;
  private chunks = new Map<string, Chunk>();
  private queue: string[] = [];
  private lastCX = Number.NaN;
  private lastCY = Number.NaN;
  private harvested = new Set<string>();
  private waterFrame = -1;

  constructor(private scene: Phaser.Scene) {}

  get activeChunks(): number { return this.chunks.size; }

  biomeAt(x: number, y: number): BiomeId {
    if (distance(x, y, WORLD_CENTER, WORLD_CENTER) < 430) return "haven";
    if (distance(x, y, RUINS.x, RUINS.y) < 560) return "ruins";
    const warp = (fbm(x * 0.0012, y * 0.0012, this.seed + 5) - 0.5) * 480;
    let best: BiomeId = "forest";
    let bestScore = Number.POSITIVE_INFINITY;
    for (const b of BEACONS) {
      const p = beaconPosition(b.id);
      const score = distance(x + warp, y - warp * 0.5, p.x, p.y);
      if (score < bestScore) { bestScore = score; best = b.biome; }
    }
    return best;
  }

  isProtected(x: number, y: number): boolean {
    if (distance(x, y, WORLD_CENTER, WORLD_CENTER) < 280) return true;
    for (const b of BEACONS) {
      const p = beaconPosition(b.id);
      if (distance(x, y, p.x, p.y) < 150) return true;
      if (distance(x, y, p.x + 145, p.y + 85) < 104) return true;
    }
    return false;
  }

  private onPath(x: number, y: number): boolean {
    for (const b of BEACONS) {
      const p = beaconPosition(b.id);
      if (distToSegment(x, y, WORLD_CENTER, WORLD_CENTER, p.x, p.y) < 25) return true;
    }
    return distToSegment(x, y, WORLD_CENTER, WORLD_CENTER, RUINS.x, RUINS.y) < 20;
  }

  terrainAt(x: number, y: number): TerrainId {
    const margin = TILE * 5;
    if (x < margin || y < margin || x > WORLD_SIZE - margin || y > WORLD_SIZE - margin) return "deep";
    if (this.onPath(x, y)) return "path";
    if (this.isProtected(x, y)) {
      const plaza = distance(x, y, WORLD_CENTER, WORLD_CENTER) < 105 ||
        BEACONS.some((b) => { const p = beaconPosition(b.id); return distance(x, y, p.x, p.y) < 74; });
      return plaza ? "path" : "ground";
    }
    const n = fbm(x * 0.0035, y * 0.0035, this.seed);
    const biome = this.biomeAt(x, y);
    if (biome === "marsh") {
      if (n > 0.69) return "deep";
      if (n > 0.56) return "water";
    } else if (biome === "forest" && n > 0.76) return "water";
    else if (biome === "ember" && n > 0.73) return "deep";
    else if (biome === "haven" && n > 0.82) return "water";
    return "ground";
  }

  private textureAt(x: number, y: number): string {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    const variant = Math.floor(hash(tx, ty, this.seed + 91) * 4);
    const terrain = this.terrainAt(x, y);
    if (terrain === "water") return `tile_water_${variant}`;
    if (terrain === "deep") return `tile_deep_${variant}`;
    if (terrain === "path") return `${this.biomeAt(x, y) === "ruins" ? "tile_ruinpath" : "tile_path"}_${variant}`;
    return `tile_${this.biomeAt(x, y)}_${variant}`;
  }

  private decorationAt(tx: number, ty: number): "tree" | "deadtree" | "rock" | null {
    const x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2;
    if (this.terrainAt(x, y) !== "ground" || this.isProtected(x, y) || this.onPath(x, y)) return null;
    const h = hash(tx, ty, this.seed + 301);
    const biome = this.biomeAt(x, y);
    if (biome === "forest" && h > 0.80) return "tree";
    if (biome === "haven" && h > 0.94) return "tree";
    if (biome === "ember" && h > 0.90) return h > 0.965 ? "deadtree" : "rock";
    if (biome === "ruins" && h > 0.88) return "rock";
    if (biome === "marsh" && h > 0.95) return "rock";
    return null;
  }

  isWalkable(x: number, y: number): boolean {
    const terrain = this.terrainAt(x, y);
    if (terrain === "water" || terrain === "deep") return false;
    return this.decorationAt(Math.floor(x / TILE), Math.floor(y / TILE)) === null;
  }

  canStand(x: number, y: number): boolean {
    // Solid footprints match the visible bases, not the transparent canopy or roof pixels.
    if (Math.abs(x - (WORLD_CENTER - 95)) < 29 && y > WORLD_CENTER + 10 && y < WORLD_CENTER + 40) return false;
    if (Math.abs(x - (WORLD_CENTER + 130)) < 25 && y > WORLD_CENTER - 50 && y < WORLD_CENTER - 25) return false;
    if (Math.abs(x - (WORLD_CENTER - 45)) < 13 && y > WORLD_CENTER + 94 && y < WORLD_CENTER + 110) return false;
    for (const def of BEACONS) {
      const p = beaconPosition(def.id);
      if (Math.abs(x - p.x) < 16 && y > p.y - 8 && y < p.y + 25) return false;
    }
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI * 2 / 3;
      const sx = RUINS.x + Math.cos(angle) * 115, sy = RUINS.y + Math.sin(angle) * 115;
      if (Math.abs(x - sx) < 13 && y > sy - 12 && y < sy + 5) return false;
    }
    return this.isWalkable(x, y) && this.isWalkable(x - 5, y) && this.isWalkable(x + 5, y) && this.isWalkable(x, y - 4);
  }

  update(x: number, y: number, immediate = false): void {
    const cx = Math.floor(x / CHUNK_SIZE), cy = Math.floor(y / CHUNK_SIZE);
    if (cx !== this.lastCX || cy !== this.lastCY || immediate) {
      this.lastCX = cx; this.lastCY = cy;
      this.queue.length = 0;
      for (let oy = -LIMITS.LOAD_RADIUS; oy <= LIMITS.LOAD_RADIUS; oy++) {
        for (let ox = -LIMITS.LOAD_RADIUS; ox <= LIMITS.LOAD_RADIUS; ox++) {
          const nx = cx + ox, ny = cy + oy;
          if (nx < 0 || ny < 0 || nx >= WORLD_SIZE / CHUNK_SIZE || ny >= WORLD_SIZE / CHUNK_SIZE) continue;
          const key = `${nx},${ny}`;
          if (!this.chunks.has(key)) this.queue.push(key);
        }
      }
      this.queue.sort((a, b) => {
        const [ax, ay] = a.split(",").map(Number), [bx, by] = b.split(",").map(Number);
        return Math.hypot(ax - cx, ay - cy) - Math.hypot(bx - cx, by - cy);
      });
      for (const [key, chunk] of this.chunks) {
        if (Math.abs(chunk.cx - cx) > LIMITS.UNLOAD_RADIUS || Math.abs(chunk.cy - cy) > LIMITS.UNLOAD_RADIUS) {
          this.destroyChunk(key, chunk);
        }
      }
    }
    const budget = immediate ? 49 : 1;
    for (let i = 0; i < budget && this.queue.length; i++) {
      const key = this.queue.shift()!;
      const [nx, ny] = key.split(",").map(Number);
      this.createChunk(nx, ny);
    }
  }

  private createChunk(cx: number, cy: number): void {
    const key = `${cx},${cy}`;
    if (this.chunks.has(key)) return;
    const wx = cx * CHUNK_SIZE, wy = cy * CHUNK_SIZE;
    const canvas = this.scene.add.renderTexture(wx, wy, CHUNK_SIZE, CHUNK_SIZE).setOrigin(0).setDepth(-1000);
    const decor: Phaser.GameObjects.Image[] = [];
    const plants: PlantNode[] = [];
    const water: Phaser.GameObjects.Image[] = [];
    for (let ty = 0; ty < CHUNK_TILES; ty++) {
      for (let tx = 0; tx < CHUNK_TILES; tx++) {
        const lx = tx * TILE, ly = ty * TILE;
        const worldX = wx + lx, worldY = wy + ly;
        const centerX = worldX + 8, centerY = worldY + 8;
        const gx = cx * CHUNK_TILES + tx, gy = cy * CHUNK_TILES + ty;
        const variant = Math.floor(hash(gx, gy, this.seed + 91) * 4);
        const terrain = this.terrainAt(centerX, centerY);
        const biome = this.biomeAt(centerX, centerY);
        canvas.draw(this.textureAt(centerX, centerY), lx, ly);

        // Only the visual surface is blended; terrainAt and collision remain authoritative.
        for (const direction of CARDINALS) {
          const nx = centerX + direction.dx * TILE, ny = centerY + direction.dy * TILE;
          const neighborTerrain = this.terrainAt(nx, ny);
          const neighborBiome = this.biomeAt(nx, ny);
          if (terrain === "ground" && neighborTerrain === "ground" && biome !== neighborBiome) {
            canvas.draw(`edge_${neighborBiome}_${direction.side}_${variant}`, lx, ly);
          } else if (terrain === "path" && neighborTerrain === "ground") {
            canvas.draw(`edge_${neighborBiome}_${direction.side}_${variant}`, lx, ly);
          } else if ((terrain === "water" || terrain === "deep") && (neighborTerrain === "ground" || neighborTerrain === "path")) {
            canvas.draw(`shore_${direction.side}_${variant}`, lx, ly);
          }
        }
        if (terrain === "water" && hash(gx, gy, this.seed + 554) > 0.82) {
          const glint = this.scene.add.image(worldX, worldY, "water_glint_0").setOrigin(0).setDepth(-950).setAlpha(0.65);
          water.push(glint); decor.push(glint);
        }
        const decoration = this.decorationAt(gx, gy);
        if (decoration) {
          const variantIndex = Math.floor(hash(gx, gy, this.seed + 443) * 3);
          const texture = decoration === "tree" ? `tree_${variantIndex}` :
            decoration === "deadtree" ? `deadtree_${variantIndex % 2}` : decoration === "rock" ? `rock_${variantIndex}` : decoration;
          const image = this.scene.add.image(worldX + 8, worldY + 16, texture).setOrigin(0.5, 1);
          image.setDepth(worldY + 8);
          decor.push(image);
        } else if (terrain === "ground" && !this.isProtected(worldX, worldY) && hash(gx, gy, this.seed + 707) > 0.965) {
          const id = `${gx},${gy}`;
          const harvested = this.harvested.has(id);
          const image = this.scene.add.image(worldX + 8, worldY + 15, harvested ? "plant_used" : "plant").setOrigin(0.5, 1);
          image.setDepth(worldY + 7);
          const plant = { id, x: worldX + 8, y: worldY + 10, image, harvested };
          plants.push(plant); decor.push(image);
        } else if (terrain === "ground" && hash(gx, gy, this.seed + 880) > 0.89) {
          const image = this.scene.add.image(worldX + 8, worldY + 15, `grass_${biome}`).setOrigin(0.5, 1);
          image.setDepth(worldY + 5);
          decor.push(image);
        }
      }
    }
    this.chunks.set(key, { cx, cy, canvas, decor, plants, water });
  }

  updateVisuals(clock: number): void {
    const frame = Math.floor(clock * 1.4) % 2;
    if (frame === this.waterFrame) return;
    this.waterFrame = frame;
    for (const chunk of this.chunks.values()) {
      for (const glint of chunk.water) glint.setTexture(`water_glint_${frame}`);
    }
  }

  private destroyChunk(key: string, chunk: Chunk): void {
    chunk.canvas.destroy();
    for (const item of chunk.decor) item.destroy();
    this.chunks.delete(key);
  }

  nearestPlant(x: number, y: number, maxDistance = 34): PlantNode | null {
    let nearest: PlantNode | null = null;
    let best = maxDistance * maxDistance;
    const cx = Math.floor(x / CHUNK_SIZE), cy = Math.floor(y / CHUNK_SIZE);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const chunk = this.chunks.get(`${cx + ox},${cy + oy}`);
      if (!chunk) continue;
      for (const plant of chunk.plants) {
        if (plant.harvested) continue;
        const dx = plant.x - x, dy = plant.y - y;
        const d = dx * dx + dy * dy;
        if (d < best) { best = d; nearest = plant; }
      }
    }
    return nearest;
  }

  harvest(plant: PlantNode): void {
    plant.harvested = true;
    plant.image.setTexture("plant_used");
    this.harvested.add(plant.id);
  }

  safeDistance(x: number, y: number, restored: Set<BeaconId>): number {
    let best = distance(x, y, WORLD_CENTER, WORLD_CENTER) - 260;
    for (const id of restored) {
      const p = beaconPosition(id);
      best = Math.min(best, distance(x, y, p.x, p.y) - 250);
    }
    return best;
  }

  dispose(): void {
    for (const [key, chunk] of this.chunks) this.destroyChunk(key, chunk);
    this.queue.length = 0;
  }
}
