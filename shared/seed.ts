import { Question, Settings, Team } from './types.js';
import seedQuestions from './questions.json' with { type: 'json' };

export function createDefaultSettings(): Settings {
  return {
    title: 'ONE | Aayirathil Oruvan',
    adminPassword: 'one2026',
    hostPin: '2026',
    roomPin: '1000',
    qualifierCount: 12,
    bombTimerSec: 30,
    tiebreakOptionsSec: 10,
    paperTimerSec: 120,
    lifelineTimerSec: 45,
    pollSec: 30,
    friendSec: 90,
    answerTimerSec: 10,
    lifelineCorrect: 10,
    lifelineWrong: 0,
    buzzerCorrect: 10,
    buzzerWrong: -5,
    showQuestionOnPlay: true,
  };
}

const COLORS = ['#F5B82E', '#2E8BFF', '#10B981', '#EF4444', '#A855F7', '#F97316'];

export function createDefaultTeams(): Team[] {
  return COLORS.map((color, i) => ({
    id: i + 1,
    name: `Team ${i + 1}`,
    color,
    players: ['', ''],
    score: 0,
    lockedOut: false,
    lifelines: { poll: 'available', friend: 'available' },
  }));
}

export function createSeedQuestions(): Question[] {
  return structuredClone(seedQuestions as Question[]);
}
