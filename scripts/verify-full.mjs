import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, mkdirSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const DIST = join(ROOT, "dist");
const SHOTS = join(ROOT, "verification-shots");
mkdirSync(SHOTS, { recursive: true });
assert.ok(existsSync(join(DIST, "index.html")), "Build dist before running full playtest");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const server = createServer(async (req, res) => {
  try {
    const raw = req.url.split("?")[0];
    const pathname = raw === "/" ? "/index.html" : raw;
    const file = resolve(DIST, "." + decodeURIComponent(pathname));
    if (file !== DIST && !file.startsWith(DIST + sep)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const port = server.address().port;
let browser;
const errors = [];
const checks = [];
const check = (name, condition) => { assert.ok(condition, name); checks.push(name); console.log("PASS", name); };

try {
  const localEdge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const executablePath = process.env.CHROMIUM_PATH || (existsSync(localEdge) ? localEdge : undefined);
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("response", (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const url = `http://127.0.0.1:${port}/?test=1`;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__GAME_READY__ && window.__mistwildTest, { timeout: 15000 });
  const state = () => page.evaluate(() => window.__mistwildTest.snapshot());
  const hook = (name, ...args) => page.evaluate(({ name, args }) => window.__mistwildTest[name](...args), { name, args });
  const waitMode = (mode) => page.waitForFunction((wanted) => window.__mistwildTest?.snapshot().mode === wanted, mode);
  const shot = async (name, settle = 180) => { if (settle > 0) await page.waitForTimeout(settle); await page.screenshot({ path: join(SHOTS, name) }); };
  const delta = async (key) => {
    const before = await state();
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(({ key, before }) => {
        const current = window.__mistwildTest?.snapshot();
        if (!current) return false;
        const dx = current.x - before.x, dy = current.y - before.y;
        if (key === "KeyW") return dy < -12;
        if (key === "KeyS") return dy > 12;
        if (key === "KeyA") return dx < -12;
        return dx > 12;
      }, { key, before }, { timeout: 4000 });
    } finally {
      await page.keyboard.up(key);
    }
    await page.waitForTimeout(60);
    const after = await state(); return { dx: after.x - before.x, dy: after.y - before.y };
  };

  check("标题界面显示", await page.locator(".title-screen").isVisible());
  await shot("01-title.png");
  await page.keyboard.press("Space"); await waitMode("playing"); await page.waitForTimeout(400);
  check("Space 进入可操作状态", (await state()).mode === "playing");
  check("W 向上", (await delta("KeyW")).dy < -10);
  check("S 向下", (await delta("KeyS")).dy > 10);
  check("A 向左", (await delta("KeyA")).dx < -10);
  check("D 向右", (await delta("KeyD")).dx > 10);
  const beforeDash = await state();
  await page.keyboard.down("KeyD"); await page.keyboard.press("Space"); await page.waitForTimeout(180); await page.keyboard.up("KeyD");
  const afterDash = await state();
  check("冲刺消耗体力并移动", afterDash.stamina < beforeDash.stamina && afterDash.x > beforeDash.x + 30);
  await page.keyboard.press("Escape"); await waitMode("paused");
  await page.locator(".settings-block button").nth(0).click();
  check("暂停页静音生效", (await state()).mode === "paused" && await page.locator(".settings-block button").nth(0).innerText().then((t) => t.includes("关")));
  await page.locator(".settings-block button").nth(1).click();
  check("减弱动态设置生效", await page.locator("#game-root.reduced-motion").count() === 1);
  await page.locator(".settings-block button").nth(0).click();
  await page.locator(".settings-block button").nth(1).click();
  await page.getByRole("button", { name: /继续旅程/ }).click(); await waitMode("playing");

  await hook("teleport", "camp"); await page.keyboard.press("KeyE"); await waitMode("dialog");
  check("NPC 对话可打开", (await page.locator(".dialog-content").innerText()).includes("灯芯婆婆"));
  await shot("01b-dialog.png");
  await page.keyboard.press("Enter"); await waitMode("playing");
  await hook("teleport", "plant"); await page.waitForTimeout(80);
  const beforePlant = await state(); await page.keyboard.press("KeyE"); await page.waitForTimeout(80);
  check("微光花采集获得两枚光屑", (await state()).shards === beforePlant.shards + 2);
  await hook("teleport", "shrine"); await page.keyboard.press("KeyE"); await waitMode("dialog");
  check("遗迹石碑可阅读", (await page.locator(".dialog-content").innerText()).includes("3 枚"));
  await page.getByRole("button", { name: /继续/ }).click(); await waitMode("playing");

  await hook("teleport", "guardian"); await page.waitForTimeout(120);
  const guardianBefore = await state();
  const guardianId = Object.keys(guardianBefore.guardianHP)[0];
  await page.mouse.move(640 + 90, 360); await page.keyboard.press("KeyJ"); await page.waitForTimeout(80);
  check("实际挥剑能伤害守卫", (await state()).guardianHP[guardianId] < guardianBefore.guardianHP[guardianId]);
  check("剑击可反弹敌方投射物", await hook("reflect") === true);
  await shot("02-early-exploration.png");
  await page.waitForFunction(() => window.__mistwildTest.snapshot().guardianTelegraphs > 0, null, { timeout: 6000 });
  check("守卫蓄力有可见预警", (await state()).guardianTelegraphs > 0);
  await shot("02b-guardian-warning.png", 0);

  const blessings = ["回响之刃", "不熄之心", "风之行囊"];
  const beaconIds = ["moss", "tide", "ember"];
  for (let i = 0; i < 3; i++) {
    const id = beaconIds[i];
    await hook("teleport", id); await hook("defeatGuardian", id); await page.waitForTimeout(90);
    check(`${id} 守卫奖励光芯`, (await state()).guardians.includes(id));
    await page.keyboard.press("KeyE"); await waitMode("blessing");
    check(`${id} 点亮后进入祝福`, (await state()).restored.includes(id));
    if (i === 0) await shot("03-blessing.png");
    await page.locator(".blessing-card").filter({ hasText: blessings[i] }).click();
    await waitMode(i === 2 ? "victory" : "playing");
    check(`${id} 祝福已生效`, (await state()).upgrades.length === i + 1);
    if (i === 0) {
      await shot("03b-lit-beacon.png");
      check("点亮后显示灯塔光束", (await state()).litBeams === 1);
      await page.keyboard.press("KeyM"); await waitMode("map");
      await shot("03c-world-map.png");
      check("地图区域标注与灯塔状态完整", await page.locator(".map-region-label").count() === 5 && await page.locator(".beacon-card.restored").count() === 1);
      await page.locator(".beacon-card.restored button").click(); await waitMode("playing");
      check("已点亮灯塔可快速旅行", (await state()).x < 1600);
    }
    if (i === 1) {
      await hook("teleport", "guardian"); await hook("setTime", 175); await hook("stress");
      check("夜间遮罩实际生效", (await state()).nightAlpha > 0.45 && (await state()).nightFillAlpha === 1);
      await page.waitForTimeout(850); await shot("04-busy-night-battle.png");
      const samples = [];
      for (let s = 0; s < 12; s++) { samples.push(await state()); await page.waitForTimeout(90); }
      const maxEnemies = Math.max(...samples.map((s) => s.enemies));
      const maxProjectiles = Math.max(...samples.map((s) => s.projectiles));
      const avgFps = samples.reduce((sum, s) => sum + (s.fps || 0), 0) / samples.length;
      console.log("BUSY_SCENE", JSON.stringify({ maxEnemies, maxProjectiles, averageReportedFps: avgFps.toFixed(1), chunks: samples.at(-1).chunks, renderer: "Canvas 2D / headless" }));
      check("繁忙场景实体数量受限", maxEnemies <= 34 && maxProjectiles <= 52);
      await hook("teleport", "camp"); await hook("setTime", 45);
      await hook("fail"); await waitMode("gameover"); await shot("05-game-over.png");
      await page.getByRole("button", { name: /在灯火旁醒来/ }).click(); await waitMode("playing");
      check("失败后保留进度并复活", (await state()).restored.length === 2 && (await state()).hp === (await state()).maxHp);
    }
  }
  check("三灯塔主线进入胜利", (await state()).mode === "victory");
  await shot("06-victory.png");
  await page.getByRole("button", { name: /继续漫游/ }).click(); await waitMode("playing");
  check("胜利后可以继续漫游", (await state()).mode === "playing");
  await page.keyboard.press("Escape"); await page.getByRole("button", { name: /保存并返回标题/ }).click(); await waitMode("title");
  await page.reload({ waitUntil: "networkidle" }); await page.waitForFunction(() => window.__GAME_READY__ && window.__mistwildTest);
  await page.getByRole("button", { name: /继续旅程/ }).click(); await waitMode("playing");
  check("刷新后恢复灯塔与祝福存档", (await state()).restored.length === 3 && (await state()).upgrades.length === 3);
  await page.keyboard.press("Escape"); await page.getByRole("button", { name: /保存并返回标题/ }).click(); await waitMode("title");
  await page.getByRole("button", { name: /新的旅程/ }).click();
  check("覆盖存档前有明确确认", await page.getByRole("dialog", { name: "开始新的旅程" }).isVisible());
  await page.getByRole("button", { name: "保留当前旅程" }).click();
  check("可取消新游戏", await page.getByRole("dialog", { name: "开始新的旅程" }).count() === 0);
  await page.getByRole("button", { name: /新的旅程/ }).click();
  await page.getByRole("button", { name: /确认重新启程/ }).click(); await waitMode("playing");
  check("确认新游戏后正确重置主线", (await state()).restored.length === 0 && (await state()).upgrades.length === 0);
  await page.setViewportSize({ width: 960, height: 600 }); await page.waitForTimeout(180);
  check("窗口缩放后画布仍有尺寸", await page.locator("#game-canvas").evaluate((canvas) => canvas.width > 0 && canvas.height > 0));

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const phone = await mobile.newPage();
  phone.on("console", (message) => { if (message.type() === "error") errors.push(`mobile: ${message.text()}`); });
  phone.on("pageerror", (error) => errors.push(`mobile: ${String(error)}`));
  await phone.goto(url, { waitUntil: "networkidle" });
  await phone.waitForFunction(() => window.__GAME_READY__ && window.__mistwildTest);
  await phone.getByRole("button", { name: "启程", exact: true }).tap();
  await phone.waitForFunction(() => window.__mistwildTest.snapshot().mode === "playing");
  const beforeTouch = await phone.evaluate(() => window.__gameProbe());
  const joystick = await phone.locator(".joystick").boundingBox();
  assert.ok(joystick, "Touch joystick visible");
  await phone.mouse.move(joystick.x + joystick.width / 2, joystick.y + joystick.height / 2);
  await phone.mouse.down(); await phone.mouse.move(joystick.x + joystick.width / 2 + 32, joystick.y + joystick.height / 2, { steps: 5 });
  await phone.waitForTimeout(400); await phone.mouse.up();
  const afterTouch = await phone.evaluate(() => window.__gameProbe());
  check("触屏摇杆实际移动角色", afterTouch.x > beforeTouch.x + 15);
  await phone.locator(".touch-attack").tap();
  await phone.locator(".touch-dash").tap();
  check("触屏冲刺按钮生效", (await phone.evaluate(() => window.__mistwildTest.snapshot())).stamina < 3);
  await phone.evaluate(() => window.__mistwildTest.teleport("camp"));
  await phone.locator(".touch-interact").tap();
  check("触屏交互按钮生效", (await phone.evaluate(() => window.__mistwildTest.snapshot())).mode === "dialog");
  await phone.locator(".dialog-box > button").tap();
  await phone.screenshot({ path: join(SHOTS, "07-mobile.png") });
  await phone.locator(".mini-map").tap();
  await phone.waitForFunction(() => window.__mistwildTest.snapshot().mode === "map");
  await phone.screenshot({ path: join(SHOTS, "08-mobile-map.png") });
  await phone.getByRole("button", { name: "关闭地图" }).tap();
  await phone.waitForFunction(() => window.__mistwildTest.snapshot().mode === "playing");
  check("手机地图可打开并关闭", await phone.locator(".map-modal").count() === 0);
  await phone.evaluate(() => { window.__mistwildTest.teleport("moss"); window.__mistwildTest.defeatGuardian("moss"); });
  await phone.locator(".touch-interact").tap();
  await phone.waitForFunction(() => window.__mistwildTest.snapshot().mode === "blessing");
  await phone.screenshot({ path: join(SHOTS, "09-mobile-blessing.png") });
  await phone.locator(".blessing-card").first().tap();
  await phone.waitForFunction(() => window.__mistwildTest.snapshot().mode === "playing");
  check("手机祝福界面可选择", (await phone.evaluate(() => window.__mistwildTest.snapshot())).upgrades.length === 1);
  await mobile.close();
  check("整个试玩无控制台或资源错误", errors.length === 0);
  console.log("FULL PLAYTEST OK", JSON.stringify({ checks: checks.length, errors }));
  await context.close();
} finally {
  if (browser) await browser.close();
  server.close();
}
