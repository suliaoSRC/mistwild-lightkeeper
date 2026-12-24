export const TILE = 16;
export const CHUNK_TILES = 16;
export const CHUNK_SIZE = TILE * CHUNK_TILES;
export const WORLD_TILES = 384;
export const WORLD_SIZE = WORLD_TILES * TILE;
export const WORLD_CENTER = WORLD_SIZE / 2;
export const FIXED_STEP = 1 / 60;
// Retained for the template's optional Input helper; the live 2D scene uses Phaser input.
export const INPUT_CONFIG = { MOUSE_SENS_X: 0.002, MOUSE_SENS_Y: 0.002, INVERT_X: false, INVERT_Y: false } as const;
export const SAVE_KEY = "mistwild.save.v1";

export type BiomeId = "haven" | "forest" | "marsh" | "ember" | "ruins";
export type BeaconId = "moss" | "tide" | "ember";
export type UpgradeId = "blade" | "dash" | "heart";
export type GameMode = "title" | "playing" | "paused" | "map" | "dialog" | "blessing" | "gameover" | "victory";

export interface BeaconDef {
  id: BeaconId;
  name: string;
  shortName: string;
  biome: BiomeId;
  dx: number;
  dy: number;
  color: number;
  cssColor: string;
  guardian: string;
  lore: string;
}

export const BEACONS: readonly BeaconDef[] = [
  {
    id: "moss", name: "苔光灯塔", shortName: "苔光", biome: "forest",
    dx: -WORLD_SIZE * 0.29, dy: -WORLD_SIZE * 0.23, color: 0x9ed67a, cssColor: "#9ed67a",
    guardian: "年轮守卫", lore: "古树把最后一束光，藏进了自己的年轮。",
  },
  {
    id: "tide", name: "潮光灯塔", shortName: "潮光", biome: "marsh",
    dx: WORLD_SIZE * 0.29, dy: -WORLD_SIZE * 0.18, color: 0x75d9d0, cssColor: "#75d9d0",
    guardian: "鸣沼守望者", lore: "潮水记得每一条归路，也记得每一个迷路的人。",
  },
  {
    id: "ember", name: "烬光灯塔", shortName: "烬光", biome: "ember",
    dx: WORLD_SIZE * 0.18, dy: WORLD_SIZE * 0.30, color: 0xf0a56b, cssColor: "#f0a56b",
    guardian: "灰烬巨像", lore: "灰烬不是终点。它只是火焰安静的模样。",
  },
] as const;

export const RUINS = {
  x: WORLD_CENTER - WORLD_SIZE * 0.27,
  y: WORLD_CENTER + WORLD_SIZE * 0.28,
};

export function beaconPosition(id: BeaconId): { x: number; y: number } {
  const b = BEACONS.find((item) => item.id === id)!;
  return { x: WORLD_CENTER + b.dx, y: WORLD_CENTER + b.dy };
}

export const PLAYER = {
  SPEED: 142,
  MAX_HP: 6,
  ATTACK_DAMAGE: 2,
  ATTACK_RANGE: 48,
  ATTACK_COOLDOWN: 0.30,
  DASH_SPEED: 390,
  DASH_TIME: 0.16,
  MAX_STAMINA: 3,
  STAMINA_REGEN: 0.36,
} as const;

export const LIMITS = {
  ENEMIES: 34,
  PROJECTILES: 52,
  PARTICLES: 170,
  DAMAGE_TEXT: 24,
  LOAD_RADIUS: 2,
  UNLOAD_RADIUS: 3,
} as const;

export const BIOME_NAMES: Record<BiomeId, string> = {
  haven: "拾光者营地",
  forest: "低语森林",
  marsh: "镜沼湿地",
  ember: "余烬荒原",
  ruins: "无名遗迹",
};

export const UPGRADES: Record<UpgradeId, { name: string; icon: string; description: string }> = {
  blade: { name: "回响之刃", icon: "⚔", description: "攻击范围扩大，伤害提高；剑光可以劈开更远处的雾。" },
  dash: { name: "风之行囊", icon: "➶", description: "冲刺上限增加一格，恢复更快；穿越险地更加从容。" },
  heart: { name: "不熄之心", icon: "♥", description: "生命上限增加两点并完全恢复；灯火会等你再次醒来。" },
};
