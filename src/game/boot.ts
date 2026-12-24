import Phaser from "phaser";
import { createArt } from "./art";
import { AudioSystem } from "./audio";
import {
  BEACONS, BIOME_NAMES, FIXED_STEP, LIMITS, PLAYER, RUINS, SAVE_KEY, UPGRADES, WORLD_CENTER, WORLD_SIZE,
  beaconPosition, type BeaconId, type GameMode, type UpgradeId,
} from "./config";
import { storage } from "./storage";
import { emptyUI, type SaveData, type UIState } from "./types";
import { WorldStream } from "./world";

type EnemyKind = "mote" | "spitter" | "moth" | "guardian";
type Direction = "down" | "up" | "side";

interface Enemy {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  warning: Phaser.GameObjects.Image;
  charge?: Phaser.GameObjects.Image;
  kind: EnemyKind;
  beaconId?: BeaconId;
  hp: number;
  maxHp: number;
  cooldown: number;
  contactCooldown: number;
  stun: number;
  phase: number;
  phaseTime: number;
  dirX: number;
  dirY: number;
  vx: number;
  vy: number;
  lastHit: number;
  anim: number;
  dead: boolean;
}

interface Projectile {
  image: Phaser.GameObjects.Image;
  active: boolean;
  vx: number;
  vy: number;
  life: number;
  hostile: boolean;
}

interface Particle {
  image: Phaser.GameObjects.Image;
  active: boolean;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface DamageLabel {
  text: Phaser.GameObjects.Text;
  active: boolean;
  life: number;
}

interface BeaconRuntime {
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  beam: Phaser.GameObjects.Image;
}

interface ShrineRuntime {
  image: Phaser.GameObjects.Image;
  used: boolean;
  text: string;
}

declare global {
  interface Window {
    __gameProbe?: () => { x: number; y: number; z: number };
    __GAME_READY__?: boolean;
    __mistwildTest?: Record<string, unknown>;
  }
}

let game: Phaser.Game | null = null;
let activeScene: MistwildScene | null = null;

export function gameCommand(action: string, payload?: string): void {
  activeScene?.command(action, payload);
}

class MistwildScene extends Phaser.Scene {
  mode: GameMode = "title";
  private world!: WorldStream;
  private audio!: AudioSystem;
  private player!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Image;
  private playerGlow!: Phaser.GameObjects.Image;
  private slash!: Phaser.GameObjects.Image;
  private duskOverlay!: Phaser.GameObjects.Rectangle;
  private nightOverlay!: Phaser.GameObjects.Rectangle;
  private campfire!: Phaser.GameObjects.Image;
  private campfireGlow!: Phaser.GameObjects.Image;
  private npc!: Phaser.GameObjects.Image;
  private sign!: Phaser.GameObjects.Image;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private beacons = new Map<BeaconId, BeaconRuntime>();
  private restored = new Set<BeaconId>();
  private guardians = new Set<BeaconId>();
  private upgrades = new Set<UpgradeId>();
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private labels: DamageLabel[] = [];
  private fireflies: Phaser.GameObjects.Image[] = [];
  private clouds: Phaser.GameObjects.Image[] = [];
  private shrines: ShrineRuntime[] = [];
  private hp: number = PLAYER.MAX_HP;
  private maxHp: number = PLAYER.MAX_HP;
  private stamina: number = PLAYER.MAX_STAMINA;
  private maxStamina: number = PLAYER.MAX_STAMINA;
  private shards = 0;
  private kills = 0;
  private deaths = 0;
  private elapsed = 0;
  private worldTime = 24;
  private attackCooldown = 0;
  private attackId = 0;
  private swingTimer = 0;
  private dashTimer = 0;
  private dashX = 1;
  private dashY = 0;
  private invulnerable = 0;
  private freezeTimer = 0;
  private facing: Direction = "down";
  private facingAngle = Math.PI / 2;
  private touchX = 0;
  private touchY = 0;
  private aimAngle = Math.PI / 2;
  private aimRecent = 0;
  private walkClock = 0;
  private idleClock = 0;
  private stepClock = 0;
  private spawnClock = 0;
  private saveClock = 0;
  private healClock = 0;
  private uiClock = 0;
  private accumulator = 0;
  private prompt = "";
  private toast = "";
  private toastUntil = 0;
  private toastId = 0;
  private dialogTitle = "";
  private dialogText = "";
  private hasSave = false;
  private reducedMotion = false;
  private rngState = 912367;
  private currentBiome: keyof typeof BIOME_NAMES = "haven";
  private boss: Enemy | null = null;
  private started = false;
  private disposed = false;

  constructor() { super("mistwild"); }

  create(): void {
    activeScene = this;
    createArt(this);
    this.audio = new AudioSystem();
    this.world = new WorldStream(this);
    this.reducedMotion = storage.get<boolean>("mistwild.reducedMotion", false);
    this.hasSave = this.readSave() !== null;

    this.playerShadow = this.add.image(WORLD_CENTER, WORLD_CENTER, "shadow").setDepth(WORLD_CENTER - 2);
    this.player = this.add.image(WORLD_CENTER + 32, WORLD_CENTER + 40, "hero_down_0").setOrigin(0.5, 1);
    this.playerShadow.setPosition(this.player.x, this.player.y - 1);
    this.slash = this.add.image(this.player.x, this.player.y - 10, "slash").setVisible(false).setDepth(1500);
    this.playerGlow = this.add.image(this.player.x, this.player.y - 10, "glow").setBlendMode(Phaser.BlendModes.ADD).setDepth(1900).setAlpha(0);

    this.add.image(WORLD_CENTER - 95, WORLD_CENTER + 35, "house").setOrigin(0.5, 1).setDepth(WORLD_CENTER + 35);
    this.add.image(WORLD_CENTER + 130, WORLD_CENTER - 30, "house").setOrigin(0.5, 1).setScale(0.82).setDepth(WORLD_CENTER - 30);
    this.npc = this.add.image(WORLD_CENTER + 12, WORLD_CENTER + 24, "npc").setOrigin(0.5, 1).setDepth(WORLD_CENTER + 24);
    this.sign = this.add.image(WORLD_CENTER + 70, WORLD_CENTER + 88, "sign").setOrigin(0.5, 1).setDepth(WORLD_CENTER + 88);
    const fireX = WORLD_CENTER - 45, fireY = WORLD_CENTER + 105;
    this.campfire = this.add.image(fireX, fireY, "campfire_0").setOrigin(0.5, 1).setDepth(fireY);
    this.campfireGlow = this.add.image(fireX, fireY - 12, "glow").setTint(0xf0ad68)
      .setBlendMode(Phaser.BlendModes.ADD).setScale(0.5).setDepth(1900).setAlpha(0.3);

    for (const def of BEACONS) {
      const p = beaconPosition(def.id);
      const sprite = this.add.image(p.x, p.y + 20, `beacon_${def.id}_off`).setOrigin(0.5, 1).setDepth(p.y + 20);
      const beam = this.add.image(p.x, p.y - 36, "beacon_beam").setOrigin(0.5, 1).setTint(def.color)
        .setBlendMode(Phaser.BlendModes.ADD).setScale(0.62, 1).setDepth(1600).setAlpha(0).setVisible(false);
      const glow = this.add.image(p.x, p.y - 36, "glow").setTint(def.color).setBlendMode(Phaser.BlendModes.ADD).setScale(1.6).setDepth(1900).setAlpha(0);
      this.beacons.set(def.id, { sprite, glow, beam });
    }
    const shrineTexts = [
      "石碑：‘世界并未要求你照亮每一个角落。只要让归家的人看见方向。’",
      "石碑：‘雾会模仿你最想念的声音。真正的灯火从不催促。’",
      "石碑：‘拾光者并非带来黎明的人，而是愿意陪别人走过长夜的人。’",
    ];
    shrineTexts.forEach((text, i) => {
      const angle = i * Math.PI * 2 / shrineTexts.length;
      const x = RUINS.x + Math.cos(angle) * 115;
      const y = RUINS.y + Math.sin(angle) * 115;
      const image = this.add.image(x, y, "shrine").setOrigin(0.5, 1).setDepth(y);
      this.shrines.push({ image, used: false, text });
    });

    this.world.update(this.player.x, this.player.y, true);
    this.createPools();
    this.createAmbient();
    this.spawnGuardians();

    this.duskOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xf2ae76, 1)
      .setOrigin(0).setScrollFactor(0).setDepth(1750).setBlendMode(Phaser.BlendModes.MULTIPLY).setAlpha(0);
    this.nightOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x10182c, 1)
      .setOrigin(0).setScrollFactor(0).setDepth(1800).setAlpha(0);
    const camera = this.cameras.main;
    camera.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    camera.startFollow(this.player, true, 0.085, 0.085);
    camera.setDeadzone(72, 48);
    camera.setRoundPixels(true);
    camera.setZoom(this.scale.width < 600 ? 1.5 : 2);
    camera.centerOn(this.player.x, this.player.y);

    this.setupInput();
    this.scale.on("resize", this.onResize, this);
    this.game.events.on(Phaser.Core.Events.BLUR, this.onBlur, this);
    this.game.events.on(Phaser.Core.Events.DESTROY, this.dispose, this);
    this.emitUI(true);
    this.installTestHook();
  }

  private setupInput(): void {
    const keyboard = this.input.keyboard!;
    this.keys = keyboard.addKeys("W,A,S,D,UP,LEFT,DOWN,RIGHT") as Record<string, Phaser.Input.Keyboard.Key>;
    keyboard.addCapture(["W", "A", "S", "D", "UP", "DOWN", "LEFT", "RIGHT", "SPACE", "J", "K", "E", "M", "ESC"]);
    keyboard.on("keydown-SPACE", () => {
      if (this.mode === "title") this.newGame();
      else if (this.mode === "playing") this.tryDash();
      else if (this.mode === "paused") this.resume();
    });
    keyboard.on("keydown-J", () => this.tryAttack());
    keyboard.on("keydown-K", () => this.tryDash());
    keyboard.on("keydown-E", () => this.interact());
    keyboard.on("keydown-ENTER", () => { if (this.mode === "dialog") this.resume(); });
    keyboard.on("keydown-M", () => this.toggleMap());
    keyboard.on("keydown-ESC", () => this.escape());
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (!this.player) return;
      const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.aimAngle = Math.atan2(p.y - (this.player.y - 10), p.x - this.player.x);
      this.aimRecent = 2;
    });
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.mode !== "playing") return;
      if (pointer.rightButtonDown()) this.tryDash();
      else if (pointer.leftButtonDown()) this.tryAttack();
    });
    this.input.mouse?.disableContextMenu();
  }

  command(action: string, payload?: string): void {
    switch (action) {
      case "start": case "restart": this.newGame(); break;
      case "continue": this.continueGame(); break;
      case "resume": this.resume(); break;
      case "pause": if (this.mode === "playing") { this.mode = "paused"; this.emitUI(true); } break;
      case "title": this.toTitle(); break;
      case "map": this.toggleMap(); break;
      case "closeMap": if (this.mode === "map") this.resume(); break;
      case "closeDialog": if (this.mode === "dialog") this.resume(); break;
      case "mute": this.audio.toggleMute(); this.emitUI(true); break;
      case "motion":
        this.reducedMotion = !this.reducedMotion;
        storage.set("mistwild.reducedMotion", this.reducedMotion);
        this.emitUI(true); break;
      case "upgrade": if (this.mode === "blessing" && payload) this.chooseUpgrade(payload as UpgradeId); break;
      case "travel": if (this.mode === "map" && payload) this.fastTravel(payload as BeaconId); break;
      case "respawn": this.respawn(); break;
      case "roam": if (this.mode === "victory") this.resume(); break;
      case "attack": this.tryAttack(); break;
      case "dash": this.tryDash(); break;
      case "interact": this.interact(); break;
      case "move": {
        const [x, y] = (payload ?? "0,0").split(",").map(Number);
        this.touchX = Phaser.Math.Clamp(x || 0, -1, 1);
        this.touchY = Phaser.Math.Clamp(y || 0, -1, 1);
        break;
      }
      case "moveEnd": this.touchX = 0; this.touchY = 0; break;
    }
  }

  private newGame(): void {
    storage.remove(SAVE_KEY);
    this.hasSave = false;
    this.restored.clear(); this.guardians.clear(); this.upgrades.clear();
    this.hp = PLAYER.MAX_HP; this.maxHp = PLAYER.MAX_HP;
    this.stamina = PLAYER.MAX_STAMINA; this.maxStamina = PLAYER.MAX_STAMINA;
    this.shards = 0; this.kills = 0; this.deaths = 0; this.elapsed = 0; this.worldTime = 24;
    this.player.setPosition(WORLD_CENTER + 32, WORLD_CENTER + 40);
    this.clearActors();
    this.world.dispose();
    this.world = new WorldStream(this);
    this.world.update(this.player.x, this.player.y, true);
    for (const shrine of this.shrines) shrine.used = false;
    this.refreshLandmarks();
    this.spawnGuardians();
    this.beginPlay();
    this.showToast("灯芯婆婆正在营地等你。也可以先四处看看。", 4);
    this.saveGame();
  }

  private continueGame(): void {
    const save = this.readSave();
    if (!save) { this.newGame(); return; }
    this.restored = new Set(save.restored);
    this.guardians = new Set(save.guardians);
    this.upgrades = new Set(save.upgrades);
    this.maxHp = PLAYER.MAX_HP + (this.upgrades.has("heart") ? 2 : 0);
    this.maxStamina = PLAYER.MAX_STAMINA + (this.upgrades.has("dash") ? 1 : 0);
    this.hp = Phaser.Math.Clamp(save.hp, 1, this.maxHp);
    this.stamina = this.maxStamina;
    this.shards = Math.max(0, save.shards);
    this.kills = Math.max(0, save.kills); this.deaths = Math.max(0, save.deaths);
    this.elapsed = Math.max(0, save.elapsed); this.worldTime = Math.max(0, save.worldTime);
    this.shrines.forEach((shrine, index) => { shrine.used = save.shrines?.[index] === true; });
    this.clearActors();
    this.player.setPosition(save.x, save.y);
    if (!this.world.canStand(save.x, save.y)) this.player.setPosition(WORLD_CENTER + 32, WORLD_CENTER + 40);
    this.world.update(this.player.x, this.player.y, true);
    this.refreshLandmarks();
    this.spawnGuardians();
    this.beginPlay();
    this.showToast("灯火记得你走过的路。进度已恢复。", 3);
  }

  private beginPlay(): void {
    this.mode = "playing";
    this.started = true;
    this.touchX = 0; this.touchY = 0;
    this.invulnerable = 1;
    this.attackCooldown = 0; this.dashTimer = 0; this.freezeTimer = 0;
    this.cameras.main.centerOn(this.player.x, this.player.y);
    this.audio.startMusic();
    this.saveClock = 0;
    this.emitUI(true);
  }

  private toTitle(): void {
    if (this.started) this.saveGame();
    this.mode = "title";
    this.hasSave = this.readSave() !== null;
    this.audio.stopMusic();
    this.emitUI(true);
  }

  private resume(): void {
    if (this.mode === "title") return;
    this.mode = "playing";
    this.audio.startMusic();
    this.emitUI(true);
  }

  private respawn(): void {
    if (this.mode !== "gameover") return;
    const target = this.restored.size ? beaconPosition(Array.from(this.restored)[this.restored.size - 1]) : { x: WORLD_CENTER + 32, y: WORLD_CENTER + 40 };
    this.player.setPosition(target.x + 45, target.y + 60);
    this.hp = this.maxHp; this.stamina = this.maxStamina;
    this.shards = Math.max(0, this.shards - Math.min(3, this.shards));
    this.clearNormalEnemies(); this.clearProjectiles();
    this.world.update(this.player.x, this.player.y, true);
    this.beginPlay();
    this.showToast("你在灯火旁醒来。丢失了少许光屑，但旅程仍在继续。", 4);
    this.saveGame();
  }

  private refreshLandmarks(): void {
    for (const def of BEACONS) {
      const runtime = this.beacons.get(def.id)!;
      const lit = this.restored.has(def.id);
      runtime.sprite.setTexture(`beacon_${def.id}_${lit ? "on" : "off"}`);
      runtime.glow.setAlpha(lit ? 0.5 : 0);
      runtime.beam.setVisible(lit).setAlpha(lit ? 0.3 : 0);
    }
  }

  private readSave(): SaveData | null {
    const value = storage.get<SaveData | null>(SAVE_KEY, null);
    if (!value || value.version !== 1 || !Number.isFinite(value.x) || !Number.isFinite(value.y)) return null;
    if (value.x < 0 || value.y < 0 || value.x > WORLD_SIZE || value.y > WORLD_SIZE) return null;
    if (!Array.isArray(value.restored) || !Array.isArray(value.guardians) || !Array.isArray(value.upgrades)) return null;
    return value;
  }

  private saveGame(): void {
    if (!this.started || this.mode === "title") return;
    const data: SaveData = {
      version: 1, seed: this.world.seed, x: this.player.x, y: this.player.y,
      hp: Math.max(1, this.hp), maxHp: this.maxHp, shards: this.shards,
      restored: Array.from(this.restored), guardians: Array.from(this.guardians), upgrades: Array.from(this.upgrades),
      worldTime: this.worldTime, elapsed: this.elapsed, kills: this.kills, deaths: this.deaths,
      shrines: this.shrines.map((shrine) => shrine.used),
    };
    storage.set(SAVE_KEY, data);
    this.hasSave = true;
  }

  private onResize(): void {
    this.cameras.main.setZoom(this.scale.width < 600 ? 1.5 : 2);
    this.duskOverlay.setSize(this.scale.width, this.scale.height);
    this.nightOverlay.setSize(this.scale.width, this.scale.height);
  }

  private onBlur(): void {
    if (this.mode === "playing") {
      this.mode = "paused";
      this.emitUI(true);
    }
  }

  update(_time: number, delta: number): void {
    if (!this.player) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.updateAmbient(dt);
    this.updateLighting();
    const danger = this.enemies.some((e) => !e.dead && Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.player.x, this.player.y) < 280);
    this.audio.update(danger, this.isNight(), this.currentBiome);

    if (this.mode === "playing") {
      this.accumulator = Math.min(this.accumulator + dt, FIXED_STEP * 4);
      let steps = 0;
      while (this.accumulator >= FIXED_STEP && steps < 4) {
        this.fixedUpdate(FIXED_STEP);
        this.accumulator -= FIXED_STEP;
        steps++;
      }
    } else {
      this.updateParticles(dt * 0.35);
    }
    this.updateVisuals(dt);
    this.uiClock += dt;
    if (this.uiClock >= 0.1) { this.uiClock = 0; this.emitUI(); }
    window.__GAME_READY__ = true;
  }

  private fixedUpdate(dt: number): void {
    if (this.freezeTimer > 0) {
      this.freezeTimer -= dt;
      this.updateParticles(dt * 0.15);
      return;
    }
    this.elapsed += dt;
    this.worldTime += dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.aimRecent = Math.max(0, this.aimRecent - dt);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.slash.setVisible(this.swingTimer > 0);

    let mx = (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) - (this.keys.A.isDown || this.keys.LEFT.isDown ? 1 : 0) + this.touchX;
    let my = (this.keys.S.isDown || this.keys.DOWN.isDown ? 1 : 0) - (this.keys.W.isDown || this.keys.UP.isDown ? 1 : 0) + this.touchY;
    const length = Math.hypot(mx, my);
    if (length > 0) { mx /= length; my /= length; }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.movePlayer(this.dashX * PLAYER.DASH_SPEED * dt, this.dashY * PLAYER.DASH_SPEED * dt);
      if (Math.floor(this.dashTimer * 60) % 2 === 0) this.spawnParticle(this.player.x, this.player.y - 8, 0x8ed9c5, 0, 12, 0.22, 1.4);
    } else {
      const moving = length > 0;
      const slow = this.swingTimer > 0 ? 0.72 : 1;
      this.movePlayer(mx * PLAYER.SPEED * slow * dt, my * PLAYER.SPEED * slow * dt);
      if (moving) {
        this.walkClock += dt * 9;
        this.idleClock = 0;
        this.stepClock += dt;
        if (this.stepClock > 0.31) { this.stepClock = 0; this.audio.sfx("step"); }
        if (Math.abs(mx) > Math.abs(my)) {
          this.facing = "side";
          this.facingAngle = mx > 0 ? 0 : Math.PI;
        } else {
          this.facing = my > 0 ? "down" : "up";
          this.facingAngle = my > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      } else {
        this.walkClock = 0;
        this.idleClock += dt;
      }
      const regen = this.upgrades.has("dash") ? PLAYER.STAMINA_REGEN * 1.35 : PLAYER.STAMINA_REGEN;
      this.stamina = Math.min(this.maxStamina, this.stamina + regen * dt);
    }
    const frame = this.reducedMotion ? Math.floor(this.walkClock) % 2
      : length > 0 || this.dashTimer > 0 ? Math.floor(this.walkClock) % 2 : Math.floor(this.idleClock * 1.4) % 2;
    this.player.setTexture(`hero_${this.facing}_${frame}`);
    this.player.setFlipX(this.facing === "side" && Math.cos(this.facingAngle) < 0);
    this.currentBiome = this.world.biomeAt(this.player.x, this.player.y);
    this.world.update(this.player.x, this.player.y);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);
    this.updateLabels(dt);
    this.updateSpawning(dt);
    this.updateShelter(dt);
    this.prompt = this.findPrompt();
    this.saveClock += dt;
    if (this.saveClock >= 6) { this.saveClock = 0; this.saveGame(); }
  }

  private movePlayer(dx: number, dy: number): void {
    const x = this.player.x, y = this.player.y;
    if (this.world.canStand(x + dx, y)) this.player.x = Phaser.Math.Clamp(x + dx, 90, WORLD_SIZE - 90);
    if (this.world.canStand(this.player.x, y + dy)) this.player.y = Phaser.Math.Clamp(y + dy, 90, WORLD_SIZE - 90);
  }

  private tryAttack(): void {
    if (this.mode !== "playing" || this.attackCooldown > 0 || this.dashTimer > 0) return;
    this.attackCooldown = PLAYER.ATTACK_COOLDOWN;
    this.attackId++;
    const angle = this.aimRecent > 0 ? this.aimAngle : this.facingAngle;
    this.facingAngle = angle;
    this.facing = Math.abs(Math.cos(angle)) > Math.abs(Math.sin(angle)) ? "side" : Math.sin(angle) > 0 ? "down" : "up";
    this.player.setFlipX(this.facing === "side" && Math.cos(angle) < 0);
    const range = PLAYER.ATTACK_RANGE + (this.upgrades.has("blade") ? 18 : 0);
    const damage = PLAYER.ATTACK_DAMAGE + (this.upgrades.has("blade") ? 1 : 0);
    this.slash.setPosition(this.player.x, this.player.y - 10).setRotation(angle).setScale(this.upgrades.has("blade") ? 1.2 : 1);
    this.slash.setVisible(true);
    this.swingTimer = 0.14;
    this.audio.sfx("attack");
    for (const enemy of this.enemies) {
      if (enemy.dead || enemy.lastHit === this.attackId) continue;
      const dx = enemy.sprite.x - this.player.x, dy = enemy.sprite.y - (this.player.y - 10);
      if (Math.hypot(dx, dy) > range + (enemy.kind === "guardian" ? 18 : 5)) continue;
      const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - angle));
      if (diff < 1.18) {
        enemy.lastHit = this.attackId;
        this.damageEnemy(enemy, damage, angle);
      }
    }
    for (const p of this.projectiles) {
      if (!p.active || !p.hostile) continue;
      const dx = p.image.x - this.player.x, dy = p.image.y - (this.player.y - 10);
      if (Math.hypot(dx, dy) < range + 12 && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - angle)) < 1.35) {
        p.hostile = false;
        p.vx *= -1.55; p.vy *= -1.55; p.life = 2.2;
        p.image.setTint(0x9ff5df).setScale(1.25);
        this.audio.sfx("reflect");
        this.spawnBurst(p.image.x, p.image.y, 0xa7f3dc, 7, 70);
      }
    }
  }

  private tryDash(): void {
    if (this.mode !== "playing" || this.dashTimer > 0 || this.stamina < 1) return;
    let x = (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) - (this.keys.A.isDown || this.keys.LEFT.isDown ? 1 : 0) + this.touchX;
    let y = (this.keys.S.isDown || this.keys.DOWN.isDown ? 1 : 0) - (this.keys.W.isDown || this.keys.UP.isDown ? 1 : 0) + this.touchY;
    if (x === 0 && y === 0) { x = Math.cos(this.facingAngle); y = Math.sin(this.facingAngle); }
    const length = Math.hypot(x, y) || 1;
    this.dashX = x / length; this.dashY = y / length;
    this.dashTimer = PLAYER.DASH_TIME;
    this.invulnerable = Math.max(this.invulnerable, PLAYER.DASH_TIME + 0.1);
    this.stamina -= 1;
    this.audio.sfx("dash");
    this.spawnBurst(this.player.x, this.player.y, 0x8ed9c5, 9, 65);
  }

  private spawnGuardians(): void {
    for (const def of BEACONS) {
      if (this.guardians.has(def.id)) continue;
      const p = beaconPosition(def.id);
      const pos = this.findWalkable(p.x + 145, p.y + 85);
      const hp = def.id === "moss" ? 20 : def.id === "tide" ? 24 : 30;
      this.spawnEnemy("guardian", pos.x, pos.y, def.id, hp);
    }
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number, beaconId?: BeaconId, hpOverride?: number): Enemy | null {
    if (this.enemies.length >= LIMITS.ENEMIES) return null;
    const hp = hpOverride ?? (kind === "mote" ? 4 : kind === "spitter" ? 6 : 5);
    const texture = kind === "guardian" ? `guardian_${beaconId}_0` : `${kind}_0`;
    const shadowScale = kind === "guardian" ? 1.45 : 0.65;
    const shadow = this.add.image(x, y + 1, "shadow").setScale(shadowScale).setDepth(y - 3).setAlpha(0.75);
    const sprite = this.add.image(x, y, texture).setOrigin(0.5, 1).setDepth(y);
    const telegraphColor = kind === "guardian" && beaconId ? BEACONS.find((b) => b.id === beaconId)!.color : 0xf2b477;
    const warning = this.add.image(x, y - (kind === "guardian" ? 20 : 9), "warning_ring")
      .setTint(telegraphColor).setScale(kind === "guardian" ? 1.05 : 0.6).setDepth(y - 2).setVisible(false);
    const charge = kind === "moth" || (kind === "guardian" && beaconId === "moss")
      ? this.add.image(x, y - 12, "charge_line").setOrigin(0, 0.5).setTint(telegraphColor)
        .setScale(kind === "guardian" ? 1.1 : 0.65, 1).setDepth(y - 1).setVisible(false)
      : undefined;
    const enemy: Enemy = {
      sprite, shadow, warning, charge, kind, beaconId, hp, maxHp: hp, cooldown: 1 + this.random(), contactCooldown: 0,
      stun: 0, phase: 0, phaseTime: 0, dirX: 0, dirY: 0, vx: 0, vy: 0, lastHit: -1, anim: this.random() * 4, dead: false,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private updateSpawning(dt: number): void {
    this.spawnClock -= dt;
    if (this.spawnClock > 0) return;
    const night = this.isNight();
    this.spawnClock = night ? 1.2 : 2.2;
    if (this.world.safeDistance(this.player.x, this.player.y, this.restored) < 0) return;
    const normalCount = this.enemies.filter((e) => !e.dead && e.kind !== "guardian").length;
    if (normalCount >= (night ? 22 : 13)) return;
    for (let tries = 0; tries < 7; tries++) {
      const angle = this.random() * Math.PI * 2;
      const radius = 360 + this.random() * 230;
      const x = this.player.x + Math.cos(angle) * radius;
      const y = this.player.y + Math.sin(angle) * radius;
      if (x < 100 || y < 100 || x > WORLD_SIZE - 100 || y > WORLD_SIZE - 100) continue;
      if (!this.world.canStand(x, y) || this.world.safeDistance(x, y, this.restored) < 50) continue;
      const biome = this.world.biomeAt(x, y);
      const roll = this.random();
      const kind: EnemyKind = biome === "marsh" ? (roll < 0.55 ? "spitter" : "mote")
        : biome === "forest" ? (roll < 0.45 ? "moth" : "mote")
        : biome === "ember" ? (roll < 0.5 ? "spitter" : "moth")
        : roll < 0.34 ? "spitter" : roll < 0.67 ? "moth" : "mote";
      this.spawnEnemy(kind, x, y);
      break;
    }
  }

  private updateEnemies(dt: number): void {
    this.boss = null;
    let bossDistance = 460;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) { this.destroyEnemy(e); this.enemies.splice(i, 1); continue; }
      const x = e.sprite.x, y = e.sprite.y;
      const dx = this.player.x - x, dy = (this.player.y - 8) - y;
      const dist = Math.hypot(dx, dy) || 1;
      if (e.kind === "guardian" && dist < bossDistance) { this.boss = e; bossDistance = dist; }
      if (e.kind !== "guardian" && dist > 900) { this.destroyEnemy(e); this.enemies.splice(i, 1); continue; }
      e.cooldown -= dt; e.contactCooldown -= dt; e.anim += dt;
      e.sprite.clearTint();
      if (e.stun > 0) {
        e.stun -= dt;
        this.moveEnemy(e, e.vx * dt, e.vy * dt);
        e.vx *= 0.82; e.vy *= 0.82;
      } else {
        this.updateEnemyAI(e, dt, dx, dy, dist);
      }
      if (dist < (e.kind === "guardian" ? 37 : 22) && e.contactCooldown <= 0) {
        this.damagePlayer(1, Math.atan2(dy, dx));
        e.contactCooldown = 0.85;
      }
      const frame = Math.floor(e.anim * (e.kind === "moth" ? 10 : 5)) % 2;
      e.sprite.setTexture(e.kind === "guardian" ? `guardian_${e.beaconId}_${frame}` : `${e.kind}_${frame}`);
      e.sprite.setDepth(e.sprite.y);
      if (e.phase === 1) e.sprite.setTint(0xffd29a);
      e.shadow.setPosition(e.sprite.x, e.sprite.y + 1).setDepth(e.sprite.y - 3);
      const charging = e.phase === 1;
      const pulse = this.reducedMotion ? 1 : 1 + Math.sin(e.anim * 10) * 0.035;
      e.warning.setVisible(charging).setPosition(e.sprite.x, e.sprite.y - (e.kind === "guardian" ? 20 : 9))
        .setScale((e.kind === "guardian" ? 1.05 : 0.6) * pulse).setDepth(e.sprite.y - 2)
        .setAlpha(this.reducedMotion ? 0.82 : 0.72 + Math.sin(e.anim * 10) * 0.1);
      if (e.charge) {
        e.charge.setVisible(charging).setPosition(e.sprite.x, e.sprite.y - 12)
          .setRotation(Math.atan2(e.dirY, e.dirX)).setDepth(e.sprite.y - 1).setAlpha(0.88);
      }
    }
  }

  private updateEnemyAI(e: Enemy, dt: number, dx: number, dy: number, dist: number): void {
    const nx = dx / dist, ny = dy / dist;
    if (e.kind !== "guardian" && this.world.safeDistance(e.sprite.x, e.sprite.y, this.restored) < 0) {
      this.moveEnemy(e, -nx * 75 * dt, -ny * 75 * dt);
      return;
    }
    if (e.kind === "mote") {
      if (dist < 390) this.moveEnemy(e, nx * (this.isNight() ? 82 : 62) * dt, ny * (this.isNight() ? 82 : 62) * dt);
    } else if (e.kind === "spitter") {
      if (dist > 230) this.moveEnemy(e, nx * 42 * dt, ny * 42 * dt);
      else if (dist < 145) this.moveEnemy(e, -nx * 48 * dt, -ny * 48 * dt);
      else this.moveEnemy(e, -ny * 24 * dt, nx * 24 * dt);
      if (dist < 390 && e.cooldown <= 0) {
        this.fireAtPlayer(e.sprite.x, e.sprite.y - 8, 112);
        e.cooldown = this.isNight() ? 1.55 : 2.25;
      }
    } else if (e.kind === "moth") {
      this.updateMoth(e, dt, nx, ny, dist);
    } else {
      this.updateGuardian(e, dt, nx, ny, dist);
    }
  }

  private updateMoth(e: Enemy, dt: number, nx: number, ny: number, dist: number): void {
    if (e.phase === 0) {
      const toward = dist > 190 ? 52 : dist < 110 ? -40 : 0;
      this.moveEnemy(e, (nx * toward - ny * 44) * dt, (ny * toward + nx * 44) * dt);
      if (dist < 290 && e.cooldown <= 0) {
        e.phase = 1; e.phaseTime = 0.48; e.dirX = nx; e.dirY = ny;
      }
    } else if (e.phase === 1) {
      e.phaseTime -= dt;
      if (e.phaseTime <= 0) { e.phase = 2; e.phaseTime = 0.28; this.audio.sfx("attack"); }
    } else {
      e.phaseTime -= dt;
      this.moveEnemy(e, e.dirX * 245 * dt, e.dirY * 245 * dt);
      if (e.phaseTime <= 0) { e.phase = 0; e.cooldown = 1.8; }
    }
  }

  private updateGuardian(e: Enemy, dt: number, nx: number, ny: number, dist: number): void {
    if (!e.beaconId) return;
    const home = beaconPosition(e.beaconId);
    const hx = home.x + 145 - e.sprite.x, hy = home.y + 85 - e.sprite.y;
    const homeDistance = Math.hypot(hx, hy) || 1;
    if ((dist > 520 || homeDistance > 390) && homeDistance > 28) {
      this.moveEnemy(e, hx / homeDistance * 48 * dt, hy / homeDistance * 48 * dt);
      e.phase = 0; e.cooldown = Math.max(e.cooldown, 0.35);
      return;
    }
    if (dist > 520) return;
    if (e.beaconId === "tide") {
      if (e.phase === 1) {
        e.phaseTime -= dt;
        if (e.phaseTime <= 0) {
          const base = Math.atan2(e.dirY, e.dirX);
          for (const spread of [-0.28, 0, 0.28]) this.spawnProjectile(e.sprite.x, e.sprite.y - 16, base + spread, 126, true);
          e.phase = 0; e.cooldown = 1.65;
          this.spawnBurst(e.sprite.x, e.sprite.y - 16, 0x75d9d0, 8, 55);
        }
        return;
      }
      if (dist > 245) this.moveEnemy(e, nx * 38 * dt, ny * 38 * dt);
      else this.moveEnemy(e, -ny * 31 * dt, nx * 31 * dt);
      if (dist < 480 && e.cooldown <= 0) {
        e.phase = 1; e.phaseTime = 0.62; e.dirX = nx; e.dirY = ny;
      }
      return;
    }
    if (e.beaconId === "ember") {
      if (e.phase === 1) {
        e.phaseTime -= dt;
        if (e.phaseTime <= 0) {
          for (let i = 0; i < 10; i++) this.spawnProjectile(e.sprite.x, e.sprite.y - 15, i * Math.PI * 2 / 10 + this.elapsed * 0.2, 94, true);
          e.phase = 0; e.cooldown = 2.35;
          this.shake(110, 0.006);
          this.spawnBurst(e.sprite.x, e.sprite.y - 12, 0xf0a56b, 18, 95);
        }
        return;
      }
      if (dist > 80) this.moveEnemy(e, nx * 34 * dt, ny * 34 * dt);
      if (dist < 350 && e.cooldown <= 0) { e.phase = 1; e.phaseTime = 0.72; }
      return;
    }
    if (e.phase === 0) {
      if (dist > 65) this.moveEnemy(e, nx * 46 * dt, ny * 46 * dt);
      if (dist < 330 && e.cooldown <= 0) {
        e.phase = 1; e.phaseTime = 0.62; e.dirX = nx; e.dirY = ny;
      }
    } else if (e.phase === 1) {
      e.phaseTime -= dt;
      if (e.phaseTime <= 0) { e.phase = 2; e.phaseTime = 0.42; this.audio.sfx("attack"); }
    } else {
      e.phaseTime -= dt;
      this.moveEnemy(e, e.dirX * 285 * dt, e.dirY * 285 * dt);
      if (e.phaseTime <= 0) { e.phase = 0; e.cooldown = 2.1; }
    }
  }

  private moveEnemy(e: Enemy, dx: number, dy: number): void {
    const terrainX = this.world.terrainAt(e.sprite.x + dx, e.sprite.y);
    if (terrainX !== "water" && terrainX !== "deep") e.sprite.x += dx;
    const terrainY = this.world.terrainAt(e.sprite.x, e.sprite.y + dy);
    if (terrainY !== "water" && terrainY !== "deep") e.sprite.y += dy;
  }

  private damageEnemy(e: Enemy, amount: number, angle: number): void {
    if (e.dead) return;
    e.hp -= amount;
    e.stun = e.kind === "guardian" ? 0.07 : 0.14;
    const force = e.kind === "guardian" ? 70 : 180;
    e.vx = Math.cos(angle) * force; e.vy = Math.sin(angle) * force;
    this.freezeTimer = Math.max(this.freezeTimer, e.kind === "guardian" ? 0.035 : 0.05);
    this.shake(65, e.kind === "guardian" ? 0.004 : 0.0025);
    this.audio.sfx("hit");
    this.spawnBurst(e.sprite.x, e.sprite.y - 12, e.kind === "guardian" ? 0xffd98a : 0xc4f0d0, e.kind === "guardian" ? 8 : 6, 95);
    this.spawnDamage(e.sprite.x, e.sprite.y - 28, amount);
    if (e.hp <= 0) {
      e.dead = true;
      e.sprite.setVisible(false);
      e.shadow.setVisible(false); e.warning.setVisible(false); e.charge?.setVisible(false);
      this.kills++;
      const gain = e.kind === "guardian" ? 6 : this.isNight() ? 2 : 1;
      this.shards += gain;
      this.spawnBurst(e.sprite.x, e.sprite.y - 10, 0xf6d77b, e.kind === "guardian" ? 30 : 12, e.kind === "guardian" ? 150 : 90);
      this.audio.sfx("pickup");
      if (e.kind === "guardian" && e.beaconId) {
        const def = BEACONS.find((b) => b.id === e.beaconId)!;
        this.guardians.add(e.beaconId);
        this.showToast(`${def.guardian}已倒下。获得「${def.shortName}光芯」，前往灯塔按 E。`, 5);
        this.saveGame();
      }
      if (this.boss === e) this.boss = null;
    }
  }

  private damagePlayer(amount: number, angle: number): void {
    if (this.mode !== "playing" || this.invulnerable > 0 || this.dashTimer > 0) return;
    this.hp -= amount;
    this.invulnerable = 0.9;
    this.movePlayer(Math.cos(angle) * 20, Math.sin(angle) * 20);
    this.freezeTimer = Math.max(this.freezeTimer, 0.065);
    this.shake(150, 0.009);
    this.audio.sfx("hurt");
    this.spawnBurst(this.player.x, this.player.y - 10, 0xef7d78, 13, 105);
    if (!this.reducedMotion) this.cameras.main.flash(70, 174, 74, 82, false);
    if (this.hp <= 0) this.gameOver();
  }

  private gameOver(): void {
    this.hp = 0;
    this.mode = "gameover";
    this.deaths++;
    this.audio.sfx("lose");
    this.saveGame();
    this.emitUI(true);
  }

  private fireAtPlayer(x: number, y: number, speed: number): void {
    const angle = Math.atan2(this.player.y - 10 - y, this.player.x - x);
    this.spawnProjectile(x, y, angle, speed, true);
  }

  private spawnProjectile(x: number, y: number, angle: number, speed: number, hostile: boolean): void {
    const p = this.projectiles.find((item) => !item.active);
    if (!p) return;
    p.active = true; p.hostile = hostile; p.life = 3.5;
    p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed;
    p.image.setPosition(x, y).setVisible(true).setRotation(angle).clearTint().setScale(1);
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.image.x += p.vx * dt; p.image.y += p.vy * dt;
      p.image.rotation += dt * 5;
      if (p.life <= 0 || this.world.terrainAt(p.image.x, p.image.y) === "deep") { this.deactivateProjectile(p); continue; }
      if (p.hostile) {
        if (Phaser.Math.Distance.Between(p.image.x, p.image.y, this.player.x, this.player.y - 10) < 15) {
          this.damagePlayer(1, Math.atan2(p.vy, p.vx));
          this.deactivateProjectile(p);
        }
      } else {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Phaser.Math.Distance.Between(p.image.x, p.image.y, e.sprite.x, e.sprite.y - 10) < (e.kind === "guardian" ? 27 : 16)) {
            this.damageEnemy(e, 2, Math.atan2(p.vy, p.vx));
            this.deactivateProjectile(p);
            break;
          }
        }
      }
    }
  }

  private deactivateProjectile(p: Projectile): void { p.active = false; p.image.setVisible(false); }

  private updateShelter(dt: number): void {
    if (this.world.safeDistance(this.player.x, this.player.y, this.restored) >= 0 || this.hp >= this.maxHp) {
      this.healClock = 0; return;
    }
    this.healClock += dt;
    if (this.healClock >= 7) {
      this.healClock = 0; this.hp++;
      this.audio.sfx("pickup");
      this.showToast("灯塔的庇护恢复了 1 点生命。", 2);
    }
  }

  private destroyEnemy(e: Enemy): void {
    e.sprite.destroy(); e.shadow.destroy(); e.warning.destroy(); e.charge?.destroy();
  }

  private clearActors(): void {
    for (const e of this.enemies) this.destroyEnemy(e);
    this.enemies.length = 0;
    this.clearProjectiles();
    for (const p of this.particles) { p.active = false; p.image.setVisible(false); }
    for (const label of this.labels) { label.active = false; label.text.setVisible(false); }
    this.boss = null;
  }

  private clearNormalEnemies(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].kind !== "guardian") { this.destroyEnemy(this.enemies[i]); this.enemies.splice(i, 1); }
    }
  }

  private clearProjectiles(): void { for (const p of this.projectiles) this.deactivateProjectile(p); }

  private findWalkable(x: number, y: number): { x: number; y: number } {
    if (this.world.canStand(x, y)) return { x, y };
    for (let r = 20; r <= 180; r += 20) {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI * 2 / 12;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (this.world.canStand(px, py)) return { x: px, y: py };
      }
    }
    return { x: WORLD_CENTER + 32, y: WORLD_CENTER + 40 };
  }

  private random(): number {
    this.rngState = (Math.imul(this.rngState, 1664525) + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private shake(duration: number, intensity: number): void {
    if (!this.reducedMotion) this.cameras.main.shake(duration, intensity, false);
  }


  private createPools(): void {
    for (let i = 0; i < LIMITS.PROJECTILES; i++) {
      const image = this.add.image(0, 0, "projectile").setVisible(false).setDepth(1450);
      this.projectiles.push({ image, active: false, vx: 0, vy: 0, life: 0, hostile: true });
    }
    for (let i = 0; i < LIMITS.PARTICLES; i++) {
      const image = this.add.image(0, 0, "dot").setVisible(false).setDepth(1500);
      this.particles.push({ image, active: false, vx: 0, vy: 0, life: 0, maxLife: 1, gravity: 0 });
    }
    for (let i = 0; i < LIMITS.DAMAGE_TEXT; i++) {
      const text = this.add.text(0, 0, "", {
        fontFamily: "ui-monospace, monospace", fontSize: "12px", color: "#fff1b0",
        stroke: "#15252d", strokeThickness: 3, resolution: 2,
      }).setOrigin(0.5).setVisible(false).setDepth(2000);
      this.labels.push({ text, active: false, life: 0 });
    }
  }

  private createAmbient(): void {
    for (let i = 0; i < 26; i++) {
      const image = this.add.image(this.player.x + (this.random() - 0.5) * 900,
        this.player.y + (this.random() - 0.5) * 650, "firefly").setDepth(1650);
      image.setData("phase", this.random() * Math.PI * 2);
      this.fireflies.push(image);
    }
    for (let i = 0; i < 9; i++) {
      const image = this.add.image(this.player.x + (this.random() - 0.5) * 1600,
        this.player.y + (this.random() - 0.5) * 1200, "cloud").setDepth(1700)
        .setScale(2 + this.random() * 2).setAlpha(0.45);
      this.clouds.push(image);
    }
  }

  private updateAmbient(dt: number): void {
    if (!this.player) return;
    const clock = performance.now() / 1000;
    this.world.updateVisuals(clock);
    this.campfire.setTexture(`campfire_${this.reducedMotion ? 0 : Math.floor(clock * 5) % 2}`);
    const motion = this.reducedMotion ? 0.25 : 1;
    for (let i = 0; i < this.fireflies.length; i++) {
      const f = this.fireflies[i];
      const phase = f.getData("phase") as number;
      f.x += Math.sin(clock * 0.7 + phase) * dt * 6 * motion;
      f.y += Math.cos(clock * 0.5 + phase) * dt * 4 * motion;
      if (Math.abs(f.x - this.player.x) > 560) f.x = this.player.x - Math.sign(f.x - this.player.x) * 540;
      if (Math.abs(f.y - this.player.y) > 410) f.y = this.player.y - Math.sign(f.y - this.player.y) * 390;
      f.setAlpha((this.isNight() ? 0.65 : 0.22) * (0.45 + Math.sin(clock * 2.2 + phase) * 0.35));
    }
    for (const cloud of this.clouds) {
      cloud.x += dt * 4 * motion;
      if (cloud.x - this.player.x > 1000) cloud.x -= 2000;
      if (this.player.x - cloud.x > 1000) cloud.x += 2000;
      if (Math.abs(cloud.y - this.player.y) > 850) cloud.y = this.player.y - Math.sign(cloud.y - this.player.y) * 820;
    }
  }

  private isNight(): boolean {
    const cycle = (this.worldTime % 240) / 240;
    return cycle >= 0.65 || cycle < 0.035;
  }

  private updateLighting(): void {
    const t = (this.worldTime % 240) / 240;
    let darkness = 0.48;
    if (t >= 0.035 && t < 0.13) darkness = 0.30 * (1 - (t - 0.035) / 0.095);
    else if (t >= 0.13 && t < 0.53) darkness = 0;
    else if (t >= 0.53 && t < 0.69) darkness = ((t - 0.53) / 0.16) * 0.48;
    this.nightOverlay.setAlpha(darkness);
    const dusk = Math.max(0, 1 - Math.abs(t - 0.59) / 0.15);
    const dawn = Math.max(0, 1 - Math.abs(t - 0.08) / 0.08);
    this.duskOverlay.setAlpha(Math.max(dusk * 0.11, dawn * 0.055));
    const lightPulse = this.reducedMotion ? 0 : Math.sin(this.elapsed * 1.8);
    this.playerGlow.setAlpha(darkness > 0.04 ? 0.5 : 0.10);
    this.playerGlow.setScale(0.62 + lightPulse * 0.025);
    this.campfireGlow.setAlpha(0.27 + darkness * 0.32).setScale(0.48 + lightPulse * 0.018);
    for (const def of BEACONS) {
      const runtime = this.beacons.get(def.id)!;
      if (this.restored.has(def.id)) {
        runtime.glow.setScale(1.55 + lightPulse * 0.045);
        runtime.beam.setScale(0.62 + lightPulse * 0.018, 1).setAlpha(0.38 + darkness * 0.45);
      }
    }
  }

  private updateVisuals(dt: number): void {
    this.playerShadow.setPosition(this.player.x, this.player.y - 1);
    this.playerGlow.setPosition(this.player.x, this.player.y - 9);
    this.slash.setPosition(this.player.x, this.player.y - 10);
    if (this.swingTimer > 0) this.slash.setAlpha(Math.min(1, this.swingTimer * 12));
    const blink = this.invulnerable > 0 && this.mode === "playing" && Math.floor(this.invulnerable * 18) % 2 === 0;
    this.player.setAlpha(blink ? 0.58 : 1);
    if (this.mode !== "playing") {
      this.player.setTexture("hero_down_0");
      this.slash.setVisible(false);
    }
    for (const label of this.labels) {
      if (label.active && this.mode !== "playing") label.text.y -= dt * 3;
    }
  }

  private spawnParticle(x: number, y: number, color: number, vx: number, vy: number, life: number, size = 1, gravity = 0): void {
    const p = this.particles.find((item) => !item.active);
    if (!p) return;
    p.active = true; p.life = life; p.maxLife = life;
    p.vx = vx; p.vy = vy; p.gravity = gravity;
    p.image.setPosition(x, y).setTint(color).setScale(size).setAlpha(1).setVisible(true);
  }

  private spawnBurst(x: number, y: number, color: number, count: number, speed: number): void {
    const actualCount = this.reducedMotion ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < actualCount; i++) {
      const angle = this.random() * Math.PI * 2;
      const velocity = speed * (0.3 + this.random() * 0.7);
      this.spawnParticle(x, y, color, Math.cos(angle) * velocity, Math.sin(angle) * velocity,
        0.28 + this.random() * 0.35, 0.6 + this.random() * 0.9, 45);
    }
  }

  private spawnDamage(x: number, y: number, amount: number): void {
    const label = this.labels.find((item) => !item.active);
    if (!label) return;
    label.active = true; label.life = 0.7;
    label.text.setText(String(amount)).setPosition(x, y).setAlpha(1).setVisible(true);
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.image.setVisible(false); continue; }
      p.vy += p.gravity * dt;
      p.image.x += p.vx * dt; p.image.y += p.vy * dt;
      p.image.setAlpha(Math.min(1, p.life / Math.min(0.2, p.maxLife)));
    }
  }

  private updateLabels(dt: number): void {
    for (const label of this.labels) {
      if (!label.active) continue;
      label.life -= dt;
      if (label.life <= 0) { label.active = false; label.text.setVisible(false); continue; }
      label.text.y -= dt * 23;
      label.text.setAlpha(Math.min(1, label.life * 3));
    }
  }

  private interact(): void {
    if (this.mode === "dialog") { this.resume(); return; }
    if (this.mode !== "playing") return;
    for (const def of BEACONS) {
      const p = beaconPosition(def.id);
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y + 18) > 70) continue;
      if (this.restored.has(def.id)) {
        if (this.hp < this.maxHp && this.shards >= 3) {
          this.shards -= 3; this.hp = this.maxHp;
          this.audio.sfx("beacon");
          this.spawnBurst(p.x, p.y - 4, def.color, 24, 85);
          this.showToast("花费 3 光屑 · 生命完全恢复", 3);
          this.saveGame(); this.emitUI(true);
        } else if (this.hp < this.maxHp) {
          this.showToast("完全恢复需要 3 光屑；留在灯光中也会缓慢恢复。", 3);
        } else {
          this.showDialog(def.name, `${def.lore}\n这里已成为安全区。按 M 打开地图，可以返回任何已点亮的灯塔。`, def.name);
        }
        return;
      }
      if (!this.guardians.has(def.id)) {
        this.showToast(`${def.guardian}仍在附近游荡。击败它，才能取回光芯。`, 3);
        return;
      }
      this.restored.add(def.id);
      this.refreshLandmarks();
      this.audio.sfx("beacon");
      this.spawnBurst(p.x, p.y - 8, def.color, 46, 165);
      this.shake(300, 0.007);
      this.clearNormalEnemies(); this.clearProjectiles();
      this.mode = "blessing";
      this.saveGame(); this.emitUI(true);
      return;
    }
    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, this.npc.x, this.npc.y) < 55) {
      const lines = [
        "你终于醒了，拾光者。三座灯塔的光芯被守卫夺走了。循着土路走，先去哪一座都可以。",
        "别只挥剑。迎着飞刺出剑，可以把它送回去；冲刺时，雾也碰不到你。夜里的光屑更多，但雾也更凶。",
        "最后一座灯塔也亮了。你看，所谓英雄，不过是替陌生人也留了一盏灯。",
      ];
      this.showDialog("灯芯婆婆", this.restored.size === 0 ? lines[0] : this.restored.size < 3 ? lines[1] : lines[2]);
      return;
    }
    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, this.sign.x, this.sign.y) < 52) {
      this.showDialog("旧路牌", "西北 · 低语森林与苔光灯塔\n东北 · 镜沼湿地与潮光灯塔\n东南 · 余烬荒原与烬光灯塔\n西南 · 无名遗迹\n\n土路永远通向一个可以落脚的地方。", "路牌");
      return;
    }
    for (const shrine of this.shrines) {
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, shrine.image.x, shrine.image.y) < 50) {
        let text = shrine.text;
        if (!shrine.used) {
          shrine.used = true; this.shards += 3;
          text += "\n\n你在碑下找到 3 枚前人留下的光屑。";
          this.audio.sfx("pickup");
          this.spawnBurst(shrine.image.x, shrine.image.y - 16, 0xd8b6db, 16, 70);
        }
        this.showDialog("无名遗迹", text);
        return;
      }
    }
    const plant = this.world.nearestPlant(this.player.x, this.player.y);
    if (plant) {
      this.world.harvest(plant);
      this.shards += 2;
      this.audio.sfx("pickup");
      this.spawnBurst(plant.x, plant.y, 0xf6d77b, 12, 70);
      this.showToast("采集微光花 · 光屑 +2", 2);
      this.emitUI(true);
    }
  }

  private showDialog(title: string, text: string, speaker = title): void {
    this.dialogTitle = speaker;
    this.dialogText = text;
    this.mode = "dialog";
    this.audio.sfx("interact");
    this.emitUI(true);
  }

  private findPrompt(): string {
    for (const def of BEACONS) {
      const p = beaconPosition(def.id);
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y + 18) < 80) {
        if (this.restored.has(def.id)) return this.hp < this.maxHp && this.shards >= 3 ? "花费 3 光屑，完全恢复" : `聆听${def.name}`;
        return this.guardians.has(def.id) ? `放入光芯，点亮${def.name}` : `调查${def.name}`;
      }
    }
    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, this.npc.x, this.npc.y) < 62) return "与灯芯婆婆交谈";
    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, this.sign.x, this.sign.y) < 56) return "查看旧路牌";
    for (const shrine of this.shrines) {
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, shrine.image.x, shrine.image.y) < 54) return "阅读石碑";
    }
    if (this.world.nearestPlant(this.player.x, this.player.y)) return "采集微光花 · 光屑 +2";
    return "";
  }

  private chooseUpgrade(id: UpgradeId): void {
    if (!(id in UPGRADES) || this.upgrades.has(id)) return;
    this.upgrades.add(id);
    if (id === "heart") { this.maxHp += 2; this.hp = this.maxHp; }
    if (id === "dash") { this.maxStamina += 1; this.stamina = this.maxStamina; }
    this.audio.sfx("beacon");
    if (this.restored.size === BEACONS.length) {
      this.mode = "victory";
      this.worldTime = 30;
      this.audio.sfx("win");
      this.clearNormalEnemies(); this.clearProjectiles();
      this.spawnBurst(this.player.x, this.player.y - 12, 0xffe8a3, 60, 175);
    } else {
      this.mode = "playing";
      this.showToast(`获得祝福「${UPGRADES[id].name}」 · 下一座灯塔仍在等你`, 4);
    }
    this.saveGame(); this.emitUI(true);
  }

  private toggleMap(): void {
    if (this.mode === "playing") this.mode = "map";
    else if (this.mode === "map") this.mode = "playing";
    else return;
    this.audio.sfx("ui"); this.emitUI(true);
  }

  private fastTravel(id: BeaconId): void {
    if (!this.restored.has(id)) return;
    const p = beaconPosition(id);
    this.player.setPosition(p.x + 45, p.y + 60);
    this.world.update(this.player.x, this.player.y, true);
    this.clearNormalEnemies(); this.clearProjectiles();
    this.cameras.main.centerOn(this.player.x, this.player.y);
    this.invulnerable = 1.5;
    this.mode = "playing";
    this.audio.sfx("interact");
    this.showToast(`循光抵达 · ${BEACONS.find((b) => b.id === id)!.name}`, 3);
    this.saveGame(); this.emitUI(true);
  }

  private escape(): void {
    if (this.mode === "playing") this.mode = "paused";
    else if (["paused", "map", "dialog"].includes(this.mode)) this.mode = "playing";
    else return;
    this.audio.sfx("ui"); this.emitUI(true);
  }

  private showToast(text: string, duration: number): void {
    this.toast = text; this.toastUntil = performance.now() + duration * 1000; this.toastId++;
    this.emitUI(true);
  }

  private emitUI(_force = false): void {
    if (!this.player) return;
    if (this.mode !== "playing") { this.touchX = 0; this.touchY = 0; }
    const candidates = BEACONS.filter((b) => !this.restored.has(b.id));
    const target = candidates.find((b) => this.guardians.has(b.id)) ??
      candidates.reduce<typeof BEACONS[number] | undefined>((best, b) => {
        if (!best) return b;
        const p = beaconPosition(b.id), bp = beaconPosition(best.id);
        return Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y) <
          Phaser.Math.Distance.Between(this.player.x, this.player.y, bp.x, bp.y) ? b : best;
      }, undefined);
    const targetPos = target ? beaconPosition(target.id) : null;
    const t = (this.worldTime % 240) / 240;
    const timeLabel = t < 0.12 ? "黎明" : t < 0.36 ? "清晨" : t < 0.53 ? "午后" : t < 0.65 ? "黄昏" : t < 0.88 ? "夜晚" : "深夜";
    const bossDef = this.boss?.beaconId ? BEACONS.find((b) => b.id === this.boss!.beaconId) : undefined;
    const state: UIState = {
      mode: this.mode, hp: Math.max(0, this.hp), maxHp: this.maxHp,
      stamina: this.stamina, maxStamina: this.maxStamina, shards: this.shards,
      restoredCount: this.restored.size, region: BIOME_NAMES[this.currentBiome], biome: this.currentBiome,
      timeLabel, isNight: this.isNight(),
      objective: this.mode === "title" ? "点亮三座远古灯塔" :
        this.restored.size === 3 ? "雾散之后，继续自由探索" :
        this.elapsed < 25 && this.restored.size === 0 ? "与灯芯婆婆交谈，或循土路出发" :
        target ? this.guardians.has(target.id) ? `用光芯点亮${target.name}` : `前往${target.name} · 击败${target.guardian}` : "点亮三座远古灯塔",
      objectiveDistance: targetPos ? Math.round(Phaser.Math.Distance.Between(this.player.x, this.player.y, targetPos.x, targetPos.y) / 16) : 0,
      prompt: this.mode === "playing" ? this.prompt : "",
      toast: performance.now() < this.toastUntil ? this.toast : "", toastId: this.toastId,
      dialogTitle: this.dialogTitle, dialogText: this.dialogText,
      beacons: BEACONS.map((b) => {
        const p = beaconPosition(b.id);
        return { id: b.id, name: b.name, shortName: b.shortName, restored: this.restored.has(b.id),
          guardianDefeated: this.guardians.has(b.id), x: p.x, y: p.y, color: b.cssColor };
      }),
      upgrades: Array.from(this.upgrades), playerX: this.player.x, playerY: this.player.y, worldSize: WORLD_SIZE,
      elapsed: this.elapsed, kills: this.kills, deaths: this.deaths, hasSave: this.hasSave,
      muted: this.audio.muted, reducedMotion: this.reducedMotion,
      bossName: bossDef?.guardian ?? "", bossHp: this.boss && !this.boss.dead ? Math.max(0, this.boss.hp) : 0,
      bossMaxHp: this.boss && !this.boss.dead ? this.boss.maxHp : 0,
      fps: Math.round(this.game.loop.actualFps || 60), activeChunks: this.world.activeChunks,
      activeEnemies: this.enemies.filter((e) => !e.dead).length,
    };
    window.dispatchEvent(new CustomEvent<UIState>("mistwild-ui", { detail: state }));
  }

  private installTestHook(): void {
    window.__gameProbe = () => ({ x: this.player.x, y: 0, z: this.player.y });
    if (!new URLSearchParams(window.location.search).has("test")) return;
    window.__mistwildTest = {
      snapshot: () => ({
        mode: this.mode, hp: this.hp, maxHp: this.maxHp, stamina: this.stamina, shards: this.shards,
        restored: Array.from(this.restored), guardians: Array.from(this.guardians), upgrades: Array.from(this.upgrades),
        x: this.player.x, y: this.player.y, chunks: this.world.activeChunks, enemies: this.enemies.length,
        particles: this.particles.filter((p) => p.active).length, projectiles: this.projectiles.filter((p) => p.active).length,
        reflected: this.projectiles.filter((p) => p.active && !p.hostile).length,
        telegraphs: this.enemies.filter((e) => !e.dead && e.phase === 1).length,
        guardianTelegraphs: this.enemies.filter((e) => !e.dead && e.kind === "guardian" && e.phase === 1 && e.warning.visible).length,
        litBeams: Array.from(this.beacons.values()).filter((b) => b.beam.visible).length,
        nightAlpha: this.nightOverlay.alpha, nightFillAlpha: this.nightOverlay.fillAlpha,
        guardianHP: Object.fromEntries(this.enemies.filter((e) => e.kind === "guardian" && !e.dead).map((e) => [e.beaconId, e.hp])),
        fps: this.game.loop.actualFps, time: this.worldTime, prompt: this.prompt,
      }),
      teleport: (id: string) => {
        let p = { x: WORLD_CENTER + 32, y: WORLD_CENTER + 40 };
        if (["moss", "tide", "ember"].includes(id)) {
          const base = beaconPosition(id as BeaconId); p = { x: base.x + 42, y: base.y + 54 };
        } else if (id === "ruins") p = { x: RUINS.x, y: RUINS.y };
        else if (id === "shrine") p = { x: RUINS.x + 135, y: RUINS.y };
        else if (id === "guardian") {
          const guardian = this.enemies.find((e) => e.kind === "guardian" && !e.dead);
          if (guardian) p = { x: guardian.sprite.x - 40, y: guardian.sprite.y + 10 };
        } else if (id === "plant") {
          const px = this.player.x, py = this.player.y;
          outer: for (let r = 32; r < 1000; r += 32) {
            for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
              const node = this.world.nearestPlant(px + Math.cos(a) * r, py + Math.sin(a) * r, 20);
              if (node) { p = { x: node.x + 10, y: node.y }; break outer; }
            }
          }
        }
        const safe = this.findWalkable(p.x, p.y);
        this.player.setPosition(safe.x, safe.y);
        this.world.update(safe.x, safe.y, true);
        this.cameras.main.centerOn(safe.x, safe.y);
        this.invulnerable = 1;
        this.prompt = this.findPrompt(); this.emitUI(true);
        return safe;
      },
      defeatGuardian: (id: BeaconId) => {
        const enemy = this.enemies.find((e) => e.kind === "guardian" && e.beaconId === id && !e.dead);
        if (enemy) this.damageEnemy(enemy, 999, 0);
        this.emitUI(true);
      },
      interact: () => this.interact(),
      upgrade: (id: UpgradeId) => this.chooseUpgrade(id),
      stress: () => {
        this.clearNormalEnemies(); this.clearProjectiles();
        for (let i = 0; i < 16; i++) {
          const a = i * Math.PI * 2 / 16;
          const p = this.findWalkable(this.player.x + Math.cos(a) * 150, this.player.y + Math.sin(a) * 150);
          const enemy = this.spawnEnemy(i % 3 === 0 ? "spitter" : i % 3 === 1 ? "moth" : "mote", p.x, p.y);
          if (enemy) enemy.cooldown = 0.1 + i * 0.05;
        }
        for (let i = 0; i < 12; i++) this.spawnProjectile(this.player.x, this.player.y - 10, i * Math.PI * 2 / 12, 72, true);
        this.invulnerable = 4; this.emitUI(true);
      },
      hit: () => { this.invulnerable = 0; this.damagePlayer(1, 0); },
      fail: () => { this.invulnerable = 0; this.damagePlayer(this.hp + 1, 0); },
      respawn: () => this.respawn(),
      reflect: () => {
        this.spawnProjectile(this.player.x + 38, this.player.y - 10, Math.PI, 0, true);
        this.aimAngle = 0; this.aimRecent = 2; this.attackCooldown = 0; this.tryAttack();
        return this.projectiles.some((p) => p.active && !p.hostile);
      },
      setTime: (value: number) => { this.worldTime = value; this.updateLighting(); this.emitUI(true); },
      save: () => this.saveGame(),
    };
  }

  private dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scale.off("resize", this.onResize, this);
    this.game.events.off(Phaser.Core.Events.BLUR, this.onBlur, this);
    this.world?.dispose();
    this.audio?.dispose();
    if (activeScene === this) activeScene = null;
    delete window.__gameProbe;
    delete window.__mistwildTest;
    window.__GAME_READY__ = false;
  }
}

export function startGame(canvas: HTMLCanvasElement): void {
  if (game) stopGame();
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.CANVAS,
    canvas,
    parent: canvas.parentElement ?? undefined,
    width: Math.max(320, canvas.clientWidth || window.innerWidth),
    height: Math.max(320, canvas.clientHeight || window.innerHeight),
    backgroundColor: "#182f35",
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%", autoCenter: Phaser.Scale.NO_CENTER },
    render: { antialias: false, pixelArt: true, roundPixels: true, transparent: false },
    audio: { noAudio: true },
    fps: { target: 60, smoothStep: true },
    input: { mouse: { preventDefaultWheel: true }, touch: { capture: false } },
    disableContextMenu: true,
    banner: false,
    scene: [MistwildScene],
  };
  game = new Phaser.Game(config);
}

export function stopGame(): void {
  if (!game) return;
  const current = game;
  game = null;
  current.destroy(false);
  activeScene = null;
  window.__GAME_READY__ = false;
  delete window.__gameProbe;
  delete window.__mistwildTest;
}
