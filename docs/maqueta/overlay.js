// Mockup only: paints the proposed UI over the running game (the 3D view and world labels stay real).
// Paste in the console of http://localhost:5173/?demo after "1 · Terrassa a la plaça".
(() => {
  document.getElementById('mock-ui')?.remove();
  const style = document.createElement('style');
  style.id = 'mock-ui-style';
  style.textContent = `
  .game-shell, .demo-panel { visibility: hidden !important; }
  #mock-ui { position: fixed; inset: 0; pointer-events: none; z-index: 50; font: 13px Inter, system-ui, sans-serif; color: #eef2ef; }
  #mock-ui .glass { background: rgba(18, 27, 33, .84); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
    border: 1px solid rgba(255,255,255,.08); box-shadow: 0 6px 20px rgba(0,0,0,.25); }
  #mock-ui .top { position: absolute; top: 8px; left: 8px; right: 8px; height: 44px; overflow: hidden; border-radius: 10px; display: flex; align-items: center; padding: 0 6px; gap: 0; }
  #mock-ui .seg { display: flex; align-items: center; gap: 7px; padding: 0 11px; white-space: nowrap; flex-shrink: 0; height: 100%; border-right: 1px solid rgba(255,255,255,.08); }
  #mock-ui .seg:last-child { border-right: 0; }
  #mock-ui .big { font-weight: 700; font-size: 15px; letter-spacing: .2px; }
  #mock-ui .muted { color: #9fb0aa; font-size: 11px; }
  #mock-ui .up { color: #7fd69c; } #mock-ui .down { color: #f08a7c; }
  #mock-ui .bar { width: 90px; height: 6px; border-radius: 3px; background: rgba(255,255,255,.12); overflow: hidden; }
  #mock-ui .bar i { display: block; height: 100%; background: linear-gradient(90deg,#e6b84a,#7fd69c); }
  #mock-ui .city { font: 700 15px Fraunces, Georgia, serif; }
  #mock-ui .ms { width: 120px; height: 5px; border-radius: 3px; background: rgba(255,255,255,.12); overflow: hidden; }
  #mock-ui .ms i { display: block; height: 100%; width: 46%; background: #5fb3d6; }
  #mock-ui .speed { display: flex; gap: 4px; }
  #mock-ui .speed b { width: 30px; height: 26px; border-radius: 6px; display: grid; place-items: center; font-size: 11px; background: rgba(255,255,255,.06); }
  #mock-ui .speed b.on { background: #3c8f62; color: #fff; }
  #mock-ui .fest { background: rgba(227,178,60,.18); border: 1px solid rgba(227,178,60,.5); color: #ffd982; border-radius: 999px; padding: 4px 10px; font-weight: 600; font-size: 12px; }
  #mock-ui .views { position: absolute; top: 62px; left: 8px; width: 44px; border-radius: 10px; padding: 6px 0; display: flex; flex-direction: column; align-items: center; gap: 4px; }
  #mock-ui .views b { width: 32px; height: 32px; border-radius: 8px; display: grid; place-items: center; font-size: 16px; }
  #mock-ui .views b.on { background: #3c8f62; box-shadow: 0 0 0 2px rgba(127,214,156,.5); }
  #mock-ui .views hr { width: 24px; border: 0; border-top: 1px solid rgba(255,255,255,.1); margin: 2px 0; }
  #mock-ui .legend { position: absolute; top: 62px; left: 60px; border-radius: 10px; padding: 8px 12px; width: 190px; }
  #mock-ui .legend .grad { height: 8px; border-radius: 4px; margin: 6px 0 3px; background: linear-gradient(90deg,#d6403a,rgba(255,255,255,.15) 50%,#34a860); }
  #mock-ui .legend .row { display: flex; justify-content: space-between; }
  #mock-ui .panel { position: absolute; top: 62px; right: 8px; width: 300px; border-radius: 12px; overflow: hidden; }
  #mock-ui .panel header { padding: 12px 14px 10px; border-bottom: 1px solid rgba(255,255,255,.08); display: flex; gap: 10px; align-items: center; }
  #mock-ui .panel .ico { width: 38px; height: 38px; border-radius: 9px; background: #c87655; display: grid; place-items: center; font-size: 20px; }
  #mock-ui .panel h3 { margin: 0; font: 700 17px Fraunces, Georgia, serif; }
  #mock-ui .panel .body { padding: 10px 14px; }
  #mock-ui .chips { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
  #mock-ui .chip { background: rgba(255,255,255,.07); border-radius: 6px; padding: 3px 8px; font-size: 11px; }
  #mock-ui .scope { background: rgba(240,138,124,.12); border: 1px solid rgba(240,138,124,.35); border-radius: 8px; padding: 7px 10px; margin-bottom: 10px; font-weight: 600; }
  #mock-ui .who { display: grid; grid-template-columns: 1fr 70px 46px; align-items: center; gap: 6px; padding: 5px 0; border-bottom: 1px solid rgba(255,255,255,.05); }
  #mock-ui .who .m { height: 5px; border-radius: 3px; background: rgba(255,255,255,.1); position: relative; }
  #mock-ui .who .m i { position: absolute; top: 0; bottom: 0; border-radius: 3px; }
  #mock-ui .who strong { text-align: right; }
  #mock-ui .panel footer { display: flex; gap: 8px; padding: 10px 14px 14px; }
  #mock-ui .btn { flex: 1; text-align: center; padding: 9px 0; border-radius: 8px; background: rgba(255,255,255,.08); font-weight: 600; }
  #mock-ui .btn.primary { background: #3c8f62; color: #fff; }
  #mock-ui .assets { position: absolute; left: 50%; transform: translateX(-50%); bottom: 72px; border-radius: 12px; padding: 8px; display: flex; gap: 6px; }
  #mock-ui .card { width: 78px; border-radius: 9px; background: rgba(255,255,255,.05); padding: 6px 4px 5px; text-align: center; border: 1px solid transparent; }
  #mock-ui .card.on { border-color: #7fd69c; background: rgba(60,143,98,.25); }
  #mock-ui .card .t { width: 46px; height: 34px; margin: 0 auto 4px; border-radius: 6px; display: grid; place-items: center; font-size: 20px; background: rgba(255,255,255,.07); }
  #mock-ui .card .n { font-size: 11px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #mock-ui .card .c { font-size: 10px; color: #9fb0aa; }
  #mock-ui .card.soon { opacity: .55; width: 70px; display: grid; place-items: center; font-size: 11px; }
  #mock-ui .tools { position: absolute; left: 50%; transform: translateX(-50%); bottom: 10px; height: 56px; border-radius: 14px; display: flex; align-items: center; gap: 2px; padding: 0 8px; }
  #mock-ui .tool { width: 74px; height: 46px; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 10.5px; color: #c9d4d0; }
  #mock-ui .tool span { font-size: 18px; }
  #mock-ui .tool.on { background: #3c8f62; color: #fff; }
  #mock-ui .tool.sep { width: 1px; height: 30px; background: rgba(255,255,255,.1); padding: 0; }
  #mock-ui .mk-toasts { position: absolute; left: 8px; bottom: 10px; display: flex; flex-direction: column; gap: 6px; width: 260px; }
  #mock-ui .mk-toast { border-radius: 9px; padding: 8px 10px; display: flex; gap: 8px; align-items: center; font-size: 12px; }
  #mock-ui .mk-toast .k { width: 26px; height: 26px; border-radius: 7px; display: grid; place-items: center; }
  #mock-ui .keys { position: absolute; right: 8px; bottom: 10px; border-radius: 10px; padding: 8px 10px; font-size: 11px; color: #c9d4d0; display: grid; gap: 5px; }
  #mock-ui kbd { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 3px; margin-right: 2px; border-radius: 4px; border: 1px solid rgba(255,255,255,.25); border-bottom-width: 2px; font: 600 10px Inter, sans-serif; color: #fff; }
  #mock-ui .tag { position: absolute; top: 58px; left: 50%; transform: translateX(-50%); background: rgba(18,27,33,.6); color: #cfd9d5; font-size: 11px; padding: 3px 10px; border-radius: 999px; }
  `;
  document.head.append(style);
  const ui = document.createElement('div');
  ui.id = 'mock-ui';
  ui.innerHTML = `
  <div class="top glass">
    <div class="seg"><span class="city">Lleida</span><div><div class="muted">Ciutat petita → Ciutat · 917/2.000</div><div class="ms"><i></i></div></div></div>
    <div class="seg"><span>💶</span><span class="big">8.562 €</span><span class="up">+680 €/min</span></div>
    <div class="seg"><span>👥</span><span class="big">917</span></div>
    <div class="seg"><span>🙂</span><span class="big">60</span><div class="bar"><i style="width:60%"></i></div></div>
    <div class="seg"><span>☀️</span><span style="font-weight:600">Dimarts, 9 de maig</span><span class="muted">Matí</span></div>
    <div class="seg speed"><b>⏸</b><b class="on">▶</b><b>▶▶</b><b>▶▶▶</b></div>
    <div class="seg"><span class="fest">🎉 Festa Major · 2 dies</span></div>
    <div class="seg" style="margin-left:auto"><span style="font-size:17px">☰</span></div>
  </div>
  <div class="views glass">
    <b class="on" title="Soroll">🔊</b><b title="Llum">💡</b><b title="Activitat">🧍</b><b title="Neteja">🧹</b><b title="Accessibilitat">♿</b><b title="Trànsit">🚗</b>
    <hr><b title="Valor del sòl">🏷️</b><b title="Riquesa">💶</b><hr><b title="Veure la ciutat com…">👁️</b>
  </div>
  <div class="legend glass">
    <div style="font-weight:700">Canvi · Soroll <span class="muted">(de nit)</span></div>
    <div class="grad"></div>
    <div class="row muted"><span>Pitjor</span><span>Igual</span><span>Millor</span></div>
  </div>
  <div class="panel glass">
    <header><div class="ico">☕</div><div><h3>Terrassa</h3><div class="muted">Serveis · 1 casella · radi 2</div></div><span style="margin-left:auto;font-size:15px;color:#9fb0aa">✕</span></header>
    <div class="body">
      <div class="chips"><span class="chip">200 €</span><span class="chip">+1,5 €/s</span><span class="chip">Soroll de tarda i nit</span></div>
      <div class="scope">Afecta 3 cases · <span class="up">0 ▲</span> · <span class="down">3 ▼</span></div>
      <div class="muted" style="margin-bottom:4px">Abans de decidir</div>
      <div class="who"><span>Montse <span class="muted">· gent gran</span></span><div class="m"><i style="left:30%;right:50%;background:#f08a7c"></i></div><strong class="down">▼ −2,0</strong></div>
      <div class="who"><span>Pau <span class="muted">· jove</span></span><div class="m"><i style="left:50%;right:44%;background:#7fd69c"></i></div><strong class="up">▲ +0,4</strong></div>
      <div class="who"><span>Jordi <span class="muted">· comerciant</span></span><div class="m"><i style="left:50%;right:45%;background:#7fd69c"></i></div><strong class="up">▲ +0,3</strong></div>
    </div>
    <footer><div class="btn">Cancel·lar</div><div class="btn primary">Confirmar</div></footer>
  </div>
  <div class="assets glass">
    <div class="card"><div class="t">🌳</div><div class="n">Parc petit</div><div class="c">2×2 · 200 €</div></div>
    <div class="card"><div class="t">🌲</div><div class="n">Parc</div><div class="c">3×3 · 440 €</div></div>
    <div class="card"><div class="t">🏫</div><div class="n">Escola</div><div class="c">3×2 · 900 €</div></div>
    <div class="card"><div class="t">🧺</div><div class="n">Mercat</div><div class="c">2×2 · 700 €</div></div>
    <div class="card on"><div class="t">☕</div><div class="n">Terrassa</div><div class="c">1×1 · 200 €</div></div>
    <div class="card"><div class="t">🟣</div><div class="n">Punt lila</div><div class="c">1×1 · 350 €</div></div>
    <div class="card"><div class="t">🏛️</div><div class="n">Centre cívic</div><div class="c">2×2 · 1.200 €</div></div>
    <div class="card soon">🔒 Properament<br>(Ciutat)</div>
  </div>
  <div class="tools glass">
    <div class="tool"><span>🛣️</span>Carrers</div><div class="tool"><span>🏘️</span>Zones</div><div class="tool on"><span>⛲</span>Serveis</div>
    <div class="tool"><span>🪑</span>Mobiliari</div><div class="tool"><span>🚌</span>Transport</div><div class="tool"><span>🏰</span>Monuments</div>
    <div class="tool"><span>📜</span>Polítiques</div><div class="tool sep"></div><div class="tool"><span>⛏️</span>Enderrocar</div><div class="tool"><span>↶</span>Desfer</div>
  </div>
  <div class="mk-toasts">
    <div class="mk-toast glass"><div class="k" style="background:#3c8f62">✓</div><div><b>Missió feta</b> · Botigues de proximitat<br><span class="up">+250 €</span></div></div>
    <div class="mk-toast glass"><div class="k" style="background:#b8862a">🎉</div><div>Festa Major d’aquí a 2 dies: ja pots preparar-la</div></div>
  </div>
  <div class="keys glass">
    <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> moure</div>
    <div><kbd>Q</kbd><kbd>E</kbd> girar · <kbd>R</kbd><kbd>F</kbd> zoom</div>
  </div>`;
  document.body.append(ui);
})();
