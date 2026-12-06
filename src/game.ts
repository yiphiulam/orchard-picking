export type Version = 'A' | 'B' | 'C';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type InputMode = 'mat' | 'demo';
export type PauseReason = 'manual' | 'link';

export const cells = ['左前', '前中', '右前', '左側', '中央', '右側', '左後', '後中', '右後'];
export const practiceCells = [0, 8];
export const demoKeys = ['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'];
const numberPad = ['7', '8', '9', '4', '5', '6', '1', '2', '3'];

export const fruits = [
  { name: '蘋果', art: 'apple' },
  { name: '橘子', art: 'mandarin' },
  { name: '芭樂', art: 'guava' },
  { name: '蓮霧', art: 'wax-apple' },
  { name: '葡萄', art: 'grape' },
  { name: '香蕉', art: 'banana' },
  { name: '桃子', art: 'peach' },
  { name: '櫻桃', art: 'cherry' },
  { name: '鳳梨', art: 'pineapple' },
];

export type Fruit = (typeof fruits)[number];
export type Target = Fruit & { cell: number };
export const stages = ['初入果園', '果實成熟', '豐收時刻'];
export const fruitsPerStage = 3;
export const courseCount = 8;

// Rotations and reflections preserve step distances across courses.
const routes: Record<Difficulty, readonly number[]> = {
  easy: [4, 1, 0, 3, 6, 7, 8, 5, 2],
  normal: [4, 0, 1, 2, 5, 8, 7, 3, 6],
  hard: [4, 1, 0, 4, 2, 5, 7, 4, 6],
};

export function makeCourse(number: number, difficulty: Difficulty = 'normal'): Target[] {
  let seed = number;
  const shuffled = [...fruits];
  for (let i = shuffled.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 2 ** 32) * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return routes[difficulty].map((cell, index) => {
    let row = Math.floor(cell / 3);
    let col = cell % 3;
    if (number > 4) col = 2 - col;
    for (let turn = 0; turn < (number - 1) % 4; turn++) [row, col] = [col, 2 - row];
    return { ...shuffled[index], cell: row * 3 + col };
  });
}
export const flightMs = 570;
// Let the basket and farmer finish reacting before the next target in every version.
export const collectionMs = 950;
export const footprintMs = 1000;

export function keyboardCell(event: KeyboardEvent) {
  return event.code.startsWith('Numpad')
    ? numberPad.indexOf(event.code.slice(6))
    : demoKeys.indexOf(event.key.toUpperCase());
}

type Footprint = { cell: number; id: number };
type Feedback = { kind: 'retry'; cell: number } | { kind: 'picked' };
export type Game = {
  course: number;
  difficulty: Difficulty;
  targets: Target[];
  phase: 'setup' | 'practice' | 'playing' | 'complete';
  input: InputMode;
  practiceStep: number;
  picked: number;
  collecting: boolean;
  inFlight: boolean;
  paused: PauseReason | null;
  feedback: Feedback | null;
  footprint: Footprint | null;
  openAt: number;
};

export const initialGame: Game = {
  course: 1, difficulty: 'normal', targets: makeCourse(1),
  phase: 'setup', input: 'demo', practiceStep: 0, picked: 0, collecting: false, inFlight: false,
  paused: null, feedback: null, footprint: null, openAt: 0,
};

type GameAction =
  | { type: 'setup' }
  | { type: 'choose-course'; course: number; difficulty: Difficulty }
  | { type: 'practice'; input: InputMode; at: number }
  | { type: 'play'; at: number }
  | { type: 'step'; cell: number; downAt: number; at: number; input: InputMode }
  | { type: 'expire-footprint'; id: number }
  | { type: 'land-fruit'; picked: number }
  | { type: 'finish-collection'; at: number }
  | { type: 'pause'; reason: PauseReason }
  | { type: 'resume'; at: number };

export function gameReducer(game: Game, action: GameAction): Game {
  switch (action.type) {
    case 'setup':
      return { ...initialGame, course: game.course, difficulty: game.difficulty, targets: game.targets };
    case 'choose-course':
      if (game.phase !== 'setup' || !Number.isInteger(action.course) || action.course < 1 || action.course > courseCount) return game;
      return { ...game, course: action.course, difficulty: action.difficulty, targets: makeCourse(action.course, action.difficulty) };
    case 'practice':
      return {
        ...initialGame, course: game.course, difficulty: game.difficulty, targets: game.targets,
        phase: 'practice', input: action.input, openAt: action.at,
      };
    case 'play':
      if (game.phase !== 'practice' || game.practiceStep !== practiceCells.length || game.paused) return game;
      return { ...game, phase: 'playing', footprint: null, feedback: null, openAt: action.at };
    case 'step': {
      if (game.paused || game.input !== action.input || action.downAt < game.openAt) return game;
      const footprint = { cell: action.cell, id: action.at };
      if (game.phase === 'practice' && game.practiceStep < practiceCells.length) {
        const correct = action.cell === practiceCells[game.practiceStep];
        return {
          ...game, footprint,
          practiceStep: game.practiceStep + Number(correct),
          feedback: correct ? null : { kind: 'retry', cell: action.cell },
          openAt: correct ? action.at : game.openAt,
        };
      }
      if (game.phase !== 'playing' || game.collecting) return game;
      if (game.targets[game.picked].cell !== action.cell) {
        return { ...game, footprint, feedback: { kind: 'retry', cell: action.cell } };
      }
      return { ...game, footprint, picked: game.picked + 1, collecting: true, inFlight: true, feedback: { kind: 'picked' } };
    }
    case 'expire-footprint':
      return game.footprint?.id === action.id ? { ...game, footprint: null } : game;
    case 'land-fruit':
      return game.inFlight && action.picked === game.picked ? { ...game, inFlight: false } : game;
    case 'finish-collection':
      if (game.phase !== 'playing' || !game.collecting || game.paused) return game;
      return {
        ...game, collecting: false, inFlight: false, footprint: null, feedback: null, openAt: action.at,
        phase: game.picked === game.targets.length ? 'complete' : 'playing',
      };
    case 'pause':
      if (game.phase !== 'practice' && game.phase !== 'playing') return game;
      if (action.reason === 'link' && game.input !== 'mat') return game;
      return { ...game, paused: action.reason, inFlight: false, footprint: null };
    case 'resume':
      return { ...game, paused: null, openAt: game.collecting ? game.openAt : action.at };
  }
}
