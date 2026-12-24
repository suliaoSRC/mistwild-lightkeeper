import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowRight, BookOpen, Compass, Gem, Heart, House, Map as MapIcon,
  Moon, Pause, Play, RotateCcw, Shield, Sparkles, Sun, Swords, Volume2, VolumeX, Wind, X,
} from "lucide-react";
import { gameCommand, startGame, stopGame } from "@/game/boot";
import { BEACONS, RUINS, UPGRADES, WORLD_CENTER, type UpgradeId } from "@/game/config";
import { emptyUI, type UIState } from "@/game/types";

function send(action: string, payload?: string) { gameCommand(action, payload); }
function minutes(seconds: number) {
  const min = Math.floor(seconds / 60);
  return `${min}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}

function WorldMap({ ui, large = false }: { ui: UIState; large?: boolean }) {
  const size = 600;
  const pos = (x: number, y: number) => ({ x: x / ui.worldSize * size, y: y / ui.worldSize * size });
  const center = pos(WORLD_CENTER, WORLD_CENTER);
  const ruins = pos(RUINS.x, RUINS.y);
  const player = pos(ui.playerX, ui.playerY);
  return (
    <svg className={large ? "world-map large" : "world-map"} viewBox="0 0 600 600" role="img" aria-label="雾野世界地图">
      <defs>
        <radialGradient id={large ? "sea-large" : "sea-mini"}>
          <stop offset="0%" stopColor="#294d53" /><stop offset="100%" stopColor="#132c38" />
        </radialGradient>
        <pattern id={large ? "grid-large" : "grid-mini"} width="30" height="30" patternUnits="userSpaceOnUse">
          <path d="M30 0H0V30" fill="none" stroke="#92b39b" strokeOpacity=".06" />
        </pattern>
      </defs>
      <rect width="600" height="600" rx="12" fill={`url(#${large ? "sea-large" : "sea-mini"})`} />
      <rect width="600" height="600" rx="12" fill={`url(#${large ? "grid-large" : "grid-mini"})`} />
      {large && <g className="map-compass" transform="translate(542 51)" strokeWidth="1.5">
        <circle r="20" /><path d="M0-27V27M-27 0H27M0-17 5 0 0 17-5 0Z" /><path d="M0-17 5 0H0Z" fill="#e5d79d" stroke="none" />
        <text y="-29" textAnchor="middle" fill="#ddd6aa" stroke="none" fontSize="11">北</text>
      </g>}
      <path d="M36 251Q28 92 171 42T402 64Q552 76 562 236T523 478Q446 574 291 554T77 494Q27 395 36 251Z" fill="#3e6557" stroke="#709275" strokeWidth="3" />
      <path d="M63 167Q109 56 248 71L300 178 221 315 66 310Q42 227 63 167Z" fill="#315849" />
      <path d="M303 74Q483 40 541 194L497 342 356 310 300 178Z" fill="#426e68" />
      <path d="M356 310 510 333 526 478Q445 561 308 536L281 409Z" fill="#79614f" />
      <path d="M62 323 219 324 281 409 257 537Q109 531 63 431Z" fill="#626b68" />
      <g fill="none" stroke="#d2bd85" strokeWidth={large ? 5 : 4} strokeOpacity=".55" strokeDasharray="3 7">
        {ui.beacons.map((b) => { const p = pos(b.x, b.y); return <line key={b.id} x1={center.x} y1={center.y} x2={p.x} y2={p.y} />; })}
        <line x1={center.x} y1={center.y} x2={ruins.x} y2={ruins.y} />
      </g>
      {large && <g textAnchor="middle">
        <text className="map-region-label" x="105" y="276">低语森林</text>
        <text className="map-region-label" x="448" y="335">镜沼湿地</text>
        <text className="map-region-label" x="433" y="420">余烬荒原</text>
        <text className="map-region-label" x="155" y="407">无名遗迹</text>
        <text className="map-region-label" x="300" y="353">拾光者营地</text>
      </g>}
      <g transform={`translate(${center.x} ${center.y})`}>
        <circle r="28" fill="#f3d581" opacity=".08" /><circle r="13" fill="#172e34" stroke="#f3d581" />
        <path d="M-6 3V-5L0-10 6-5V3ZM-2 3V-2H2V3" fill="#f3d581" />
      </g>
      <g transform={`translate(${ruins.x} ${ruins.y})`} opacity=".85">
        <path d="M-9 7V-7L0-14 9-7V7M-4 7V-3H4V7" fill="none" stroke="#d0bad0" strokeWidth="3" />
        {large && <text y="30" textAnchor="middle" fill="#d2d6c2" fontSize="14">无名遗迹</text>}
      </g>
      {ui.beacons.map((b) => {
        const p = pos(b.x, b.y);
        return <g key={b.id} transform={`translate(${p.x} ${p.y})`}>
          {b.restored && <circle r="30" fill={b.color} opacity=".15" className="map-light" />}
          <circle r="15" fill="#172c33" stroke={b.color} strokeWidth="2" />
          <path d="M-5 6V-7H5V6M-8-7H8L5-12H-5ZM-2-3H2V1H-2Z" fill={b.restored ? b.color : "#71827a"} />
          {large && <>
            <text y="34" textAnchor="middle" fill="#f0e7c9" fontSize="16" fontWeight="600">{b.name}</text>
            <text y="52" textAnchor="middle" fill={b.color} fontSize="12">{b.restored ? "灯火已明 · 可旅行" : b.guardianDefeated ? "光芯已取得" : "守卫尚未击败"}</text>
          </>}
        </g>;
      })}
      {ui.mode !== "title" && <g transform={`translate(${player.x} ${player.y})`} className="map-player">
        <circle r={large ? 13 : 10} fill="#fff2b2" opacity=".18" />
        <path d="M0-7 6 6 0 3-6 6Z" fill="#fff7d4" stroke="#293d42" strokeWidth="2" />
      </g>}
      <path d="M36 251Q28 92 171 42T402 64Q552 76 562 236T523 478Q446 574 291 554T77 494Q27 395 36 251Z" fill="none" stroke="#d1d8b1" strokeOpacity=".18" strokeWidth="8" />
      {large && <path d="M36 251Q28 92 171 42T402 64Q552 76 562 236T523 478Q446 574 291 554T77 494Q27 395 36 251Z" transform="translate(300 300) scale(.95) translate(-300 -300)" fill="none" stroke="#d1d8b1" strokeOpacity=".13" strokeWidth="2" strokeDasharray="2 7" />}
    </svg>
  );
}

function IconButton({ label, children, action, active = false }: { label: string; children: React.ReactNode; action: () => void; active?: boolean }) {
  return <button className={`icon-button ${active ? "active" : ""}`} aria-label={label} title={label} onClick={action}>{children}</button>;
}

function TitleScreen({ ui, onStart }: { ui: UIState; onStart: () => void }) {
  return <section className="title-screen screen-layer" aria-label="雾野拾光标题界面">
    <div className="title-topline"><span><Sparkles size={13} /> 原创像素开放世界</span><span>一段可以走完的小小冒险</span></div>
    <div className="title-content">
      <div className="eyebrow"><span /> MISTWILD · LIGHTKEEPER</div>
      <h1>雾野<span>拾光</span></h1>
      <p className="title-motto">雾吞没了路，<br />但灯还记得归途。</p>
      <p className="title-description">穿越森林、湿地与荒原，以任意顺序寻回三枚光芯。<br className="desktop-only" />弹反飞刺，收集微光，让失散的世界重新连成一片。</p>
      <div className="title-actions">
        {ui.hasSave && <button className="button primary" onClick={() => send("continue")}><Play size={17} fill="currentColor" />继续旅程<span>从上次灯火旁出发</span></button>}
        <button className={`button ${ui.hasSave ? "secondary" : "primary"}`} onClick={onStart}><Compass size={19} />{ui.hasSave ? "新的旅程" : "启程"}<ArrowRight size={18} /></button>
      </div>
      <div className="title-settings">
        <button onClick={() => send("mute")}>{ui.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}{ui.muted ? "开启声音" : "声音已开启"}</button>
        <button onClick={() => send("motion")}><Wind size={15} />{ui.reducedMotion ? "标准动态效果" : "减弱动态效果"}</button>
      </div>
    </div>
    <aside className="field-note">
      <div className="note-heading"><BookOpen size={16} /><span>拾光者手记</span><em>01 / 03</em></div>
      <p>“不必先照亮整片世界。<br />先找到下一盏灯。”</p>
      <div className="note-route">{BEACONS.map((b, i) => <div key={b.id}><i style={{ background: b.cssColor }} /><span>0{i + 1}</span><strong>{b.name}</strong></div>)}</div>
      <small>无固定路线 · 每次点灯都能选择祝福</small>
    </aside>
    <footer className="title-footer">
      <span><kbd>WASD</kbd> 移动</span><span><kbd>J</kbd> / <kbd>鼠标左键</kbd> 挥剑与弹反</span><span><kbd>SPACE</kbd> 无敌冲刺</span><span><kbd>E</kbd> 交互</span>
    </footer>
  </section>;
}

function HUD({ ui }: { ui: UIState }) {
  return <>
    <div className="hud-top">
      <div className="status-panel cut-corners">
        <div className="mini-brand"><span className="brand-rune">✦</span> 雾野拾光 <em>拾光者</em></div>
        <div className="hearts" aria-label={`生命 ${ui.hp}/${ui.maxHp}`}>
          {Array.from({ length: ui.maxHp }, (_, i) => <Heart key={i} size={19} fill={i < ui.hp ? "currentColor" : "transparent"} className={i < ui.hp ? "heart-full" : "heart-empty"} />)}
        </div>
        <div className="stamina-row"><span>疾行</span><div className="stamina-slots">{Array.from({ length: ui.maxStamina }, (_, i) => <i key={i}><b style={{ width: `${Math.max(0, Math.min(1, ui.stamina - i)) * 100}%` }} /></i>)}</div></div>
      </div>
      <div className="world-clock cut-corners"><Compass size={17} /><strong>{ui.region}</strong><span className="clock-separator" />{ui.isNight ? <Moon size={14} /> : <Sun size={14} />}<span>{ui.timeLabel}</span></div>
      <div className="hud-tools">
        <div className="shard-counter" title="光屑：采集、战斗与弹反的收获"><Gem size={16} /><strong>{ui.shards}</strong><span>光屑</span></div>
        <IconButton label="世界地图（M）" action={() => send("map")}><MapIcon size={19} /></IconButton>
        <IconButton label={ui.muted ? "开启声音" : "静音"} action={() => send("mute")} active={ui.muted}>{ui.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</IconButton>
        <IconButton label="暂停（Esc）" action={() => send("pause")}><Pause size={18} /></IconButton>
      </div>
    </div>
    <aside className="quest-panel">
      <div className="quest-label"><span /> 此行所向 <em>{ui.restoredCount} / 3</em></div>
      <p>{ui.objective}</p>
      {ui.objectiveDistance > 0 && <small><Compass size={12} /> 约 {ui.objectiveDistance} 米 · 可自由选择路线</small>}
      <div className="beacon-pips">{ui.beacons.map((b) => <i key={b.id} className={b.restored ? "lit" : b.guardianDefeated ? "ready" : ""} style={{ "--beacon": b.color } as React.CSSProperties} title={b.name} />)}</div>
    </aside>
    {ui.bossMaxHp > 0 && <div className="boss-hud">
      <div><span>灯塔守卫</span><strong>{ui.bossName}</strong><span>{ui.bossHp} / {ui.bossMaxHp}</span></div>
      <div className="boss-track"><i style={{ width: `${ui.bossHp / ui.bossMaxHp * 100}%` }} /></div>
      <small>剑刃可以弹反飞刺 · 冲刺可穿过攻击</small>
    </div>}
    {ui.toast && <div className="toast" key={ui.toastId} role="status"><Sparkles size={15} />{ui.toast}</div>}
    {ui.prompt && <button className="interaction-prompt" onClick={() => send("interact")}><kbd>E</kbd><span>{ui.prompt}</span><ArrowRight size={15} /></button>}
    <div className="game-controls"><span><kbd>WASD</kbd> 移动</span><span><kbd>J</kbd> 挥剑 / 弹反</span><span><kbd>SPACE</kbd> 冲刺</span><span><kbd>M</kbd> 地图</span></div>
    <button className="mini-map cut-corners" onClick={() => send("map")} aria-label="展开世界地图"><WorldMap ui={ui} /><span><MapIcon size={12} /> 世界地图 <kbd>M</kbd></span></button>
  </>;
}

function MapScreen({ ui }: { ui: UIState }) {
  return <section className="modal-screen map-screen screen-layer" aria-label="世界地图">
    <div className="map-modal cut-corners">
      <header><div><span className="eyebrow">THE MISTWILD ATLAS</span><h2>雾野全图</h2></div><IconButton label="关闭地图" action={() => send("closeMap")}><X size={21} /></IconButton></header>
      <div className="map-layout">
        <div className="map-large-wrap"><WorldMap ui={ui} large /><div className="map-legend"><span><i className="legend-player" />你的位置</span><span><i className="legend-light" />已点亮</span><span><i className="legend-dark" />待寻回</span></div></div>
        <aside className="beacon-list"><div className="list-caption">旅途进度 <strong>{ui.restoredCount} / 3</strong></div>
          <div className="camp-row"><House size={18} /><div><strong>拾光者营地</strong><span>世界中央 · 永远安全</span></div></div>
          {ui.beacons.map((b) => <div className={`beacon-card ${b.restored ? "restored" : ""}`} key={b.id} style={{ "--beacon": b.color } as React.CSSProperties}>
            <i className="beacon-marker" /><div><strong>{b.name}</strong><span>{b.restored ? "灯火已明 · 安全区生效" : b.guardianDefeated ? "光芯已取得 · 前往点亮" : "守卫仍在等待"}</span></div>
            {b.restored ? <button onClick={() => send("travel", b.id)}>旅行<ArrowRight size={13} /></button> : <Compass size={17} />}
          </div>)}
          <p className="travel-tip"><Sparkles size={14} />点亮灯塔后，可在地图中瞬间返回。夜晚危险，但光屑掉落翻倍。</p>
        </aside>
      </div>
      <footer><span><kbd>M</kbd> / <kbd>ESC</kbd> 收起地图</span><span>土路保证主线通行，支路藏着额外的故事与资源。</span></footer>
    </div>
  </section>;
}

function PauseScreen({ ui }: { ui: UIState }) {
  return <section className="modal-screen screen-layer"><div className="pause-modal cut-corners">
    <span className="eyebrow">TAKE A BREATH</span><h2>旅途暂停</h2><p>雾在原地等你，不必着急。</p>
    <div className="pause-progress"><span>已点亮灯塔</span><strong>{ui.restoredCount}<small> / 3</small></strong></div>
    <button className="button primary" onClick={() => send("resume")}><Play size={17} fill="currentColor" />继续旅程<kbd>ESC</kbd></button>
    <div className="settings-block"><span>旅途设置</span>
      <button onClick={() => send("mute")}>{ui.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}<div><strong>音乐与音效</strong><small>自适应旋律与战斗反馈</small></div><b>{ui.muted ? "关" : "开"}</b></button>
      <button onClick={() => send("motion")}><Wind size={18} /><div><strong>减弱动态效果</strong><small>减少镜头震动、闪光与粒子</small></div><b>{ui.reducedMotion ? "开" : "关"}</b></button>
    </div>
    <button className="button secondary" onClick={() => send("title")}><House size={17} />保存并返回标题</button>
    <small className="autosave-note"><Shield size={12} /> 探索中每 6 秒自动保存</small>
  </div></section>;
}

function DialogScreen({ ui }: { ui: UIState }) {
  return <section className="dialog-layer screen-layer" aria-label={ui.dialogTitle}>
    <div className="dialog-box cut-corners">
      <div className="speaker-rune">{ui.dialogTitle === "灯芯婆婆" ? "灯" : ui.dialogTitle === "无名遗迹" ? "碑" : ui.dialogTitle === "路牌" ? "路" : "光"}</div>
      <div className="dialog-content"><h3>{ui.dialogTitle}</h3><p>{ui.dialogText}</p></div>
      <button onClick={() => send("closeDialog")}>继续 <kbd>ENTER</kbd><ArrowRight size={16} /></button>
    </div>
  </section>;
}

function BlessingScreen({ ui }: { ui: UIState }) {
  return <section className="modal-screen blessing-screen screen-layer"><div className="blessing-modal">
    <div className="blessing-icon"><Sparkles size={29} /></div><span className="eyebrow">A LIGHT TO CARRY</span>
    <h2>第 {ui.restoredCount} 盏灯，亮了。</h2><p>光芯回应了你的旅途。选择一份祝福，带往下一处黑暗。</p>
    <div className="blessing-options">{(Object.keys(UPGRADES) as UpgradeId[]).map((id, i) => {
      const item = UPGRADES[id]; const owned = ui.upgrades.includes(id);
      return <button key={id} className={`blessing-card blessing-${id}`} disabled={owned} onClick={() => send("upgrade", id)}>
        <span className="blessing-number">0{i + 1}</span><div className="blessing-symbol">{id === "blade" ? <Swords size={35} /> : id === "dash" ? <Wind size={35} /> : <Heart size={35} />}</div>
        <h3>{item.name}</h3><strong>{id === "blade" ? "攻击强化" : id === "dash" ? "疾行强化" : "生命强化"}</strong><p>{item.description}</p>
        <span className="choose-label">{owned ? "已铭刻这份祝福" : <>接受祝福 <ArrowRight size={16} /></>}</span>
      </button>;
    })}</div><small>每份祝福只能选择一次 · 选择后立即保存</small>
  </div></section>;
}

function GameOverScreen({ ui }: { ui: UIState }) {
  return <section className="modal-screen ending-screen failure screen-layer"><div className="ending-modal">
    <span className="ending-rune"><Moon size={31} /></span><span className="eyebrow">THE LIGHT REMAINS</span><h2>雾还没散。</h2>
    <p>倒下不是旅途的终点。<br />最近一次点亮的灯塔，会替你留住归路。</p>
    <div className="ending-stats"><div><strong>{ui.restoredCount} / 3</strong><span>已点亮</span></div><div><strong>{minutes(ui.elapsed)}</strong><span>旅途时间</span></div><div><strong>{Math.max(0, ui.shards - Math.min(3, ui.shards))}</strong><span>苏醒后光屑</span></div></div>
    <button className="button primary" onClick={() => send("respawn")}><Sparkles size={18} />在灯火旁醒来<ArrowRight size={17} /></button>
    <button className="button secondary" onClick={() => send("title")}><House size={16} />返回标题</button><small>苏醒会损失至多 3 枚光屑，不会失去灯塔进度。</small>
  </div></section>;
}

function VictoryScreen({ ui, onStart }: { ui: UIState; onStart: () => void }) {
  return <section className="modal-screen ending-screen victory screen-layer"><div className="ending-modal">
    <span className="ending-rune"><Sun size={36} /></span><span className="eyebrow">THE WAY HOME</span><h2>灯火，连成了路。</h2>
    <p>雾并没有消失。只是今晚，每个归来的人都能看见方向。<br />而远方，仍有许多没有被地图记住的小路。</p>
    <div className="victory-beacons">{ui.beacons.map((b) => <span key={b.id} style={{ "--beacon": b.color } as React.CSSProperties}><i /><strong>{b.shortName}</strong><small>已点亮</small></span>)}</div>
    <div className="ending-stats"><div><strong>{minutes(ui.elapsed)}</strong><span>完成旅途</span></div><div><strong>{ui.kills}</strong><span>驱散雾灵</span></div><div><strong>{ui.deaths}</strong><span>重新醒来</span></div></div>
    <div className="ending-blessings">{ui.upgrades.map((id) => <span key={id}><Sparkles size={12} />{UPGRADES[id].name}</span>)}</div>
    <button className="button primary" onClick={() => send("roam")}><Compass size={18} />继续漫游这片世界<ArrowRight size={17} /></button>
    <button className="button secondary" onClick={onStart}><RotateCcw size={16} />以新的祝福顺序再走一次</button>
    <button className="text-button" onClick={() => send("title")}>返回标题</button>
  </div></section>;
}

function TouchControls() {
  const [stick, setStick] = useState({ x: 0, y: 0 });
  const active = useRef(false);
  const update = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - rect.left - rect.width / 2, dy = e.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(dx, dy), max = rect.width * 0.29, scale = Math.min(1, max / (length || 1));
    const x = dx * scale / max, y = dy * scale / max;
    setStick({ x: x * max, y: y * max }); send("move", `${x},${y}`);
  };
  const release = () => { active.current = false; setStick({ x: 0, y: 0 }); send("moveEnd"); };
  return <div className="touch-controls">
    <div className="joystick" aria-label="移动摇杆" onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); active.current = true; update(e); }}
      onPointerMove={(e) => { if (active.current) { e.preventDefault(); update(e); } }} onPointerUp={release} onPointerCancel={release}>
      <span className="joystick-arrows">⌃</span><i style={{ transform: `translate(${stick.x}px, ${stick.y}px)` }} />
    </div>
    <div className="touch-actions"><button className="touch-interact" onClick={() => send("interact")} aria-label="交互"><Sparkles size={21} /><span>交互</span></button>
      <button className="touch-dash" onClick={() => send("dash")} aria-label="冲刺"><Wind size={23} /><span>冲刺</span></button>
      <button className="touch-attack" onClick={() => send("attack")} aria-label="挥剑"><Swords size={30} /><span>挥剑</span></button>
    </div>
  </div>;
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ui, setUI] = useState<UIState>(emptyUI);
  const [confirmNew, setConfirmNew] = useState(false);
  useEffect(() => {
    const onUI = (event: Event) => setUI((event as CustomEvent<UIState>).detail);
    window.addEventListener("mistwild-ui", onUI);
    const canvas = canvasRef.current;
    if (canvas) startGame(canvas);
    return () => { window.removeEventListener("mistwild-ui", onUI); stopGame(); };
  }, []);
  const requestStart = () => { if (ui.hasSave) setConfirmNew(true); else send("start"); };
  return <main id="game-root" className={ui.reducedMotion ? "reduced-motion" : ""} data-mode={ui.mode}>
    <canvas id="game-canvas" ref={canvasRef} aria-label="雾野拾光游戏画面" />
    <div id="ui-overlay">
      {ui.mode === "title" && <TitleScreen ui={ui} onStart={requestStart} />}
      {["playing", "map", "paused", "dialog"].includes(ui.mode) && <HUD ui={ui} />}
      {ui.mode === "map" && <MapScreen ui={ui} />}
      {ui.mode === "paused" && <PauseScreen ui={ui} />}
      {ui.mode === "dialog" && <DialogScreen ui={ui} />}
      {ui.mode === "blessing" && <BlessingScreen ui={ui} />}
      {ui.mode === "gameover" && <GameOverScreen ui={ui} />}
      {ui.mode === "victory" && <VictoryScreen ui={ui} onStart={requestStart} />}
      {ui.mode === "playing" && <TouchControls />}
      {confirmNew && <section className="modal-screen confirm-screen screen-layer" role="dialog" aria-modal="true" aria-label="开始新的旅程"><div className="confirm-modal cut-corners">
        <Compass size={28} /><h2>重新启程？</h2><p>新的旅程会覆盖当前探索存档。已经点亮的光，将从第一盏重新开始。</p>
        <button className="button primary" onClick={() => { setConfirmNew(false); send("start"); }}>确认重新启程<ArrowRight size={17} /></button>
        <button className="button secondary" onClick={() => setConfirmNew(false)}>保留当前旅程</button>
      </div></section>}
    </div>
  </main>;
}
