export type Sex = 'm' | 'f';
export type StatKey = 'wealth' | 'knowledge' | 'honor' | 'unity';
export type FocusKind = 'hearth' | 'craft' | 'lore' | 'community';
export type Stage = 'child' | 'youth' | 'adult' | 'elder';
export type CharStatus = 'alive' | 'dead' | 'left';

export type TraitId =
  | 'strong' | 'wise' | 'kind' | 'proud' | 'cunning' | 'curious'
  | 'hardy' | 'frail' | 'brave' | 'skilled' | 'pious' | 'restless';

export type HeirloomId =
  | 'spear' | 'fang' | 'painting' | 'idol' | 'sword' | 'scroll' | 'banner'
  | 'chalice' | 'watch' | 'photo' | 'guitar' | 'crystal';

export type TraditionId =
  | 'ancestors' | 'feast' | 'hospitality' | 'learning' | 'craft'
  | 'valor' | 'stories' | 'mercy' | 'hearthkeepers';

export interface Look {
  skin: number;   // index into skin palette
  hair: number;   // index into hair palette
  style: number;  // hairstyle variant 0..3
  beard: boolean;
  build: number;  // 0.9..1.1
  cloth: number;  // clothing hue variant 0..3
  face?: number;  // portrait index 0..8, unique among the living
}

export interface Character {
  id: string;
  name: string;
  /** A byname earned on the road. */
  nick?: string;
  sex: Sex;
  birthYear: number;
  deathYear?: number;
  deathCause?: string;
  traits: TraitId[];
  fatherId?: string;
  motherId?: string;
  spouseId?: string;
  blood: boolean;
  loyalty: number;
  generation: number;
  status: CharStatus;
  leftYear?: number;
  look: Look;
  notes: { year: number; text: string }[];
  wasHead?: boolean;
  trial?: { until: number; extended?: boolean }; // newcomer still finding their place
  trialResult?: string;
  exiled?: boolean;
  lineage?: 'spouse'; // raised in the spouse's family line
  vice?: boolean;     // fallen into drink (industrial era onward)
}

export interface HeirloomOwned {
  id: HeirloomId;
  year: number;
  era: number;
  by: string; // character name
}

export interface ChronicleEntry {
  year: number;
  era: number;
  text: string;
  kind: 'birth' | 'death' | 'event' | 'era' | 'head' | 'marriage' | 'branch' | 'info';
}

export interface Candidate {
  name: string;
  sex: Sex;
  age: number;
  traits: TraitId[];
  look: Look;
  noble: boolean;
}

export type Pending =
  | { kind: 'event'; eventId: string; actorId?: string; heirloom?: HeirloomId }
  | { kind: 'marriage'; actorId: string; candidates: Candidate[] }
  | { kind: 'succession'; deceasedId: string }
  | { kind: 'era'; from: number; to: number }
  | { kind: 'finale' };

export interface TurnSummary {
  year: number;
  lines: string[];
}

export interface GameState {
  version: number;
  seed: number;
  /** years in one turn */
  step?: 1 | 5 | 10;
  rng: number;
  familyName: string; // e.g. "Сокола" → «Род Сокола»
  year: number;       // years since founding
  turn: number;
  era: number;        // 0..6
  turnsInEra: number;
  stats: Record<StatKey, number>;
  focus: FocusKind;
  characters: Record<string, Character>;
  nextId: number;
  headId: string;
  heads: string[];
  heirlooms: HeirloomOwned[];
  lostHeirlooms: HeirloomOwned[];
  traditions: TraditionId[];
  flags: Record<string, boolean>;
  seenEvents: string[];
  queue: Pending[];
  chronicle: ChronicleEntry[];
  interactedThisTurn: boolean;
  lastSummary?: TurnSummary;
  lastResult?: { title: string; text: string; /** a risk was taken: did it go well */ luck?: boolean };
  lastVictim?: string;
  phase: 'setup' | 'play' | 'ending';
  ending?: { kind: 'complete' | 'extinct' | 'scattered' | 'ashes' | 'rogue'; choice?: 'ai' | 'stars' | 'earth' | 'memory' | 'immortal' | 'upload' | 'refuse'; tone?: 'bright' | 'bitter' | 'hollow'; era: number; year: number };
  memo?: Record<string, { year: number; who: string; label: string; title: string }>; // decisions remembered by their consequences
  lowUnityTurns?: number;
  deed?: 'explore' | 'build' | 'teach' | 'work';
  /** The second deed of a year lived one at a time; a journey is always kept in `deed`. */
  deed2?: 'explore' | 'build' | 'teach' | 'work';
  lastDeed?: { kind: 'explore' | 'build' | 'teach' | 'work'; name: string; text: string; ok: boolean; ids: string[]; year: number };
  /** how many times an opening story of the stone age was told; the last turn a dying head asked for a promise */
  askedBeats?: Record<string, number>; willLast?: number;
  house?: Record<number, number>;
  /** steps done of the great work of each age, 0–3 */
  works?: Record<number, number>;
  deedPlan?: { party: string[]; food: boolean; arms: boolean; gifts: boolean };
  visit?: { sign?: string; /** two finds behind a river */ ford?: { far: string[]; done: boolean; way?: 'wade' | 'raft' | 'bridge' }; /** fresh gains that may be staked again */ bet?: { n: number; gain: Partial<Record<StatKey, number>>; who: string }; era: number; land: number; weather: 'clear' | 'fog' | 'storm' | 'fair'; finds: string[]; done: string[]; party: string[]; lead: string; supplies?: { food: boolean; arms: boolean; gifts: boolean }; picks: number; max: number; why: string; pushed: boolean; seed: number;
    log: { spot: string; label: string; text: string; ok: boolean; who: string; hurt?: string; died?: boolean; d: Partial<Record<StatKey, number>>; act?: string }[] };
  /** A threat announced ahead: which stat it will ask for and on which turn it comes. */
  omen?: { stat: 'wealth' | 'honor' | 'unity'; at: number; /** which of the three troubles of this kind */ n?: number };
  omenLast?: number;
  /** Laws the family has taken, one in an age: «era:id». */
  laws?: string[];
  /** where the family settled after the cave, once and for all */
  home?: 'river' | 'plain' | 'forest';
  /** The character of the coming decade, known before the turn is played. */
  sign?: string;
  signLast?: string;
  /** A promise to a dying head: what, how much, by which turn, and where the count began. */
  vow?: { kind: 'trips' | 'kids' | 'invent' | 'honor' | 'wealth' | 'unity' | 'house'; need: number; due: number; from: string; base: number };
  vowsKept?: number;
  oath?: { id: string; era: number }; // the burden taken for this age (see OATHS)
  oathsKept?: number;
  gifts?: { ids: [string, string]; head: string }; // two ancestors behind the family, chosen once by every head
  giftYears?: Record<string, number>;
  wish?: { who: string; id: string }; // an idea of a relative waiting for an answer
  wishSeen?: string[];
  willOf?: string;
  willSex?: Sex;
  trips?: number;
  /** hints shown in this turn */
  tipAt?: { turn: number; n: number };
  /** the last occupation and how many turns in a row */
  lastFocus?: FocusKind;
  focusRow?: number;
  timesSeen?: Record<string, number>;
  lastFun?: number;
  /** Absurd ends already told in this story. */
  laughed?: string[];
  /** The turn of the latest invention: one great discovery a decade. */
  inventedTurn?: number;
  lastLand?: number;
  echoes?: { due: number; year: number; who: string; title: string; label: string; text: string; eff: Partial<Record<StatKey, number>> }[]; // decisions that will come back
  lastEcho?: { year: number; who: string; title: string; label: string; text: string; eff: Partial<Record<StatKey, number>>; turn: number };
  research?: Record<string, number>; // knowledge already put into an unfinished invention
  debtSum?: number;
  boughtTimes?: Record<string, number>;
  placesSeen?: Record<number, string[]>;
  decisions?: { year: number; era: number; title: string; label: string; d: Partial<Record<StatKey, number>>; lost?: number }[];
  tips?: string[];   // explanations already shown
  eraTurns: number[]; // turns spent in each era
  discoveries: { name: string; by: string; year: number; era: number }[];
  difficulty?: Difficulty;
  inventions?: InventionOwned[];
  world?: { known: string[]; news: { year: number; era: number; text: string }[] };
  eraReady?: boolean;        // the next era is open; the player decides when to enter
  heirId?: string;           // heir named in advance by the head
  disinherited?: string[];
  ledger?: LedgerItem[];     // wealth changes since the last turn report
  lastLedger?: { items: LedgerItem[]; carried: LedgerItem[]; start: number; end: number };
  eventLast?: Record<string, number>;
  rival?: { name: string; strength: number; since: number };
  collapses?: number;
  loops?: number; // trips back in time
  market?: number;
  surname?: string;   // modern family surname, plural (e.g. «Огнёвы», «Кузнецовы»), fixed once
  surnameWhy?: string;
  focusTurns?: Partial<Record<FocusKind, number>>;
  titleLast?: string;   // modern-era business cycle, -2..2 // times the world was thrown back to the stone age // turn when each event last happened
  bought?: string[]; // shop / relic actions used this turn
  boons?: { healer?: boolean; patron?: boolean; noble?: boolean; taxFree?: boolean; winterStore?: boolean };
}
export type Difficulty = 'easy' | 'normal' | 'hard';
export interface InventionOwned { id: string; year: number; era: number; by: string; gen: number }
export interface LedgerItem { src: string; v: number }

// ---- Event definitions ----
export type ActorSpec = 'head' | 'child' | 'youth' | 'adult' | 'elder' | 'member' | 'single' | 'suitor' | 'spouse';

export type Effect =
  | { t: 'stat'; k: StatKey; v: number }
  | { t: 'trait'; who: 'actor' | 'head'; id: TraitId }
  | { t: 'loyalty'; who: 'actor' | 'all'; v: number }
  | { t: 'heirloom'; id: HeirloomId }
  | { t: 'loseHeirloom' }
  | { t: 'tradition'; id: TraditionId }
  | { t: 'flag'; id: string; on: boolean }
  | { t: 'death'; who: 'actor' | 'head' | 'random'; cause: string }
  | { t: 'leave'; who: 'actor' }
  | { t: 'adopt'; adult?: boolean; male?: boolean; note?: string }
  | { t: 'birth' }
  | { t: 'stake'; mult: number; debt?: boolean }  // everything the family owns: grows or burns
  | { t: 'repay'; mult: number }
  | { t: 'law'; id: string }
  | { t: 'home'; id: 'river' | 'plain' | 'forest' }
  | { t: 'vow'; id: 'trips' | 'kids' | 'invent' | 'honor' | 'wealth' | 'unity' | 'house' };

export interface Choice {
  label: string;
  effects: Effect[];
  result: string;
  risk?: { p: number; effects: Effect[]; result: string; label: string };
  req?: { stat?: [StatKey, number]; flag?: string; elder?: boolean; single?: boolean };
}

export interface GameEventDef {
  id: string;
  eras?: number[];
  weight?: number;
  once?: boolean;
  actor?: ActorSpec;
  cond?: (s: GameState) => boolean;
  needsHeirloom?: boolean;
  crisis?: boolean;
  cooldown?: number; // turns before it may happen again
  recall?: string;   // flag whose original decision this event is a consequence of
  title: string;
  text: string;
  choices: Choice[];
}
