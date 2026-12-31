import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { RATES } from './rates';

export type Part = 'hat' | 'nose' | 'scarf' | 'button-top' | 'button-mid' | 'button-low';

const HOLD_MS = 1500;

interface Actions {
  onTap: (part: Part) => void;
  onHold: (part: Part) => void;
}

/** Position and size. Most stand outside the drawing, so only wide screens show them. */
const TREES = [[-310, 402, 1.3], [-205, 412, 0.9], [-90, 408, 1.1], [500, 408, 1.2], [600, 412, 0.8], [705, 408, 1.4]];

/** A tappable piece of Frosty. A short press is a tap, and a press of 1.5 seconds is a hold. */
function Piece({ part, label, children, onTap, onHold }: Actions & { part: Part; label: string; children: ReactNode }) {
  const [pressed, setPressed] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  function press() {
    clearTimeout(timer.current);
    setPressed(true);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setPressed(false);
      navigator.vibrate?.(30);
      onHold(part);
    }, HOLD_MS);
  }
  function release(counts: boolean) {
    if (timer.current === undefined) return; // already became a hold
    clearTimeout(timer.current);
    timer.current = undefined;
    setPressed(false);
    if (counts) onTap(part);
  }
  const isPress = (e: KeyboardEvent) => e.key === 'Enter' || e.key === ' ';

  return (
    <g
      className={`piece ${part}${pressed ? ' pressed' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onPointerDown={(e: PointerEvent<SVGGElement>) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        press();
      }}
      onPointerUp={() => release(true)}
      onPointerCancel={() => release(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (!isPress(e)) return;
        e.preventDefault();
        if (!e.repeat) press();
      }}
      onKeyUp={(e) => isPress(e) && release(true)}
      onBlur={() => release(false)}
    >
      {children}
    </g>
  );
}

export function Frosty(actions: Actions) {
  return (
    <svg className="frosty" viewBox="0 0 400 480" role="group" aria-label="Frosty the snowman">
      <path className="hill back" d="M-900 400 Q-300 330 120 385 T1300 380 V1400 H-900Z" />
      <path className="hill" d="M-900 440 Q-100 380 230 420 T1300 425 V1400 H-900Z" />

      {TREES.map(([x, y, size]) => (
        <path key={x} className="tree" transform={`translate(${x} ${y}) scale(${size})`} d="M0 -120 L26 -76 H14 L38 -36 H20 L48 6 H-48 L-20 -36 H-38 L-14 -76 H-26Z" />
      ))}

      {/* The rates board: scenery here, needed in Stage 2. */}
      <g className="board" role="img" aria-label={`North Pole Post rates by zone: ${Object.entries(RATES).map(([z, r]) => `${z} ${r}`).join(', ')}`}>
        <rect className="post" x="51" y="330" width="10" height="112" />
        <rect className="plank" x="8" y="222" width="98" height="120" rx="4" />
        <text className="head" x="57" y="242">NORTH POLE POST</text>
        <text className="head" x="57" y="255">ZONE RATES</text>
        {Object.entries(RATES).map(([zone, rate], i) => (
          <text key={zone} className="rate" x={i % 2 ? 82 : 32} y={i < 2 ? 288 : 322}>{zone} {rate}</text>
        ))}
      </g>

      <ellipse className="shadow" cx="238" cy="440" rx="104" ry="13" />
      <path className="arm" d="M168 262 L112 214 M130 229 L122 203 M130 229 L104 232" />
      <path className="arm" d="M308 262 L366 226 M347 238 L352 208 M347 238 L372 246" />
      <circle className="snow" cx="238" cy="358" r="86" />
      <circle className="snow" cx="238" cy="252" r="66" />
      <circle className="snow" cx="238" cy="160" r="52" />
      <path className="shade" d="M303 302 A86 86 0 0 1 262 440 A104 104 0 0 0 303 302Z" />
      <path className="shade" d="M288 210 A66 66 0 0 1 268 311 A80 80 0 0 0 288 210Z" />

      <Piece part="button-top" label="Top button" {...actions}><circle className="touch" cx="238" cy="246" r="17" /><circle className="coal" cx="238" cy="246" r="8" /></Piece>
      <Piece part="button-mid" label="Middle button" {...actions}><circle className="touch" cx="238" cy="282" r="17" /><circle className="coal" cx="238" cy="282" r="8" /></Piece>
      <Piece part="button-low" label="Bottom button" {...actions}><circle className="touch" cx="238" cy="330" r="21" /><circle className="coal" cx="238" cy="330" r="9" /></Piece>

      <circle className="coal" cx="220" cy="148" r="5.5" />
      <circle className="coal" cx="256" cy="148" r="5.5" />
      {[[208, 178], [220, 188], [236, 192], [252, 188], [264, 178]].map(([x, y]) => <circle key={x} className="coal" cx={x} cy={y} r="3.2" />)}

      <Piece part="scarf" label="Scarf" {...actions}>
        <path className="wool" d="M188 198 Q238 226 288 198 L292 216 Q238 246 184 216Z" />
        <path className="wool" d="M264 220 L290 214 L302 282 L276 287Z" />
        <path className="stripe" d="M273 264 L298 259 M270 247 L295 242" />
      </Piece>
      <Piece part="nose" label="Carrot nose" {...actions}>
        <circle className="touch" cx="228" cy="164" r="21" />
        <path className="carrot" d="M243 156 Q247 166 240 171 L190 174Z" />
      </Piece>
      <Piece part="hat" label="Hat" {...actions}>
        <path className="felt" d="M198 40 L278 40 L284 108 L192 108Z" />
        <rect className="band" x="193" y="88" width="90" height="15" />
        <rect className="felt" x="168" y="104" width="140" height="13" rx="6" />
      </Piece>
    </svg>
  );
}
