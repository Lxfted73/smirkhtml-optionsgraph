/**
 * Hard-mode template: the contract a case page implements so the page-agnostic hard-mode engine
 * (lever budget, ghost run, time decay, constraint twist) can run on it. See AGENTS.md “Hard mode template”.
 */
export type HardLevel = 4 | 5;

export type HardLever = {
  /** Store key the page uses for this lever (e.g. "spot", "vol", "days"). */
  key: string;
  /** Short name in the page's current story nouns (e.g. “Crude futures price”). */
  label: string;
  /** Case travel and slider step, exactly as the page draws the slider. */
  min: number;
  max: number;
  step: number;
};

export type HardState = Record<string, number>;

export type HardAdapter = {
  page: string;
  caseId: number;
  level: HardLevel;
  /** Levers free in this case (held levers are left out). */
  levers: HardLever[];
  /** Every lever value at the case start (held ones included). */
  start: HardState;
  /** The value the page checks against the band. */
  read: (state: HardState) => number;
  /** Band at a given state. Pages whose band does not move return a constant. */
  band: (state: HardState) => { low: number; high: number };
  /** The lever that is time to expiry, if the page has one (time decay uses it). */
  timeKey?: string;
  /** One story line per lever, shown when the twist locks it. */
  twistLine: (key: string, value: string) => string;
  /** Format a lever value for messages. */
  formatLever: (key: string, value: number) => string;
  /** Format a read for the run chart. */
  formatRead: (value: number) => string;
};

export type HardMove = { key: string; value: number };

export type HardRules = {
  /** Moves allowed beyond the efficient path. */
  slack: number;
  /** Time decay on (L5 only, and only when the page has a free time lever). */
  decay: boolean;
  /** Twist on. */
  twist: boolean;
};
