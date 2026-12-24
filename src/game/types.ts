import type { BeaconId, BiomeId, GameMode, UpgradeId } from "./config";

export interface BeaconView {
  id: BeaconId;
  name: string;
  shortName: string;
  restored: boolean;
  guardianDefeated: boolean;
  x: number;
  y: number;
  color: string;
}

export interface UIState {
  mode: GameMode;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  shards: number;
  restoredCount: number;
  region: string;
  biome: BiomeId;
  timeLabel: string;
  isNight: boolean;
  objective: string;
  objectiveDistance: number;
  prompt: string;
  toast: string;
  toastId: number;
  dialogTitle: string;
  dialogText: string;
  beacons: BeaconView[];
  upgrades: UpgradeId[];
  playerX: number;
  playerY: number;
  worldSize: number;
  elapsed: number;
  kills: number;
  deaths: number;
  hasSave: boolean;
  muted: boolean;
  reducedMotion: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  fps: number;
  activeChunks: number;
  activeEnemies: number;
}

export interface SaveData {
  version: 1;
  seed: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shards: number;
  restored: BeaconId[];
  guardians: BeaconId[];
  upgrades: UpgradeId[];
  worldTime: number;
  elapsed: number;
  kills: number;
  deaths: number;
  shrines?: boolean[];
}

export const emptyUI: UIState = {
  mode: "title",
  hp: 6,
  maxHp: 6,
  stamina: 3,
  maxStamina: 3,
  shards: 0,
  restoredCount: 0,
  region: "拾光者营地",
  biome: "haven",
  timeLabel: "清晨",
  isNight: false,
  objective: "点亮三座远古灯塔",
  objectiveDistance: 0,
  prompt: "",
  toast: "",
  toastId: 0,
  dialogTitle: "",
  dialogText: "",
  beacons: [],
  upgrades: [],
  playerX: 0,
  playerY: 0,
  worldSize: 1,
  elapsed: 0,
  kills: 0,
  deaths: 0,
  hasSave: false,
  muted: false,
  reducedMotion: false,
  bossName: "",
  bossHp: 0,
  bossMaxHp: 0,
  fps: 60,
  activeChunks: 0,
  activeEnemies: 0,
};

