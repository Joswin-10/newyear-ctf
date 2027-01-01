// Every team gets its own answers, worked out from the random seed on its row. Same seed, same answers, so nothing else is stored.
import { sha256Hex } from './crypto.mjs';

/** A repeatable picker for one team and one puzzle. */
export function picker(team, label) {
  if (!team?.seed) throw new Error('This team has no seed.');
  let n = 0;
  const int = (max) => parseInt(sha256Hex(`${team.seed}:${label}:${n++}`).slice(0, 12), 16) % max;
  const of = (list) => list[int(list.length)];
  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  return { int, of, shuffle };
}

const words = (s) => s.trim().split(/\s+/);

// ---------- Gift Pieces and the vault ----------
const GIFTS = {
  'ai-ds-games': words('AURORA TWILIGHT MOONBEAM STARDUST HALO PRISM COMET NEBULA RADIANCE GLIMMER ECLIPSE SOLSTICE ZENITH LUMEN BEACON HORIZON'),
  'rudolph-the-robot': words('ANTLER HARNESS REINDEER GALLOP HOOF PISTON COGWHEEL SPROCKET TUNDRA CARROT SADDLE BRIDLE CIRCUIT MAGNET COPPER ROTOR'),
  'santas-secret-app': words('SNOWGLOBE SNOWMAN MITTEN SCARF IGLOO SNOWDROP FROST SNOWFLAKE BLIZZARD ICICLE SLEET AVALANCHE PENGUIN GLACIER TOBOGGAN FLURRY'),
  'santas-sleigh-tracker': words('NORTHSTAR COMPASS MERIDIAN VOYAGE LATITUDE POLARIS SATELLITE WAYPOINT ATLAS SEXTANT RUNWAY ANCHOR JOURNEY SIGNAL RADAR ALTITUDE'),
  qubit: words('SUPERPOSITION ENTANGLE PHOTON QUANTUM PARTICLE SPECTRUM ELECTRON NEUTRINO LATTICE HELIUM RESONANCE WAVELENGTH ORBITAL PLASMA PARITY COHERENCE'),
  'cipher-chimney': words('EMBER CINDER HEARTH BONFIRE LANTERN KINDLING FURNACE CANDLE SPARK CHARCOAL FIREPLACE MATCHSTICK TORCH BLAZE FLICKER CHIMNEY'),
  'elf-workshop': words('TINSEL RIBBON ORNAMENT GARLAND WREATH BAUBLE STOCKING CRACKER CONFETTI SPARKLER BOWTIE GLITTER PARCEL TEDDY WHISTLE SLEIGHBELL'),
};
export const giftWord = (team, gameId) => picker(team, `gift:${gameId}`).of(GIFTS[gameId]);

// ---------- App Dev ----------
// Two four-letter halves, like SNOWBALL: 40 x 40 words, far more than the tries allow.
const HALVES = [
  words('SNOW STAR MOON DOVE BELL GIFT PINE WIND COLD GLOW SLED BOOT NOEL KING WOOD RAIN FIRE LAMP ROSE GOLD MINT JOLT CAKE DEER LAKE BLUE MILK WARM HOLY LACE DUSK DAWN IRIS WOLF BEAR HAWK LEAF CORN PLUM SALT'),
  words('BALL FALL SHOE DROP BIRD SUIT PLOW BELL LAMP GATE ROAD WOOD FISH HOOK CAKE BOOK COAT TREE HILL DOOR SHIP SONG RING ROPE DUST BEAM GLOW SIDE PORT LAND STEM VINE MINT WELL YARD BARN CART DISH FOLK NEST'),
];
export const appPasscode = (team) => HALVES.map(picker(team, 'app:passcode').of).join('');

/** How Frosty wants to be dressed on level 3: which way the buttons go, how often the scarf goes round, and what comes first. */
export function frostyOutfit(team) {
  const p = picker(team, 'app:outfit'), up = p.int(2) === 0, turns = 1 + p.int(3), scarfFirst = p.int(2) === 0;
  const buttons = ['button-low', 'button-mid', 'button-top'], scarf = Array(turns).fill('scarf');
  if (!up) buttons.reverse();
  const way = up ? 'from the ground up' : 'from the top down', round = ['once', 'twice', 'three times'][turns - 1];
  return {
    trail: scarfFirst ? [...scarf, ...buttons] : [...buttons, ...scarf],
    clue: scarfFirst
      ? `Now dress me for the night. The scarf first, ${round} around, then button me ${way}, then the hat, as always.`
      : `Now dress me for the night. Button me ${way}, ${round} around with the scarf, then the hat, as always.`,
    hint: scarfFirst
      ? `scarf ${round}, ${up ? 'bottom, middle and top' : 'top, middle and bottom'} button, then hold the hat.`
      : `${up ? 'bottom, middle and top' : 'top, middle and bottom'} button, scarf ${round}, then hold the hat.`,
  };
}

// ---------- Web Dev ----------
const KEY_WORDS = {
  1: [words('BELLS CANDLES SHADOWS WHISPERS LANTERNS FOOTSTEPS HAMMERS MUSIC SNOWFALL SECRETS COOKIES CLOCKS'), words('AFTER BEFORE UNTIL UNDER BEYOND WITHOUT'), words('DARK MIDNIGHT SUNRISE WINTER TWILIGHT MOONLIGHT DAWN CHRISTMAS CURFEW DINNER')],
  2: [words('SEVENTH MISSING HIDDEN SECRET LOST SILENT FORGOTTEN GOLDEN PAINTED WOODEN TINY LONELY'), words('TOY GIFT PUPPET PARCEL DRUM ROCKET DOLL SOLDIER PUZZLE WHISTLE MARBLE KITE'), words('FOUND RETURNED AWAKE REVEALED UNWRAPPED RESCUED RECOVERED SPOTTED')],
};
export const webKey = (team, stage) => {
  const p = picker(team, `web:${stage}`);
  return `SANTA{${KEY_WORDS[stage].map(p.of).join('_')}}`;
};

// ---------- IoT and Cloud ----------
const SIGNAL = [
  words('NORTH SNOWY FROSTY WINTER SILVER GOLDEN FROZEN ARCTIC HIDDEN SILENT MISTY STARRY CRYSTAL ANCIENT LONELY DISTANT EASTERN WESTERN CRIMSON PURPLE COPPER MARBLE WOODEN STORMY CLOUDY SECRET SACRED BROKEN SUNKEN MOONLIT NARROW HOLLOW QUIET MIGHTY LITTLE SOUTH WINDY ICY FOGGY RUSTY'),
  words('POLE PEAK VALLEY FOREST HARBOR BRIDGE CABIN VILLAGE GLACIER ISLAND CASTLE RIVER MEADOW CANYON TUNNEL TOWER TEMPLE GARDEN LAGOON DESERT SUMMIT RIDGE COTTAGE CHAPEL STATION MARKET ORCHARD CAVERN BEACON HIGHWAY LIGHTHOUSE WATERFALL MOUNTAIN WORKSHOP STABLE PALACE LIBRARY QUARRY MEADOWS SHORE'),
];
const CODENAMES = words(`BOREAL ARCTIC WINTER FROSTY SLEIGH AURORA CANDLE TINSEL ICICLE RIBBON CAROLS SNOWED PARCEL SPRUCE HEARTH VELVET SILVER GOLDEN FLURRY MITTEN COOKIE COMETS
  STARRY JINGLE WREATH EMBERS`);
const PASSPHRASES = words('LANTERN SNOWMAN CHIMNEY BLANKET GLACIER CRACKER SNOWCAP PENGUIN REDNOSE ICEBERG CAROLER GLISTEN SPARKLE TWINKLE GARLAND COMPASS PRESENT HOLIDAY MAGICAL BONFIRE FESTIVE SWEATER');
export function sleighAnswers(team) {
  const p = picker(team, 'iot');
  return { signal: SIGNAL.map(p.of).join(''), codename: p.of(CODENAMES), passphrase: p.of(PASSPHRASES), code: [0, 1, 2, 3].map(() => p.int(10)).join('') };
}

// ---------- Cyber ----------
// Six words each, like the originals. The team reads the word lengths off the letter it recovers.
const LETTER = [
  words('FOLLOW SEARCH TRUST WATCH GUARD CHASE REMEMBER FIND SEEK PROTECT DISCOVER TRACK'),
  ['THE'],
  words('SILVER QUIET OLD FROZEN GOLDEN HIDDEN LITTLE BRIGHT LONELY ANCIENT CRIMSON FADED'),
  words('STAR LIGHT LANTERN SLEIGH REINDEER BELL CANDLE COMPASS KEY RIBBON PARCEL SNOWMAN'),
  words('THROUGH BEYOND BENEATH BEHIND NEAR UNDER BEFORE AFTER TOWARDS PAST'),
  words('SNOW WINTER MIDNIGHT CHIMNEYS DAWN MOONLIGHT ICE FORESTS MOUNTAINS SUNRISE TWILIGHT STORMS'),
];
const PHRASE = [words('SILENT MISTLETOE FROZEN GOLDEN WINTER CANDLELIT SNOWY MIDNIGHT SILVER STARLIT CRYSTAL HOLLY VELVET MERRY FROSTED SCARLET HUMBLE GENTLE JOYFUL DANCING SLEEPY HIDDEN ANCIENT SECRET WANDERING LAUGHING TWINKLING EMERALD COPPER CRIMSON PEACEFUL DREAMING LONELY GLOWING DRIFTING CHEERFUL FADED BRAVE WHISPERED PAINTED'), words('NIGHT MAGIC LANTERN GARDEN WONDER CHORUS MORNING PROMISE HARBOR SECRET CARNIVAL MELODY WHISPER VILLAGE JOURNEY BLANKET CHIMNEY RIBBON FOREST LETTER PARADE COTTAGE HARVEST COMPASS FOUNTAIN ORCHARD STATION MARKET LULLABY PENDULUM TREASURE CAROUSEL SNOWFALL FIRESIDE WINDMILL TEACUP KEEPSAKE SKYLINE BONFIRE MEADOW')];
export function cipherLetter(team) {
  const p = picker(team, 'cyber'), letter = LETTER.map(p.of);
  return { letter: letter.join(''), code: letter.map((w) => w.length).join(''), phrase: PHRASE.map(p.of).join(' ') };
}

// ---------- AI & DS ----------
/** The deeds this team's message has to mention. A friend's winning message will not fit. */
export const teamDeeds = (team, all, count = 6) => picker(team, 'ai:deeds').shuffle(all).slice(0, count);

// ---------- Quantum ----------
/** The same puzzles with the qubits renumbered, which changes the moves but not the idea. */
export function teamRooms(team, rooms) {
  const p = picker(team, 'qubit');
  return rooms.map((room) => ({
    ...room,
    puzzles: room.puzzles.map((L) => {
      const order = [...Array(L.n).keys()];
      const to = L.line ? (p.int(2) ? [...order].reverse() : order) : p.shuffle(order); // a line may only be turned round
      const move = (m) => m.replace(/\d/g, (q) => to[q]);
      const goal = (k) => k.replace(/\d+$/, (qs) => [...qs].map((q) => to[q]).sort().join(''));
      return {
        ...L, start: L.start.map(move), note: L.note.replace(/\bq(\d)\b/g, (_, q) => `q${to[q]}`),
        target: Object.fromEntries(Object.entries(L.target).map(([k, v]) => [goal(k), v]).sort(([a], [b]) => a.length - b.length || a.localeCompare(b))),
      };
    }),
  }));
}
