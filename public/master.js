"use strict";
/* ============ 九九マスター ============
   段ごとの ワールドを ①うた → ②あなうめ → ③ざこバトル → ④ボス の じゅんに すすむ。
   ・レベルが すすむのは「さいしょの 1回で 正解」したときだけ（あてずっぽう対策）
   ・1問ずつ「おぼえた」を 記録：絵なし・数えずに 1回で 正解できた日が 2日 → きんいろ
   ・まいにち ふくしゅう：まちがえた問題は つぎの日、できた問題は だんだん 間を あけて 出す
   声：VOICEVOX:ずんだもん                                                       */
(() => {
const { z, zSeq, preloadZ, confetti, showLv } = window.GZ;
const WORLDS = [2, 5, 3, 4, 6, 7, 8, 9, 1];
const BOSS = { 2: "🐉", 5: "🦖", 3: "🦑", 4: "🦂", 6: "🦈", 7: "🐙", 8: "🦁", 9: "🐲", 1: "🦍" };
const ZAKO = ["👾", "👻", "🦠", "🐛", "🦇", "🐌", "🦀", "🐞", "🐸", "🐤"];
const STEPS = [
  { k: "song", ic: "🎵", name: "うたで おぼえる", v: "m_s1" },
  { k: "fill", ic: "❓", name: "あなうめ", v: "m_s2" },
  { k: "zako", ic: "👾", name: "ざこバトル", v: "m_s3" },
  { k: "boss", ic: "👑", name: "ボスバトル", v: "m_s4" },
];
const GAP = [1, 1, 2, 4, 7, 14];          // ふくしゅうの 間（日）：箱の 番号ごと
const PRODUCTS = [...new Set([1,2,3,4,5,6,7,8,9].flatMap(a => [1,2,3,4,5,6,7,8,9].map(b => a * b)))];

/* ---------- 記録 ---------- */
S.m ||= { facts: {}, worlds: {}, open: [2], reviewDone: "" };
const M = S.m;
const today = () => {
  if (window.__today) return window.__today;          // テスト用
  const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const addDays = (ds, n) => { const d = new Date(ds + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const W = d => (M.worlds[d] ||= { song: 0, fill: 0, zako: 0, boss: 0 });
const F = k => (M.facts[k] ||= { d: [], box: 0, due: "", seen: 0 });
const key = (a, b) => `${a}x${b}`;
const mastered = k => (M.facts[k]?.d.length || 0) >= 2;
const goldCount = () => Object.keys(M.facts).filter(mastered).length;
// 思い出して こたえた 結果を 記録（ざこ・ボス・ふくしゅう だけ）
function record(a, b, ok){
  const f = F(key(a, b)), t = today(), was = mastered(key(a, b));
  f.seen = 1;
  if (ok) {
    if (!f.d.includes(t)) f.d.push(t);
    f.box = Math.min(f.box + 1, GAP.length - 1);
    f.due = addDays(t, GAP[f.box]);
  } else {
    f.box = 0; f.due = addDays(t, 1);
  }
  save();
  return !was && mastered(key(a, b));                   // いま きんいろに なった
}
function dueFacts(){
  const t = today();
  return Object.entries(M.facts).filter(([, f]) => f.seen && f.due && f.due <= t)
    .sort((x, y) => (x[1].due > y[1].due ? 1 : -1)).map(([k]) => k.split("x").map(Number));
}

/* ---------- 画面 ---------- */
const app = $("#app");
app.insertAdjacentHTML("beforeend", `
  <section class="screen" id="mHome">
    <div class="top"><button class="back" data-mgo="home">←</button><h2 class="mtitle">九九マスター</h2><div class="mlv" id="mLv"></div></div>
    <div class="mscroll" id="mList"></div>
  </section>
  <section class="screen" id="mStep">
    <div class="top"><button class="back" data-mgo="mHome">←</button><h2 class="mtitle" id="mStepTitle"></h2><div class="mlv" id="mStepInfo"></div></div>
    <div class="marea" id="mArea"></div>
    <div class="mq" id="mQ"><div class="c">&nbsp;</div><div class="f">&nbsp;</div></div>
    <div class="mans" id="mAns"></div>
  </section>
  <section class="screen" id="mHyou">
    <div class="top"><button class="back" data-mgo="mHome">←</button><h2 class="mtitle">おぼえた ひょう</h2><div class="mlv" id="mHyouLv"></div></div>
    <div class="mhyou" id="mHyouGrid"></div>
    <div class="mhyoucap">きんいろ＝おぼえた ／ ぎんいろ＝あと 1かい ／ さわると こえが でるよ</div>
  </section>`);
$$("[data-mgo]").forEach(b => b.onclick = () => go(b.dataset.mgo));

function lvBadge(){ return `⭐ ${goldCount()} / 81`; }

function renderMHome(){
  $("#mLv").textContent = lvBadge();
  const due = dueFacts();
  let h = "";
  if (due.length && M.reviewDone !== today()) {
    h += `<button class="mreview" id="mReview">🔁 まいにち ふくしゅうバトル <small>${Math.min(due.length, 6)}もん</small></button>`;
  }
  for (const d of WORLDS) {
    const w = W(d), open = M.open.includes(d);
    const next = STEPS.findIndex(s => !w[s.k]);
    h += `<div class="mworld ${open ? "" : "lock"}" style="--wc:${DAN_COLOR[d]}">
      <div class="mwhead"><span class="mboss">${open ? BOSS[d] : "🔒"}${w.boss ? '<span class="crown">👑</span>' : ""}</span>
        <b>${d}のだん ワールド</b></div>
      <div class="msteps">${STEPS.map((s, i) => {
        const can = open && (w[s.k] || i <= (next < 0 ? 3 : next));
        return `<button class="mstep ${w[s.k] ? "done" : ""} ${can ? "" : "off"} ${i === next && open ? "now" : ""}" data-d="${d}" data-s="${i}" ${can ? "" : "disabled"}>
          <span class="i">${w[s.k] ? "✅" : s.ic}</span><span class="n">${s.name}</span></button>`;
      }).join("")}</div></div>`;
  }
  h += `<button class="mhyoubtn" id="mHyouBtn">🗂️ おぼえた ひょう（${goldCount()} / 81）</button>`;
  $("#mList").innerHTML = h;
  $$("#mList .mstep").forEach(b => b.onclick = () => { MS = { d: +b.dataset.d, s: +b.dataset.s }; go("mStep"); });
  if ($("#mReview")) $("#mReview").onclick = () => { MS = { review: true }; go("mStep"); };
  $("#mHyouBtn").onclick = () => go("mHyou");
}

function renderHyou(){
  $("#mHyouLv").textContent = lvBadge();
  let h = `<div class="x">×</div>`;
  for (let c = 1; c <= 9; c++) h += `<div class="ch">${c}</div>`;
  for (let r = 1; r <= 9; r++) {
    h += `<div class="hd" style="background:${DAN_COLOR[r]}">${r}</div>`;
    for (let c = 1; c <= 9; c++) {
      const f = M.facts[key(r, c)], g = mastered(key(r, c)), s = f && f.d.length === 1;
      h += `<div class="cell ${g ? "gold" : s ? "silver" : ""}" data-r="${r}" data-c="${c}">${g || s ? r * c : ""}</div>`;
    }
  }
  $("#mHyouGrid").innerHTML = h;
  $$("#mHyouGrid .cell").forEach(e => e.onclick = () => zSeq(["c" + e.dataset.r + "x" + e.dataset.c, "a" + e.dataset.r * e.dataset.c], .02));
  z("m_hyou");
}

/* ---------- 共通 ---------- */
let MS = { d: 2, s: 0 };
const setQ = (c, f) => { $("#mQ .c").innerHTML = c || "&nbsp;"; $("#mQ .f").innerHTML = f || "&nbsp;"; };
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
const call = (a, b) => KUKU[a][b - 1][0];
function near(a, b, n){
  const c = new Set();
  shuffle([a * (b - 1), a * (b + 1), (a + 1) * b, (a - 1) * b, a * (b + 2), n + 1, n - 1, n + 2])
    .forEach(x => { if (x > 0 && x <= 81 && x !== n && PRODUCTS.includes(x) && c.size < 3) c.add(x); });
  for (let x = n + 1; c.size < 3; x++) if (PRODUCTS.includes(x)) c.add(x);
  return [...c];
}
// 3〜4択（ざこ・あなうめ）
function choose(a, b, nOpt){
  return new Promise(res => {
    const n = a * b, box = $("#mAns"); box.className = "mans"; box.innerHTML = "";
    let wrong = false;
    shuffle([n, ...near(a, b, n).slice(0, nOpt - 1)]).forEach(x => {
      const e = document.createElement("button"); e.textContent = x;
      e.onclick = () => {
        if (e.classList.contains("ng") || box.dataset.lock) return;
        if (x === n) { box.dataset.lock = 1; e.classList.add("ok"); sfx("ok"); res(!wrong); }
        else { wrong = true; e.classList.add("ng", "shake"); sfx("ng"); res(false); box.dataset.lock = 1; }
      };
      box.appendChild(e);
    });
    delete box.dataset.lock;
  });
}
// 数字ボタン（ボス・ふくしゅう）：入れた数を かえす
function numpad(){
  return new Promise(res => {
    const box = $("#mAns"); box.className = "mans pad"; let v = "";
    box.innerHTML = `<div class="padv"><span id="padV">　</span></div>` +
      [7, 8, 9, 4, 5, 6, 1, 2, 3, "⌫", 0, "OK"].map(x => `<button data-k="${x}" class="${x === "OK" ? "okb" : ""}">${x}</button>`).join("");
    const show = () => { $("#padV").textContent = v || "　"; };
    $$("button", box).forEach(e => e.onclick = () => {
      const k = e.dataset.k;
      if (k === "⌫") v = v.slice(0, -1);
      else if (k === "OK") { if (v) { box.innerHTML = ""; res(+v); } return; }
      else if (v.length < 2) { v += k; sfx("pon"); }
      show();
    });
  });
}
function hint(a, b){
  // まちがえたときだけ 出す 絵：◯こずつ × ◯さら
  const area = $("#mArea"), wrap = document.createElement("div"); wrap.className = "mhint";
  for (let p = 0; p < b; p++) wrap.insertAdjacentHTML("beforeend", `<div class="mdots">${"●".repeat(a)}</div>`);
  area.appendChild(wrap);
  return wrap;
}
async function missFeedback(a, b, id){
  await z("m_miss"); if (!alive(id)) return;
  setQ(`${call(a, b)} ${KUKU[a][b - 1][1]}`, `${a} × ${b} = <span class="q">${a * b}</span>`);
  const h = hint(a, b);
  await zSeq(["c" + a + "x" + b, "a" + a * b], .02); if (!alive(id)) return;
  await sleep(1200); h.remove();
}
async function goldEvent(a, b, id){
  sfx("fan"); confetti(16);
  toast(`🌟 ${a}×${b}=${a * b} おぼえた！`, 1600);
  await z("m_gold"); if (!alive(id)) return;
}
const finish = async (d, k, voice, id) => {
  const w = W(d), first = !w[k]; w[k] = 1; save();
  await z(voice); if (!alive(id)) return;
  if (first) { sfx("fan"); confetti(20); }
  await sleep(900); if (alive(id)) go("mHome");
};

/* ---------- 曲（①うた・②あなうめ） ---------- */
let mSrc = [];
function stopSong(){ mSrc.forEach(s => { try { s.stop(); } catch(e) {} }); mSrc = []; window.bgmHold = false; applyBGM(.5); }
async function songReady(d){
  try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); await actx.resume(); } catch(e) {}
  const meta = await loadSongMeta(), buf = await loadBuf(`songs/song_${d}`, SONG_V);
  return { m: meta[d], buf };
}
function playSeg(buf, from, to){
  // from〜to（秒）を 鳴らして、おわる時刻を かえす
  const t0 = actx.currentTime + .05, g = actx.createGain(), s = actx.createBufferSource();
  s.buffer = buf; s.connect(g); g.connect(actx.destination);
  const dur = Math.max(.05, (to ?? buf.duration) - from);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + .02);
  g.gain.setValueAtTime(1, t0 + dur - .04); g.gain.linearRampToValueAtTime(0, t0 + dur);
  s.start(t0, from, dur); mSrc.push(s);
  return t0 + dur;
}
function lyricList(d){
  $("#mArea").innerHTML = `<ol class="mlyric">${KUKU[d].map(([c, a], i) =>
    `<li data-b="${i + 1}"><b>${d} × ${i + 1} = <span class="ans">${d * (i + 1)}</span></b><small>${c} <span class="ans">${a}</span></small></li>`).join("")}</ol>`;
}
const lit = b => { $$("#mArea li.now").forEach(e => { e.classList.remove("now"); e.classList.add("done"); }); const e = $(`#mArea li[data-b="${b}"]`); if (e) { e.classList.add("now"); e.scrollIntoView({ block: "nearest", behavior: "smooth" }); } };

async function stepSong(d, id){
  lyricList(d); setQ(`${d}のだんの うた`, "🎵");
  $("#mAns").className = "mans"; $("#mAns").innerHTML = "";
  await z("m_s1"); if (!alive(id)) return;
  let r; try { r = await songReady(d); } catch(e) { setQ("うたが よみこめなかったよ", "😢"); return; }
  if (!alive(id)) return;
  window.bgmHold = true; applyBGM(.1);
  const t0 = actx.currentTime + .05, end = playSeg(r.buf, 0);
  r.m.lines.forEach((t, i) => { const h = setTimeout(() => alive(id) && (lit(i + 1), setQ(`${call(d, i + 1)} ${KUKU[d][i][1]}`, `${d} × ${i + 1} = ${d * (i + 1)}`)), (t0 + t - actx.currentTime) * 1000); });
  while (actx.currentTime < end - .1) { if (!alive(id)) return; await sleep(150); }
  stopSong();
  await finish(d, "song", "m_songdone", id);
}

async function stepFill(d, id){
  lyricList(d); $$("#mArea .ans").forEach(e => e.classList.add("hide"));
  setQ(`${d}のだんの あなうめ`, "❓"); $("#mAns").innerHTML = "";
  await z("m_s2"); if (!alive(id)) return;
  let r; try { r = await songReady(d); } catch(e) { setQ("うたが よみこめなかったよ", "😢"); return; }
  if (!alive(id)) return;
  window.bgmHold = true; applyBGM(.1);
  const m = r.m, L = m.lines[1] - m.lines[0];
  let pos = Math.max(0, m.head - m.bar * .5);           // 「◯のだん」の すこし前から
  for (let b = 1; b <= 9; b++) {
    const ansT = m.lines[b - 1] + L / 2;
    lit(b); setQ(`${call(d, b)} …？`, `${d} × ${b} = <span class="q">？</span>`);
    const end = playSeg(r.buf, pos, ansT - .03);       // かけ声まで 歌って とまる
    while (actx.currentTime < end) { if (!alive(id)) return; await sleep(60); }
    // こたえを えらぶ（まちがえても 何回でも：ここは 練習）
    for (;;) {
      const ok = await choose(d, b, 3); if (!alive(id)) return;
      if (ok) break;
      await sleep(500); if (!alive(id)) return;
    }
    $$(`#mArea li[data-b="${b}"] .ans`).forEach(e => e.classList.remove("hide"));
    setQ(`${call(d, b)} ${KUKU[d][b - 1][1]}`, `${d} × ${b} = <span class="q">${d * b}</span>`);
    pos = ansT - .03;                                   // つぎは こたえの ところから 歌いなおす
    if (b === 9) { const e2 = playSeg(r.buf, pos, m.end); while (actx.currentTime < e2 - .1) { if (!alive(id)) return; await sleep(100); } }
    $("#mAns").innerHTML = "";
  }
  stopSong();
  await finish(d, "fill", "m_filldone", id);
}

/* ---------- バトル ---------- */
function arena(monster, hp, hearts){
  $("#mArea").innerHTML = `<div class="marena">
      <div class="mhp"><div id="mHpBar" style="width:100%"></div></div>
      <div class="mmon" id="mMon">${monster}</div>
      <div class="mcombo" id="mCombo"></div>
      ${hearts ? `<div class="mhearts" id="mHearts">${"❤️".repeat(hearts)}</div>` : ""}
    </div>`;
}
const setHp = (v, max) => { const e = $("#mHpBar"); if (e) e.style.width = Math.max(0, 100 * v / max) + "%"; };
function hitFx(big){
  const m = $("#mMon"); if (!m) return;
  m.classList.remove("hit", "bighit"); void m.offsetWidth; m.classList.add(big ? "bighit" : "hit");
  m.insertAdjacentHTML("afterend", `<div class="mfx">${big ? "💥⚡💥" : "💥"}</div>`);
  setTimeout(() => $$(".mfx").forEach(e => e.remove()), 700);
}
function hurtFx(){ document.body.classList.remove("hurt"); void document.body.offsetWidth; document.body.classList.add("hurt"); }

async function stepZako(d, id){
  setQ("", ""); $("#mAns").innerHTML = "";
  await z("m_s3"); if (!alive(id)) return;
  // まだ おぼえていない 問題を 先に
  let queue = shuffle([1,2,3,4,5,6,7,8,9]).sort((x, y) => mastered(key(d, x)) - mastered(key(d, y)));
  let streak = 0;
  const mons = shuffle(ZAKO).slice(0, 3);
  for (const [mi, mon] of mons.entries()) {
    const MAXHP = 3; let hp = MAXHP;
    arena(mon, 0, 0); setHp(hp, MAXHP);
    $("#mStepInfo").textContent = `👾 ${mi + 1} / 3`;
    while (hp > 0) {
      if (!queue.length) queue = shuffle([1,2,3,4,5,6,7,8,9]);
      const b = queue.shift();
      setQ(`${call(d, b)} …？`, `${d} × ${b} = <span class="q">？</span>`);
      await z("c" + d + "x" + b); if (!alive(id)) return;
      const ok = await choose(d, b, 4); if (!alive(id)) return;
      const gold = record(d, b, ok);
      if (ok) {
        streak++; const big = streak >= 3 && streak % 3 === 0;
        hitFx(big); hp -= big ? 2 : 1; setHp(hp, MAXHP);
        $("#mCombo").textContent = streak >= 2 ? `${streak} コンボ！` : "";
        setQ(`${call(d, b)} ${KUKU[d][b - 1][1]}`, `${d} × ${b} = <span class="q">${d * b}</span>`);
        await zSeq(["a" + d * b, big ? "m_combo" : "m_hit"], .08); if (!alive(id)) return;
        if (gold) { await goldEvent(d, b, id); if (!alive(id)) return; }
      } else {
        streak = 0; $("#mCombo").textContent = "";
        await missFeedback(d, b, id); if (!alive(id)) return;
        queue.splice(Math.min(2, queue.length), 0, b);   // すこし あとで もういちど
      }
      $("#mAns").innerHTML = "";
    }
    $("#mMon").classList.add("down"); sfx("ok");
    await z("m_win"); if (!alive(id)) return;
    await sleep(400);
  }
  await finish(d, "zako", "m_zakodone", id);
}

// ボス・ふくしゅう 共通：数字で こたえる
async function numBattle(list, opt, id){
  const MAXHP = list.length; let hp = MAXHP, hearts = opt.hearts, streak = 0;
  const queue = [...list];
  arena(opt.monster, 0, hearts); setHp(hp, MAXHP);
  while (hp > 0) {
    const [a, b] = queue.shift();
    $("#mStepInfo").textContent = `のこり ${hp}`;
    setQ(`${call(a, b)} …？`, `${a} × ${b} = <span class="q">？</span>`);
    await z("c" + a + "x" + b); if (!alive(id)) return null;
    const v = await numpad(); if (!alive(id)) return null;
    const ok = v === a * b;
    const gold = record(a, b, ok);
    if (ok) {
      streak++; const big = streak >= 3;
      sfx("ok"); hitFx(big); hp--; setHp(hp, MAXHP);
      $("#mCombo").textContent = streak >= 2 ? `${streak} コンボ！` : "";
      setQ(`${call(a, b)} ${KUKU[a][b - 1][1]}`, `${a} × ${b} = <span class="q">${a * b}</span>`);
      await zSeq(["a" + a * b, big ? "m_combo" : "m_hit"], .08); if (!alive(id)) return null;
      if (gold) { await goldEvent(a, b, id); if (!alive(id)) return null; }
    } else {
      streak = 0; $("#mCombo").textContent = ""; sfx("ng");
      if (hearts) { hearts--; hurtFx(); $("#mHearts").textContent = "❤️".repeat(hearts) + "🤍".repeat(opt.hearts - hearts); await z("m_damage"); if (!alive(id)) return null; }
      await missFeedback(a, b, id); if (!alive(id)) return null;
      queue.push([a, b]);                                // さいごに もういちど
      if (opt.hearts && hearts <= 0) return false;
    }
  }
  return true;
}

async function stepBoss(d, id){
  setQ("", ""); $("#mAns").innerHTML = "";
  await zSeq(["m_w" + d, "m_s4"], .2); if (!alive(id)) return;
  const win = await numBattle(shuffle([1,2,3,4,5,6,7,8,9]).map(b => [d, b]), { monster: BOSS[d], hearts: 3 }, id);
  if (win === null || !alive(id)) return;
  if (!win) {
    $("#mMon").classList.add("run");
    await z("m_bosslose"); if (!alive(id)) return;
    await sleep(600); if (alive(id)) go("mHome");
    return;
  }
  $("#mMon").classList.add("down");
  const w = W(d), first = !w.boss; w.boss = 1;
  const i = WORLDS.indexOf(d), nx = WORLDS[i + 1];
  const opened = nx && !M.open.includes(nx) ? (M.open.push(nx), nx) : null;
  save();
  if (first) {
    await showLv(BOSS[d], true, `${d}のだん ワールド`, "クリア！", "おうかんと スタンプ ゲット！", "m_bosswin");
    if (!alive(id)) return;
    if (opened) { await showLv(BOSS[opened], false, "あたらしい ワールド", `${opened}のだん`, "", "m_newworld"); if (!alive(id)) return; }
  } else { await z("m_bosswin"); if (!alive(id)) return; }
  go("mHome");
}

async function stepReview(id){
  const list = dueFacts().slice(0, 6);
  $("#mStepTitle").textContent = "まいにち ふくしゅう";
  setQ("", ""); $("#mAns").innerHTML = "";
  await z("m_review"); if (!alive(id)) return;
  if (!list.length) { go("mHome"); return; }
  const r = await numBattle(shuffle(list), { monster: "🌀", hearts: 0 }, id);
  if (!r || !alive(id)) return;
  M.reviewDone = today(); save();
  sfx("fan"); confetti(20);
  await z("m_reviewdone"); if (!alive(id)) return;
  go("mHome");
}

async function startStep(){
  const id = RUN;
  preloadZ();
  $("#mArea").innerHTML = ""; $("#mAns").innerHTML = ""; $("#mStepInfo").textContent = "";
  if (MS.review) return stepReview(id);
  const { d, s } = MS;
  $("#mStepTitle").textContent = `${d}のだん ${STEPS[s].ic} ${STEPS[s].name}`;
  $("#mStepTitle").style.color = DAN_COLOR[d];
  return [stepSong, stepFill, stepZako, stepBoss][s](d, id);
}

/* ---------- つなぎこみ ---------- */
// 画面を はなれたら 曲も 止める
const _stop = window.stopAll;
window.stopAll = function(){ try { stopSong(); } catch(e) {} return _stop.apply(this, arguments); };
HOOKS.mHome = renderMHome;
HOOKS.mStep = startStep;
HOOKS.mHyou = renderHyou;
// ゲームの ホームに 入口を つける
const _home = HOOKS.home;
HOOKS.home = () => {
  _home();
  const g = $("#gHome");
  if (g && !$("#gMaster")) {
    g.insertAdjacentHTML("afterbegin", `<button class="gmaster" id="gMaster"><span class="ic">🗺️</span><span><b>九九マスター</b><small>うた・バトルで くくを おぼえる</small></span><span class="lv">${lvBadge()}</span></button>`);
    $("#gMaster").onclick = () => go("mHome");
  }
};
if (CUR === "home") HOOKS.home();
window.__master = { M, record, dueFacts, mastered, goldCount, today, addDays };
})();
