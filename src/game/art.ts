import Phaser from "phaser";
import { BEACONS, type BeaconId, type BiomeId } from "./config";

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function make(scene: Phaser.Scene, key: string, w: number, h: number, paint: Painter): void {
  if (scene.textures.exists(key)) return;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  paint(ctx, w, h);
  scene.textures.addCanvas(key, canvas);
}

function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function tile(scene: Phaser.Scene, key: string, base: string, fleck: string, detail: string, variant: number): void {
  make(scene, key, 16, 16, (ctx) => {
    rect(ctx, base, 0, 0, 16, 16);
    for (let i = 0; i < 11; i++) {
      const x = Math.floor(hash(i + variant * 19, variant + 3) * 16);
      const y = Math.floor(hash(i + 7, variant * 23 + 11) * 16);
      rect(ctx, i % 3 === 0 ? detail : fleck, x, y, i % 4 === 0 ? 2 : 1, 1);
    }
    if (variant % 2 === 0) rect(ctx, fleck, (variant * 5) % 12, 15, 3, 1);
  });
}

function hero(scene: Phaser.Scene, direction: "down" | "up" | "side", frame: number): void {
  make(scene, `hero_${direction}_${frame}`, 22, 28, (ctx) => {
    const bob = frame;
    const side = direction === "side";
    // Boots and a stepped cloak hem keep the silhouette grounded on the contact point.
    rect(ctx, "#13262d", 6, 24, 4, 3); rect(ctx, "#13262d", 13, 24 - bob, 4, 3);
    rect(ctx, "#172d36", 5, 13 + bob, 13, 11);
    rect(ctx, "#2e5358", 6, 13 + bob, 11, 9);
    rect(ctx, "#487873", 7, 14 + bob, 4, 7);
    rect(ctx, "#213e48", 5, 21 + bob, 4, 3); rect(ctx, "#213e48", 15, 20 + bob, 3, 4);
    rect(ctx, "#6a9180", 7, 13 + bob, 2, 4);
    // Hair, hood and face have separate light planes instead of a single square head.
    rect(ctx, "#2c2931", 6, 3 + bob, 11, 6);
    rect(ctx, "#68444a", 7, 2 + bob, 8, 2);
    rect(ctx, "#3a3034", side ? 5 : 6, 6 + bob, 4, 6);
    rect(ctx, "#f0d49a", side ? 9 : 8, 6 + bob, side ? 8 : 9, 6);
    rect(ctx, "#d49a70", side ? 9 : 8, 11 + bob, side ? 7 : 8, 2);
    rect(ctx, "#f7dfa8", side ? 12 : 9, 6 + bob, 4, 2);
    if (direction === "down") {
      rect(ctx, "#26333b", 9, 8 + bob, 1, 2); rect(ctx, "#26333b", 14, 8 + bob, 1, 2);
      rect(ctx, "#b77957", 11, 10 + bob, 2, 1);
    } else if (side) {
      rect(ctx, "#26333b", 14, 8 + bob, 1, 2); rect(ctx, "#f0d49a", 17, 10 + bob, 2, 2);
    } else {
      rect(ctx, "#3a3034", 8, 5 + bob, 9, 7);
      rect(ctx, "#68444a", 9, 4 + bob, 7, 2); rect(ctx, "#526b64", 9, 14 + bob, 6, 6);
    }
    // The ochre scarf is the character's recognizable accent in every direction.
    rect(ctx, "#8b6648", 6, 11 + bob, 12, 3);
    rect(ctx, "#e0b965", 7, 11 + bob, 10, 2);
    if (side) rect(ctx, "#d4a75f", 3, 12 + bob + frame, 5, 2);
    else rect(ctx, "#d4a75f", 5, 13 + bob, 2, 5 + frame);
    // Lantern: dark handle, brass frame and a bright two-pixel wick.
    rect(ctx, "#6b4c3b", 2, 14 + bob, 4, 1); rect(ctx, "#6b4c3b", 1, 15 + bob, 1, 6);
    rect(ctx, "#a77947", 1, 18 + bob, 5, 5); rect(ctx, "#f6cf70", 2, 17 + bob, 4, 5);
    rect(ctx, "#fff4b5", 3, 18 + bob, 2, 3); rect(ctx, "#263a38", 1, 23 + bob, 5, 1);
  });
}

function enemy(scene: Phaser.Scene, kind: "mote" | "spitter" | "moth", frame: number): void {
  const key = `${kind}_${frame}`;
  if (kind === "mote") {
    make(scene, key, 18, 18, (ctx) => {
      const y = frame ? 1 : 0;
      rect(ctx, "#202a38", 3, 5 + y, 12, 10);
      rect(ctx, "#405369", 2, 7 + y, 14, 6);
      rect(ctx, "#66788a", 5, 4 + y, 8, 3);
      rect(ctx, "#a8e6d2", 5, 9 + y, 2, 2);
      rect(ctx, "#a8e6d2", 11, 9 + y, 2, 2);
      rect(ctx, "#101820", 6, 10 + y, 1, 1);
      rect(ctx, "#101820", 12, 10 + y, 1, 1);
      rect(ctx, "#293b4b", 1, 14 + y, 4, 2);
      rect(ctx, "#293b4b", 13, 14 + y, 4, 2);
    });
  } else if (kind === "spitter") {
    make(scene, key, 20, 22, (ctx) => {
      rect(ctx, "#263e3c", 8, 13, 4, 8);
      rect(ctx, "#51775a", 4, 18, 5, 2);
      rect(ctx, "#51775a", 12, 17, 5, 2);
      rect(ctx, "#573d61", 4, 5 + frame, 12, 10);
      rect(ctx, "#93678b", 2, 8 + frame, 16, 5);
      rect(ctx, "#c38c9f", 5, 4 + frame, 3, 4);
      rect(ctx, "#c38c9f", 12, 4 + frame, 3, 4);
      rect(ctx, "#17252b", 7, 9 + frame, 6, 4);
      rect(ctx, "#e9d98b", 9, 10 + frame, 2, 2);
    });
  } else {
    make(scene, key, 22, 16, (ctx) => {
      const wing = frame ? 2 : 6;
      rect(ctx, "#36344b", 9, 5, 4, 9);
      rect(ctx, "#82729a", 2, 7 - wing / 2, 8, wing);
      rect(ctx, "#82729a", 12, 7 - wing / 2, 8, wing);
      rect(ctx, "#c1a7bd", 4, 6 - wing / 2, 5, 2);
      rect(ctx, "#c1a7bd", 13, 6 - wing / 2, 5, 2);
      rect(ctx, "#f3d77a", 10, 6, 1, 1);
      rect(ctx, "#f3d77a", 12, 6, 1, 1);
      rect(ctx, "#242638", 9, 13, 2, 2);
      rect(ctx, "#242638", 12, 13, 2, 2);
    });
  }
}

function guardian(scene: Phaser.Scene, id: BeaconId, frame: number): void {
  const def = BEACONS.find((b) => b.id === id)!;
  make(scene, `guardian_${id}_${frame}`, 38, 40, (ctx) => {
    const color = def.cssColor;
    const bob = frame;
    rect(ctx, "#17252c", 7, 33, 9, 5);
    rect(ctx, "#17252c", 23, 33 - bob, 9, 5);
    rect(ctx, "#263940", 5, 14 + bob, 28, 21);
    rect(ctx, "#3c5355", 8, 12 + bob, 22, 20);
    rect(ctx, "#203139", 2, 18 + bob, 6, 13);
    rect(ctx, "#203139", 30, 18 + bob, 6, 13);
    rect(ctx, color, 9, 16 + bob, 4, 8);
    rect(ctx, color, 25, 16 + bob, 4, 8);
    rect(ctx, "#f4e7bb", 13, 20 + bob, 3, 3);
    rect(ctx, "#f4e7bb", 22, 20 + bob, 3, 3);
    rect(ctx, "#17252c", 14, 21 + bob, 1, 1);
    rect(ctx, "#17252c", 23, 21 + bob, 1, 1);
    rect(ctx, "#17252c", 16, 27 + bob, 6, 2);
    rect(ctx, color, 16, 7 + bob, 6, 7);
    rect(ctx, color, 11, 3 + bob, 3, 10);
    rect(ctx, color, 24, 3 + bob, 3, 10);
    rect(ctx, "#e8f4d0", 18, 8 + bob, 2, 3);
  });
}

export function createArt(scene: Phaser.Scene): void {
  const bases: Record<BiomeId, [string, string, string]> = {
    haven: ["#56785b", "#648765", "#3f6754"],
    forest: ["#315c4c", "#3c6b53", "#244a43"],
    marsh: ["#416e68", "#4e7b70", "#315b5b"],
    ember: ["#765e50", "#866854", "#5d4d47"],
    ruins: ["#60686a", "#6e7470", "#4c575c"],
  };
  for (const biome of Object.keys(bases) as BiomeId[]) {
    const [base, fleck, detail] = bases[biome];
    for (let v = 0; v < 4; v++) tile(scene, `tile_${biome}_${v}`, base, fleck, detail, v);
  }
  for (let v = 0; v < 4; v++) {
    tile(scene, `tile_path_${v}`, "#9b8966", "#aa9873", "#806f59", v + 11);
    tile(scene, `tile_ruinpath_${v}`, "#7a7c73", "#898b7e", "#606761", v + 21);
    make(scene, `tile_water_${v}`, 16, 16, (ctx) => {
      rect(ctx, "#294d61", 0, 0, 16, 16);
      rect(ctx, "#356879", 0, 3 + v, 7, 1);
      rect(ctx, "#356879", 9, 10 - v, 6, 1);
      rect(ctx, "#203f55", 4, 14, 9, 1);
      rect(ctx, "#75a4a0", 2 + v * 2, 4 + v, 3, 1);
    });
    make(scene, `tile_deep_${v}`, 16, 16, (ctx) => {
      rect(ctx, "#1e354c", 0, 0, 16, 16);
      rect(ctx, "#29495c", (v * 5) % 14, 5, 5, 1);
      rect(ctx, "#182d42", 2, 13 - v, 10, 1);
    });
  }

  hero(scene, "down", 0); hero(scene, "down", 1);
  hero(scene, "up", 0); hero(scene, "up", 1);
  hero(scene, "side", 0); hero(scene, "side", 1);
  enemy(scene, "mote", 0); enemy(scene, "mote", 1);
  enemy(scene, "spitter", 0); enemy(scene, "spitter", 1);
  enemy(scene, "moth", 0); enemy(scene, "moth", 1);
  for (const b of BEACONS) { guardian(scene, b.id, 0); guardian(scene, b.id, 1); }

  make(scene, "npc", 18, 26, (ctx) => {
    rect(ctx, "#2d3540", 3, 23, 5, 2); rect(ctx, "#2d3540", 11, 23, 5, 2);
    rect(ctx, "#824f62", 2, 12, 14, 12); rect(ctx, "#aa6f76", 4, 12, 10, 9);
    rect(ctx, "#f0cf9b", 5, 5, 9, 8); rect(ctx, "#d5d1bd", 3, 2, 13, 5);
    rect(ctx, "#d5d1bd", 2, 6, 3, 7); rect(ctx, "#33323b", 7, 8, 1, 1);
    rect(ctx, "#33323b", 12, 8, 1, 1); rect(ctx, "#f2cf68", 14, 15, 3, 5);
  });

  for (const b of BEACONS) {
    for (const lit of [false, true]) {
      make(scene, `beacon_${b.id}_${lit ? "on" : "off"}`, 44, 70, (ctx) => {
        const glow = lit ? b.cssColor : "#48575a";
        rect(ctx, "#14262e", 3, 64, 38, 5);
        rect(ctx, "#2c3e43", 6, 59, 32, 7); rect(ctx, "#536260", 9, 56, 26, 6);
        rect(ctx, "#263b42", 11, 26, 22, 32); rect(ctx, "#4c5e5e", 14, 23, 16, 35);
        rect(ctx, "#6a756b", 16, 25, 4, 29); rect(ctx, "#34484a", 25, 25, 5, 31);
        rect(ctx, "#273b40", 8, 46, 5, 12); rect(ctx, "#273b40", 31, 46, 5, 12);
        rect(ctx, "#758076", 9, 47, 2, 9); rect(ctx, "#1f333b", 12, 52, 20, 4);
        // Open lantern cage with a readable warm core, not a solid glowing rectangle.
        rect(ctx, "#1c3038", 8, 9, 28, 16); rect(ctx, glow, 11, 10, 22, 13);
        rect(ctx, lit ? "#f7ecc0" : "#27383e", 14, 12, 16, 9);
        rect(ctx, "#2b3e42", 11, 9, 3, 16); rect(ctx, "#2b3e42", 21, 9, 3, 16); rect(ctx, "#2b3e42", 32, 9, 3, 16);
        rect(ctx, "#1c3038", 7, 23, 30, 4); rect(ctx, "#61706a", 10, 23, 24, 2);
        rect(ctx, "#22343a", 5, 5, 34, 5); rect(ctx, "#536260", 9, 3, 26, 3);
        rect(ctx, "#273b40", 19, 0, 6, 4); rect(ctx, lit ? "#f6d783" : "#718078", 21, 0, 2, 3);
        if (lit) {
          rect(ctx, "#fff8cf", 20, 12, 4, 7); rect(ctx, "#ffffff", 21, 13, 2, 3);
          rect(ctx, b.cssColor, 3, 13, 4, 2); rect(ctx, b.cssColor, 37, 13, 4, 2);
          rect(ctx, "#d7c487", 18, 31, 8, 2); rect(ctx, "#d7c487", 20, 29, 4, 6);
        } else {
          rect(ctx, "#24363d", 18, 13, 8, 6); rect(ctx, "#6c756c", 18, 31, 8, 2);
        }
      });
    }
  }

  make(scene, "house", 68, 64, (ctx) => {
    rect(ctx, "#243c3e", 7, 29, 54, 31);
    rect(ctx, "#8c7659", 10, 29, 48, 29);
    rect(ctx, "#4b3c43", 3, 20, 62, 13);
    rect(ctx, "#6d4c50", 8, 14, 52, 10);
    rect(ctx, "#8f6060", 14, 10, 40, 8);
    rect(ctx, "#26383d", 28, 40, 14, 20);
    rect(ctx, "#eac676", 13, 38, 10, 10); rect(ctx, "#fff0ae", 15, 40, 6, 6);
    rect(ctx, "#eac676", 47, 38, 9, 10); rect(ctx, "#fff0ae", 49, 40, 5, 6);
    rect(ctx, "#374c48", 3, 58, 62, 4);
    rect(ctx, "#d8aa64", 34, 47, 2, 2);
  });

  make(scene, "tree", 34, 44, (ctx) => {
    rect(ctx, "#263c38", 14, 27, 7, 16);
    rect(ctx, "#574d3e", 16, 25, 5, 16);
    rect(ctx, "#1f433d", 4, 9, 26, 24);
    rect(ctx, "#2f5c49", 1, 15, 31, 13);
    rect(ctx, "#47765a", 7, 5, 20, 18);
    rect(ctx, "#629064", 10, 7, 10, 8);
    rect(ctx, "#83a56b", 12, 8, 5, 4);
    rect(ctx, "#263e3c", 8, 33, 7, 5); rect(ctx, "#263e3c", 23, 29, 7, 6);
  });
  make(scene, "deadtree", 30, 40, (ctx) => {
    rect(ctx, "#342f35", 12, 15, 7, 24);
    rect(ctx, "#59464a", 14, 13, 5, 24);
    rect(ctx, "#59464a", 4, 11, 11, 4); rect(ctx, "#59464a", 3, 5, 4, 9);
    rect(ctx, "#59464a", 18, 8, 10, 4); rect(ctx, "#59464a", 25, 3, 4, 8);
    rect(ctx, "#d78b59", 14, 20, 2, 5);
  });
  make(scene, "rock", 18, 14, (ctx) => {
    rect(ctx, "#35464b", 2, 5, 14, 8); rect(ctx, "#52625f", 4, 2, 10, 9);
    rect(ctx, "#718078", 6, 3, 5, 3); rect(ctx, "#2b3c43", 5, 12, 11, 2);
  });
  make(scene, "plant", 14, 16, (ctx) => {
    rect(ctx, "#284b43", 6, 8, 2, 7); rect(ctx, "#56875e", 2, 9, 5, 3);
    rect(ctx, "#56875e", 7, 6, 5, 3); rect(ctx, "#f0cf72", 5, 2, 4, 5);
    rect(ctx, "#fff0b0", 6, 2, 2, 2); rect(ctx, "#b1d89a", 3, 4, 3, 2);
  });
  make(scene, "plant_used", 14, 16, (ctx) => {
    rect(ctx, "#284b43", 6, 8, 2, 7); rect(ctx, "#426e50", 2, 10, 5, 2);
    rect(ctx, "#426e50", 7, 7, 5, 2);
  });
  make(scene, "shard", 12, 14, (ctx) => {
    rect(ctx, "#d5a857", 4, 2, 4, 10); rect(ctx, "#f7df88", 2, 5, 8, 5);
    rect(ctx, "#fff6c8", 5, 1, 2, 9); rect(ctx, "#fff6c8", 3, 5, 6, 2);
  });
  make(scene, "core", 18, 18, (ctx) => {
    rect(ctx, "#76597b", 3, 3, 12, 12); rect(ctx, "#d9b5cf", 5, 1, 8, 16);
    rect(ctx, "#f5d9e9", 1, 5, 16, 8); rect(ctx, "#fff4c5", 6, 5, 6, 6);
  });
  make(scene, "slash", 56, 56, (ctx) => {
    for (let i = 0; i < 18; i++) {
      const a = -1.05 + i * 0.115;
      const r = 21 + (i % 3);
      const x = 28 + Math.cos(a) * r;
      const y = 28 + Math.sin(a) * r;
      rect(ctx, i % 3 === 0 ? "#fff3bd" : "#e9bd67", x, y, 4, 3);
    }
    rect(ctx, "#fff8d8", 43, 11, 4, 2);
  });
  make(scene, "projectile", 10, 10, (ctx) => {
    rect(ctx, "#6d466d", 2, 2, 6, 6); rect(ctx, "#d18aab", 3, 1, 4, 8);
    rect(ctx, "#f4c5cf", 1, 3, 8, 4); rect(ctx, "#fff2c4", 4, 4, 2, 2);
  });
  make(scene, "dot", 4, 4, (ctx) => { rect(ctx, "#ffffff", 0, 0, 4, 4); });
  make(scene, "firefly", 6, 6, (ctx) => {
    rect(ctx, "#f4d778", 2, 2, 2, 2); rect(ctx, "#fff4bc", 2, 1, 1, 1);
  });
  make(scene, "shadow", 32, 12, (ctx) => {
    ctx.fillStyle = "rgba(8,17,23,0.34)";
    ctx.beginPath(); ctx.ellipse(16, 6, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  });
  make(scene, "glow", 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255,240,174,0.65)");
    g.addColorStop(0.18, "rgba(247,203,113,0.26)");
    g.addColorStop(0.55, "rgba(151,206,152,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  });
  make(scene, "cloud", 256, 128, (ctx) => {
    const g = ctx.createRadialGradient(128, 64, 8, 128, 64, 120);
    g.addColorStop(0, "rgba(8,20,27,0.20)"); g.addColorStop(1, "rgba(8,20,27,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 128);
  });
  make(scene, "shrine", 26, 32, (ctx) => {
    rect(ctx, "#303d48", 3, 26, 20, 5); rect(ctx, "#586569", 5, 10, 16, 17);
    rect(ctx, "#7b7f75", 7, 6, 12, 14); rect(ctx, "#c3a8c7", 9, 10, 8, 5);
    rect(ctx, "#f1d8e9", 12, 2, 3, 9); rect(ctx, "#f1d8e9", 9, 5, 9, 3);
  });
  make(scene, "sign", 20, 22, (ctx) => {
    rect(ctx, "#4c4138", 8, 11, 4, 11); rect(ctx, "#785e45", 1, 2, 18, 11);
    rect(ctx, "#b29464", 3, 4, 14, 6); rect(ctx, "#4b4a40", 5, 6, 9, 1);
  });
  createEnvironmentArt(scene);
  createCinematicArt(scene);
}

function createCinematicArt(scene: Phaser.Scene): void {
  make(scene, "warning_ring", 80, 80, (ctx) => {
    // Deliberately stepped and dashed: readable at 2x without becoming a smooth vector circle.
    for (let i = 0; i < 64; i++) {
      if (i % 4 > 1) continue;
      const angle = i * Math.PI * 2 / 64;
      const x = 40 + Math.cos(angle) * 33;
      const y = 40 + Math.sin(angle) * 33;
      rect(ctx, "rgba(54,31,30,0.72)", x - 2, y - 1, 6, 5);
      rect(ctx, i % 8 === 0 ? "#fff0b0" : "#e9a765", x - 2, y - 2, 5, 3);
    }
    for (const [x, y, w, h] of [[37, 2, 6, 3], [37, 75, 6, 3], [2, 37, 3, 6], [75, 37, 3, 6]]) {
      rect(ctx, "#fff4c4", x, y, w, h);
    }
  });
  make(scene, "charge_line", 128, 16, (ctx) => {
    for (let x = 12; x < 114; x += 12) {
      rect(ctx, "rgba(49,29,28,0.60)", x, 7, 8, 4);
      rect(ctx, x % 24 === 0 ? "#fff0b0" : "#e5a064", x, 6, 7, 2);
    }
    rect(ctx, "#f5c579", 112, 4, 8, 2); rect(ctx, "#f5c579", 112, 10, 8, 2);
    rect(ctx, "#fff4c4", 119, 6, 7, 4); rect(ctx, "#fff4c4", 123, 4, 3, 8);
  });
  make(scene, "beacon_beam", 96, 300, (ctx) => {
    const horizontal = ctx.createLinearGradient(0, 0, 96, 0);
    horizontal.addColorStop(0, "rgba(255,255,255,0)");
    horizontal.addColorStop(0.28, "rgba(255,255,255,0.08)");
    horizontal.addColorStop(0.46, "rgba(255,255,255,0.18)");
    horizontal.addColorStop(0.5, "rgba(255,255,255,0.88)");
    horizontal.addColorStop(0.54, "rgba(255,255,255,0.18)");
    horizontal.addColorStop(0.72, "rgba(255,255,255,0.08)");
    horizontal.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = horizontal; ctx.fillRect(0, 0, 96, 300);
    rect(ctx, "rgba(255,251,218,0.30)", 46, 0, 4, 300);
    ctx.globalCompositeOperation = "destination-in";
    const vertical = ctx.createLinearGradient(0, 0, 0, 300);
    vertical.addColorStop(0, "rgba(255,255,255,0)");
    vertical.addColorStop(0.55, "rgba(255,255,255,0.24)");
    vertical.addColorStop(1, "rgba(255,255,255,0.9)");
    ctx.fillStyle = vertical; ctx.fillRect(0, 0, 96, 300);
    ctx.globalCompositeOperation = "source-over";
  });
  for (let frame = 0; frame < 2; frame++) {
    make(scene, `campfire_${frame}`, 24, 26, (ctx) => {
      rect(ctx, "rgba(18,29,30,0.35)", 2, 21, 20, 3);
      rect(ctx, "#465454", 2, 18, 5, 4); rect(ctx, "#667065", 3, 18, 4, 2);
      rect(ctx, "#465454", 17, 18, 5, 4); rect(ctx, "#667065", 17, 18, 4, 2);
      rect(ctx, "#493d35", 6, 19, 13, 3); rect(ctx, "#806044", 5, 17, 13, 3);
      rect(ctx, "#a4493f", 7, 12 + frame, 11, 7 - frame);
      rect(ctx, "#e8884c", 8, 7 + frame * 2, 8, 11 - frame * 2);
      rect(ctx, "#f4c566", 10, 9, 5, 8); rect(ctx, "#fff0a5", 11, 12, 3, 5);
      rect(ctx, "#f4c566", 13, 5 + frame * 2, 2, 4);
      if (frame) rect(ctx, "#fff5bd", 9, 10, 2, 3);
    });
  }
}

function createEnvironmentArt(scene: Phaser.Scene): void {
  const edgeColors: Record<BiomeId, string> = {
    haven: "#56785b", forest: "#315c4c", marsh: "#416e68", ember: "#765e50", ruins: "#60686a",
  };
  const directions = ["north", "south", "west", "east"] as const;
  for (const biome of Object.keys(edgeColors) as BiomeId[]) {
    for (const side of directions) {
      for (let variant = 0; variant < 4; variant++) {
        make(scene, `edge_${biome}_${side}_${variant}`, 16, 16, (ctx) => {
          for (let i = 0; i < 16; i++) {
            const depth = 1 + Math.floor(hash(i + variant * 13, variant + side.length * 7) * 4);
            const length = hash(i, variant + 81) > 0.91 ? Math.max(0, depth - 2) : depth;
            if (side === "north") rect(ctx, edgeColors[biome], i, 0, 1, length);
            if (side === "south") rect(ctx, edgeColors[biome], i, 16 - length, 1, length);
            if (side === "west") rect(ctx, edgeColors[biome], 0, i, length, 1);
            if (side === "east") rect(ctx, edgeColors[biome], 16 - length, i, length, 1);
          }
        });
      }
    }
  }
  for (const side of directions) {
    for (let variant = 0; variant < 4; variant++) {
      make(scene, `shore_${side}_${variant}`, 16, 16, (ctx) => {
        for (let i = 0; i < 16; i++) {
          const depth = 1 + Math.floor(hash(i + variant * 5, side.length + 41) * 3);
          const color = i % 4 === variant ? "#afaa7d" : "#718b70";
          if (side === "north") {
            rect(ctx, color, i, 0, 1, depth); rect(ctx, "#619a9b", i, depth, 1, 1);
          } else if (side === "south") {
            rect(ctx, color, i, 16 - depth, 1, depth); rect(ctx, "#619a9b", i, 15 - depth, 1, 1);
          } else if (side === "west") {
            rect(ctx, color, 0, i, depth, 1); rect(ctx, "#619a9b", depth, i, 1, 1);
          } else {
            rect(ctx, color, 16 - depth, i, depth, 1); rect(ctx, "#619a9b", 15 - depth, i, 1, 1);
          }
        }
      });
    }
  }
  for (let frame = 0; frame < 2; frame++) {
    make(scene, `water_glint_${frame}`, 16, 16, (ctx) => {
      rect(ctx, "rgba(142,195,187,0.65)", 2 + frame * 3, 4, 5, 1);
      rect(ctx, "rgba(95,151,153,0.60)", 7 - frame * 2, 11, 6, 1);
      rect(ctx, "rgba(207,220,185,0.55)", 3 + frame * 3, 3, 2, 1);
    });
  }

  const treePalettes = [
    ["#142f32", "#275446", "#43765a", "#7c9b66"],
    ["#172f35", "#304c46", "#506d53", "#91a773"],
    ["#1b3435", "#355e50", "#5d8060", "#a0b576"],
  ];
  for (let variant = 0; variant < 3; variant++) {
    make(scene, `tree_${variant}`, 42, 56, (ctx) => {
      const [dark, mid, light, tip] = treePalettes[variant];
      rect(ctx, "rgba(11,26,29,0.24)", 9, 50, 26, 4);
      rect(ctx, "#263b38", 18, 31, 8, 21);
      rect(ctx, variant === 1 ? "#6d6250" : "#554d3f", 20, 30, 5, 21);
      rect(ctx, "#77634b", 22, 34, 2, 13);
      rect(ctx, "#263b38", 14, 49, 7, 3); rect(ctx, "#263b38", 25, 48, 7, 4);
      const shift = variant === 1 ? 2 : 0;
      const bands: Array<[number, number, number, number]> = [
        [16 + shift, 2, 11, 3], [10 + shift, 5, 24, 4], [6, 9, 31, 6],
        [3, 15, 36, 8], [2, 23, 38, 7], [5, 30, 31, 6], [10, 36, 21, 4],
      ];
      for (const [x, y, w, h] of bands) rect(ctx, dark, x, y, w, h);
      for (let y = 6; y < 38; y += 2) {
        for (let x = 4; x < 39; x += 2) {
          const dx = (x - 21) / (variant === 1 ? 16 : 19), dy = (y - 22) / 18;
          if (dx * dx + dy * dy > 0.92) continue;
          const h = hash(x + variant * 41, y + 19);
          const upperLight = dy < -0.12 && dx < 0.42;
          const color = upperLight && h > 0.94 ? tip : upperLight && h > 0.30 ? light : dy > 0.28 && h < 0.15 ? dark : mid;
          rect(ctx, color, x, y, h > 0.94 ? 3 : 2, 2);
        }
      }
      rect(ctx, light, 7, 18, 4, 3); rect(ctx, tip, 12 + shift, 8, 5, 3);
      if (variant === 2) {
        rect(ctx, "#8fa67a", 5, 28, 2, 7); rect(ctx, "#8fa67a", 35, 25, 2, 9);
        rect(ctx, "#b4c28d", 6, 34, 1, 3); rect(ctx, "#b4c28d", 36, 33, 1, 3);
      }
    });
  }

  for (let variant = 0; variant < 3; variant++) {
    make(scene, `rock_${variant}`, 24, 18, (ctx) => {
      rect(ctx, "rgba(13,29,32,0.26)", 3, 14, 19, 3);
      rect(ctx, "#2b3c43", 3, 8, 18, 7); rect(ctx, "#2b3c43", 7, 4, 12, 12);
      rect(ctx, variant === 2 ? "#6f6761" : "#52625f", 5, 7, 15, 6);
      rect(ctx, variant === 2 ? "#918073" : "#718078", 8, 4, 9, 6);
      rect(ctx, "#899087", 9, 5, 4, 2); rect(ctx, "#35464b", 12, 9, 2, 5);
      if (variant === 1) { rect(ctx, "#6e8b63", 5, 6, 6, 2); rect(ctx, "#8da174", 7, 5, 3, 1); }
    });
    make(scene, `deadtree_${variant}`, 36, 50, (ctx) => {
      rect(ctx, "rgba(20,25,29,0.24)", 7, 46, 24, 3);
      rect(ctx, "#342f35", 16, 19, 8, 28); rect(ctx, "#59464a", 18, 16, 5, 30);
      rect(ctx, "#342f35", 7, 16, 11, 4); rect(ctx, "#59464a", 9, 12, 4, 7);
      rect(ctx, "#59464a", 5, 8, 4, 7); rect(ctx, "#342f35", 22, 10, 10, 4);
      rect(ctx, "#59464a", 28, 5, 4, 8); rect(ctx, "#342f35", 12, 45, 7, 3);
      rect(ctx, "#d78b59", 20, 27, 2, 6); rect(ctx, "#e9aa6d", 21, 28, 1, 3);
      if (variant) { rect(ctx, "#6f554d", 14, 24, 3, 11); rect(ctx, "#b47659", 14, 24, 3, 2); }
    });
  }

  const grassColors: Record<BiomeId, [string, string, string]> = {
    haven: ["#315d48", "#8ea76b", "#e9db9a"], forest: ["#1e493e", "#56815a", "#93aa6c"],
    marsh: ["#294f4d", "#6f9780", "#a5c6a1"], ember: ["#53483e", "#aa8055", "#d2a368"],
    ruins: ["#465554", "#7a8675", "#b8acbf"],
  };
  for (const biome of Object.keys(grassColors) as BiomeId[]) {
    make(scene, `grass_${biome}`, 14, 14, (ctx) => {
      const [dark, light, tip] = grassColors[biome];
      rect(ctx, dark, 6, 7, 2, 6); rect(ctx, dark, 3, 8, 3, 2); rect(ctx, light, 8, 5, 2, 7);
      rect(ctx, light, 10, 4, 2, 5); rect(ctx, light, 2, 5, 2, 5);
      if (biome === "haven" || biome === "ruins") { rect(ctx, tip, 2, 4, 3, 2); rect(ctx, tip, 10, 3, 2, 2); }
      if (biome === "ember") rect(ctx, tip, 9, 4, 1, 2);
      if (biome === "marsh") { rect(ctx, tip, 10, 3, 2, 2); rect(ctx, dark, 1, 12, 12, 1); }
    });
  }
}
