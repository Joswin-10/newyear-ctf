/* Stage 1 workshop scene. Design only: no keys, no scoring, no server calls.
   ElfScene.mount(element, { onFifthRing, onElfClick(name), onElfHold(name), onElfFed() }) */
  const CSS = `
.ws{position:relative;width:100%;max-width:1200px;margin:0 auto;border-radius:18px;overflow:hidden;border:2px solid #8a5a32;background:#05060c;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.ws svg{display:block;width:100%;height:auto;touch-action:none}
.ws-hit{cursor:pointer;outline:none}.ws-hit:focus-visible{filter:drop-shadow(0 0 8px #ffe08a)}
.ws-elf{opacity:0;pointer-events:none;transition:opacity .8s}.ws.lit .ws-elf{opacity:1;pointer-events:auto}
.ws-elf .bob{animation:wsbob 2.6s ease-in-out infinite}.ws-elf:hover .bob{animation-duration:.7s}
.ws-dark{transition:opacity 1.6s;pointer-events:none}.ws.lit .ws-dark{opacity:0}
.ws-flame{opacity:0;transition:opacity .3s}.ws-flame.on{opacity:1;animation:wsflick .5s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 100%}
.ws-bell.ring{animation:wsring .6s ease-in-out}.ws-bell{transform-origin:930px 170px}
.ws-bulb{animation:wstw 2s ease-in-out infinite alternate}
.ws-snow{animation:wsfall 5s linear infinite}
.ws-cookie.picked .ws-halo{opacity:.55}.ws-cookie.eaten{display:none}
.ws-say{pointer-events:none;position:absolute;transform:translate(-50%,-100%);width:max-content;max-width:min(300px,70%);background:#fff7e6;color:#3a2313;font:600 clamp(13px,1.7vw,17px)/1.35 system-ui,sans-serif;padding:10px 14px;border-radius:14px;box-shadow:0 8px 24px #0008;text-align:center}
.ws-say::after{content:"";position:absolute;left:var(--tail,50%);top:100%;border:8px solid transparent;border-top-color:#fff7e6;transform:translateX(-50%)}
.ws-say[hidden]{display:none}
@keyframes wsbob{50%{transform:translateY(-8px)}}
@keyframes wsflick{to{transform:scale(.85,1.12)}}
@keyframes wsring{20%{transform:rotate(18deg)}40%{transform:rotate(-15deg)}60%{transform:rotate(10deg)}80%{transform:rotate(-5deg)}}
@keyframes wstw{to{opacity:.45}}
@keyframes wsfall{from{transform:translateY(-190px)}to{transform:translateY(0)}}
@media (prefers-reduced-motion:reduce){.ws *{animation:none!important}}`;

  const bulbs = Array.from({ length: 15 }, (_, i) => {
    const x = 40 + i * 80, y = i % 2 ? 46 : 30, c = ['#ff5d5d', '#ffd76a', '#5fd68a'][i % 3];
    return `<g class="ws-bulb" style="animation-delay:${i * .17}s"><circle cx="${x}" cy="${y + 12}" r="18" fill="${c}" opacity=".18"/><ellipse cx="${x}" cy="${y + 12}" rx="7" ry="11" fill="${c}"/></g>`;
  }).join('');
  const wire = 'M0 30' + Array.from({ length: 15 }, (_, i) => ` L${40 + i * 80} ${i % 2 ? 46 : 30}`).join('') + ' L1200 36';
  const planks = Array.from({ length: 13 }, (_, i) => `<path d="M${i * 100} 0V470" stroke="#3b2213" stroke-width="3" opacity=".55"/>`).join('');
  const snow = Array.from({ length: 44 }, (_, i) => `<circle cx="${100 + (i * 47) % 220}" cy="${110 + (i * 31) % 380}" r="${1.5 + i % 3}" fill="#fff" opacity=".8"/>`).join('');

  const shelf = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="14" rx="3" fill="#b47a45"/><rect x="${x + 6}" y="${y + 14}" width="${w - 12}" height="6" fill="#5c371c"/><path d="M${x + 24} ${y + 20}v26l26-26M${x + w - 24} ${y + 20}v26l-26-26" stroke="#5c371c" stroke-width="8" fill="none"/>`;
  const bear = (x, y) => `<g transform="translate(${x} ${y})" fill="#b9783f"><circle cx="-18" cy="-66" r="10"/><circle cx="18" cy="-66" r="10"/><ellipse cy="-22" rx="24" ry="23"/><circle cy="-50" r="22"/><ellipse cy="-43" rx="11" ry="8" fill="#f0cfa0"/><circle cx="-8" cy="-55" r="3" fill="#2b170b"/><circle cx="8" cy="-55" r="3" fill="#2b170b"/><circle cy="-46" r="3.500" fill="#2b170b"/><ellipse cx="-17" cy="-5" rx="11" ry="8"/><ellipse cx="17" cy="-5" rx="11" ry="8"/></g>`;
  const train = (x, y) => `<g transform="translate(${x} ${y})"><rect x="0" y="-42" width="52" height="30" rx="6" fill="#d63d46"/><rect x="50" y="-60" width="34" height="48" rx="4" fill="#2f7d55"/><rect x="58" y="-52" width="18" height="16" fill="#ffe9a8"/><rect x="10" y="-60" width="12" height="20" fill="#33261f"/><g fill="#ffc94d" stroke="#5c371c" stroke-width="3"><circle cx="14" cy="-10" r="10"/><circle cx="42" cy="-10" r="10"/><circle cx="68" cy="-10" r="10"/></g></g>`;
  const blocks = (x, y) => `<g transform="translate(${x} ${y})" font-family="system-ui" font-weight="800" font-size="22" text-anchor="middle" fill="#fff"><rect y="-36" width="36" height="36" rx="4" fill="#3d72b4"/><text x="18" y="-10">N</text><rect x="40" y="-36" width="36" height="36" rx="4" fill="#d63d46"/><text x="58" y="-10">P</text><rect x="20" y="-74" width="36" height="36" rx="4" fill="#e0a020" transform="rotate(-6 38 -56)"/><text x="38" y="-48">★</text></g>`;
  const ball = (x, y) => `<g transform="translate(${x} ${y})"><circle cy="-24" r="24" fill="#8e5bc4"/><path d="M-22-33Q0-18 22-33M-22-15Q0-30 22-15" stroke="#ffd76a" stroke-width="5" fill="none"/></g>`;

  const cookie = `<g class="ws-hit ws-cookie" data-cookie tabindex="0" role="button" aria-label="Cookie"><circle cx="752" cy="243" r="42" fill="transparent"/><circle class="ws-halo" cx="752" cy="243" r="38" fill="#ffe08a" opacity="0"/><circle cx="752" cy="243" r="27" fill="#d99a52" stroke="#9c6428" stroke-width="4"/><g fill="#4a2410"><circle cx="741" cy="233" r="5"/><circle cx="762" cy="236" r="4"/><circle cx="752" cy="250" r="5"/><circle cx="737" cy="251" r="3.500"/><circle cx="766" cy="254" r="4"/></g></g>`;
  const elf = (name, x, coat, delay) => `<g class="ws-hit ws-elf" data-elf="${name}" tabindex="0" role="button" aria-label="Talk to ${name}" transform="translate(${x} 556)"><ellipse cy="6" rx="62" ry="11" fill="#000" opacity=".35"/><g class="bob" style="animation-delay:${delay}s">
<path d="M-24-52L-28-6M24-52L28-6" stroke="#f3e4c8" stroke-width="17"/><path d="M-30-10q-30 0-36 14h44zM30-10q30 0 36 14h-44z" fill="#5a2d18"/>
<path d="M-40-112Q0-132 40-112L52-44H-52Z" fill="${coat}"/><rect x="-47" y="-72" width="94" height="13" fill="#3a2313"/><rect x="-10" y="-75" width="20" height="19" rx="3" fill="#ffc94d"/>
<path d="M-38-104Q-68-88-62-62M38-104Q68-88 62-62" stroke="${coat}" stroke-width="17" stroke-linecap="round" fill="none"/><circle cx="-62" cy="-58" r="10" fill="#f2c29b"/><circle cx="62" cy="-58" r="10" fill="#f2c29b"/>
<path d="M-32-116l14 18 18-14 18 14 14-18z" fill="#fff4df"/>
<path d="M-36-156L-70-172-42-132ZM36-156L70-172 42-132Z" fill="#f2c29b"/><circle cy="-150" r="42" fill="#f7cba6"/>
<circle cx="-15" cy="-153" r="5" fill="#2b170b"/><circle cx="15" cy="-153" r="5" fill="#2b170b"/><circle cx="-25" cy="-138" r="7" fill="#f08a80" opacity=".7"/><circle cx="25" cy="-138" r="7" fill="#f08a80" opacity=".7"/><path d="M-14-134q14 13 28 0" stroke="#8a3b2a" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M-46-174Q-10-262 66-226Q28-222 46-174Z" fill="${coat}"/><rect x="-49" y="-182" width="98" height="16" rx="8" fill="#fff4df"/><circle cx="68" cy="-224" r="11" fill="#ffd76a"/></g>
<rect x="-38" y="18" width="76" height="26" rx="13" fill="#2a170c"/><text y="36" text-anchor="middle" font-family="system-ui" font-size="17" font-weight="700" fill="#ffe9b8">${name}</text></g>`;

  const candle = (i) => { const x = 520 + i * 40, h = [34, 42, 52, 42, 34][i], y = 140 - h;
    return `<rect x="${x - 9}" y="${y}" width="18" height="${h}" rx="3" fill="#f4ead2"/><path d="M${x} ${y}v-7" stroke="#2b170b" stroke-width="2"/><g class="ws-flame" data-flame="${i}"><circle cx="${x}" cy="${y - 17}" r="24" fill="#ffb52e" opacity=".22"/><path d="M${x} ${y - 34}q13 18 0 27q-13-9 0-27z" fill="#ffc94d"/><ellipse cx="${x}" cy="${y - 13}" rx="3.500" ry="6" fill="#fff6c9"/></g>`; };

  const SVG = `<svg viewBox="0 0 1200 640" aria-label="Elf workshop">
<defs><radialGradient id="wsHole"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
<mask id="wsMask" maskUnits="userSpaceOnUse" x="0" y="0" width="1200" height="640"><rect width="1200" height="640" fill="#fff"/><circle data-light cx="260" cy="330" r="130" fill="url(#wsHole)"/></mask>
<linearGradient id="wsWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3620"/><stop offset="1" stop-color="#7a4a2a"/></linearGradient>
<linearGradient id="wsSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d2150"/><stop offset="1" stop-color="#6f97c4"/></linearGradient>
<linearGradient id="wsGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#ffc94d"/><stop offset="1" stop-color="#b87c10"/></linearGradient>
<clipPath id="wsPane"><rect x="100" y="120" width="220" height="190"/></clipPath></defs>
<rect width="1200" height="640" fill="url(#wsWall)"/>${planks}
<rect y="470" width="1200" height="170" fill="#4a2a16"/><path d="M0 520H1200M0 580H1200" stroke="#2f1a0d" stroke-width="3"/><ellipse cx="600" cy="566" rx="470" ry="58" fill="#8f2533"/><ellipse cx="600" cy="566" rx="440" ry="47" fill="none" stroke="#ffd76a" stroke-width="3" stroke-dasharray="12 10"/>
<g><rect x="84" y="104" width="252" height="222" rx="8" fill="#a86f3e"/><rect x="100" y="120" width="220" height="190" fill="url(#wsSky)"/><g clip-path="url(#wsPane)"><circle cx="270" cy="160" r="22" fill="#fdf6d8"/><path d="M100 310v-40q60-34 120 0t100-12v52z" fill="#eef4ff"/><g class="ws-snow">${snow}</g></g><path d="M210 120v190M100 215h220" stroke="#e8c48c" stroke-width="9"/><rect x="72" y="322" width="276" height="18" rx="6" fill="#b47a45"/><path d="M84 320q30-22 70-4t80-4 90 8z" fill="#eef4ff"/></g>
${shelf(400, 270, 400)}${bear(450, 270)}${train(510, 270)}${blocks(632, 270)}${cookie}
${shelf(830, 378, 190)}${blocks(845, 378)}${bear(975, 378)}
${shelf(60, 430, 270)}${train(84, 430)}${ball(220, 430)}${bear(290, 430)}
<g transform="translate(567 41) scale(.55)"><rect x="860" y="380" width="270" height="86" rx="8" fill="#9a6438" stroke="#5c371c" stroke-width="6"/><g stroke="#d9dee8" stroke-width="9" stroke-linecap="round" fill="none"><path d="M900 448v-44M884 402h32"/><path d="M950 446l34-42M984 446l-34-42"/><path d="M1020 448v-48l16 14"/><path d="M1076 404h34l-6 40h-22z" fill="#d9dee8"/></g></g>
${elf('Pip', 400, '#2f8a5b', 0)}${elf('Holly', 600, '#c2353f', .8)}${elf('Tinsel', 800, '#3d72b4', 1.5)}
<path d="${wire}" stroke="#20130a" stroke-width="3" fill="none"/>${bulbs}
<g class="ws-hit" data-bell tabindex="0" role="button" aria-label="Something hidden"><circle cx="930" cy="222" r="62" fill="transparent"/><g class="ws-bell"><path d="M930 150v30" stroke="#c98a14" stroke-width="7"/><circle cx="930" cy="184" r="11" fill="none" stroke="url(#wsGold)" stroke-width="7"/><path d="M930 192c-36 0-36 40-40 66l-14 14h108l-14-14c-4-26-4-66-40-66z" fill="url(#wsGold)" stroke="#8a5c0a" stroke-width="3"/><path d="M910 212q-8 20-8 44" stroke="#fff6cf" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="930" cy="282" r="12" fill="#b87c10"/></g></g>
<rect class="ws-dark" width="1200" height="640" fill="#03040a" opacity=".975" mask="url(#wsMask)"/>
<g><rect x="496" y="142" width="208" height="12" rx="4" fill="#8a5a32"/>${[0,1,2,3,4].map(candle).join('')}</g>
</svg><div class="ws-say" hidden role="status"></div>`;

  const LINES = {
    Pip: 'Psst... what you seek is hidden in the source code.',
    Holly: 'Did you notice? The page changed its name.',
    Tinsel: 'Our letters walked five steps forward. Walk them back.'
  };

  function mount(root, opts = {}) {
    if (!document.getElementById('ws-css')) {
      const s = document.createElement('style'); s.id = 'ws-css'; s.textContent = CSS; document.head.appendChild(s);
    }
    root.innerHTML = `<div class="ws">${SVG}</div>`;
    const ws = root.firstChild, svg = ws.querySelector('svg'), light = ws.querySelector('[data-light]'),
      bell = ws.querySelector('[data-bell]'), say = ws.querySelector('.ws-say');
    let quiet, rings = 0, audio, held = false, timer, fed = false, picked = false;
    const snack = ws.querySelector('[data-cookie]');

    const move = (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      light.setAttribute('cx', p.x);
      light.setAttribute('cy', p.y);
    };
    const narrow = matchMedia('(max-width:600px)');
    const fit = () => svg.setAttribute('viewBox', narrow.matches ? '310 0 710 640' : '0 0 1200 640');
    fit(); narrow.addEventListener('change', fit);
    light.setAttribute('cx', 600); light.setAttribute('cy', 360);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerdown', () => { say.hidden = true; });

    function ding() {
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
        o.frequency.value = 1180; g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + .9);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .9);
      } catch (_) { /* sound is optional */ }
    }
    function ring() {
      ding();
      const b = bell.querySelector('.ws-bell'); b.classList.remove('ring'); void b.getBoundingClientRect(); b.classList.add('ring');
      if (rings >= 5) return;
      ws.querySelector(`[data-flame="${rings}"]`).classList.add('on');
      if (++rings === 5) { ws.classList.add('lit'); opts.onFifthRing && opts.onFifthRing(); }
    }
    function speak(el) {
      const name = el.dataset.elf, r = el.getBoundingClientRect(), w = ws.getBoundingClientRect();
      let line = LINES[name];
      if (name === 'Pip' && !fed) {
        if (picked) { fed = true; snack.classList.add('eaten'); line = 'Yum! Thank you. ' + LINES.Pip; opts.onElfFed && opts.onElfFed(); }
        else line = "I'm hungry... I need something sweet.";
      }
      say.textContent = line; say.hidden = false;
      clearTimeout(quiet); quiet = setTimeout(() => { say.hidden = true; }, 7000); // it covers the shelf on small screens
      const centre = r.left - w.left + r.width / 2, half = say.offsetWidth / 2;
      const x = Math.min(Math.max(centre, half + 8), w.width - half - 8);
      say.style.left = x + 'px';
      say.style.top = Math.max(r.top - w.top - 6, say.offsetHeight + 8) + 'px';
      say.style.setProperty('--tail', (50 + (centre - x) / (half * 2) * 100) + '%');
      opts.onElfClick && opts.onElfClick(name);
    }
    const onKey = (fn) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
    const pick = () => { if (rings < 5) return; picked = !picked; snack.classList.toggle('picked', picked); };
    snack.addEventListener('click', pick);
    snack.addEventListener('keydown', onKey(pick));
    bell.addEventListener('click', ring);
    bell.addEventListener('keydown', onKey(ring));
    bell.addEventListener('focus', () => { light.setAttribute('cx', 930); light.setAttribute('cy', 232); });
    ws.querySelectorAll('[data-elf]').forEach((el) => {
      el.addEventListener('pointerdown', () => { held = false; timer = setTimeout(() => { held = true; if (el.dataset.elf !== 'Pip' || fed) opts.onElfHold && opts.onElfHold(el.dataset.elf); }, 700); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => el.addEventListener(t, () => clearTimeout(timer)));
      el.addEventListener('click', () => { if (!held) speak(el); });
      el.addEventListener('keydown', onKey(() => speak(el)));
    });
    ws.addEventListener('contextmenu', (e) => { if (e.pointerType === 'touch') e.preventDefault(); });
  }
  export const ElfScene = { mount };
