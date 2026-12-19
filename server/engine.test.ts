import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GameEngine, createInitialState } from './engine';

let now = 1_000_000;
let e: GameEngine;
beforeEach(() => {
  vi.useFakeTimers();
  now = 1_000_000;
  e = new GameEngine(createInitialState(), { now: () => now });
});

describe('question visibility', () => {
  it('never leaks the answer before reveal', () => {
    e.command({ type: 'setPhase', phase: 'bomb' });
    e.command({ type: 'nextQuestion' });
    let p = e.publicState();
    expect(p.question?.text).toBeNull();
    expect(p.question?.options).toBeNull();
    e.command({ type: 'setStage', stage: 'full' });
    p = e.publicState();
    expect(p.question?.text).toBeTruthy();
    expect(p.question?.answer).toBeNull();
    e.command({ type: 'setStage', stage: 'revealed' });
    expect(e.publicState().question?.answer).toMatch(/[ABCD]/);
  });

  it('tie-breaker shows options before the question', () => {
    e.command({ type: 'setPhase', phase: 'tiebreak' });
    e.command({ type: 'nextQuestion' });
    e.command({ type: 'setStage', stage: 'options' });
    const p = e.publicState();
    expect(p.question?.options).toBeTruthy();
    expect(p.question?.text).toBeNull();
    expect(p.questionTotal).toBe(2);
  });
});

describe('qualifiers', () => {
  it('pairs 12 qualifiers into 6 teams', () => {
    const names = Array.from({ length: 13 }, (_, i) => `P${i + 1}`);
    e.command({ type: 'setQualifiers', names });
    expect(e.state.qualifiers).toHaveLength(12);
    e.command({ type: 'formTeams' });
    expect(e.state.teams[0].players).toEqual(['P1', 'P2']);
    expect(e.state.teams[5].players).toEqual(['P11', 'P12']);
  });
});

describe('lifeline round', () => {
  it('rotates hot seat and runs lifelines', () => {
    e.command({ type: 'setPhase', phase: 'lifeline' });
    e.command({ type: 'nextQuestion' });
    expect(e.state.hotSeatTeamId).toBe(1);
    e.command({ type: 'nextQuestion' });
    expect(e.state.hotSeatTeamId).toBe(2);
    e.join('dev-aaaaaaaa', 2, 'Anu', '1002');
    expect(e.requestLifeline('dev-aaaaaaaa', 'friend').ok).toBe(true);
    e.command({ type: 'startLifeline', teamId: 2, lifeline: 'friend' });
    expect(e.state.timer?.durationMs).toBe(120_000);
    expect(e.state.overlay).toBe('friend');
    e.command({ type: 'endLifeline' });
    expect(e.state.teams[1].lifelines.friend).toBe('used');
    expect(e.requestLifeline('dev-aaaaaaaa', 'friend').ok).toBe(false);
    e.command({ type: 'markCorrect' });
    expect(e.state.teams[1].score).toBe(10);
  });

  it('rejects lifeline requests from teams not on the hot seat', () => {
    e.command({ type: 'setPhase', phase: 'lifeline' });
    e.command({ type: 'nextQuestion' });
    e.join('dev-bbbbbbbb', 3, 'X', '1003');
    expect(e.requestLifeline('dev-bbbbbbbb', 'poll').ok).toBe(false);
  });
});

describe('buzzer round', () => {
  it('orders buzzes, scores and passes', () => {
    e.command({ type: 'setPhase', phase: 'buzzer' });
    e.command({ type: 'nextQuestion' });
    e.join('dev-11111111', 1, 'A', '1001');
    e.join('dev-22222222', 2, 'B', '1002');
    expect(e.buzz('dev-11111111').ok).toBe(false); // locked
    e.command({ type: 'armBuzzer' });
    now += 300;
    e.buzz('dev-22222222');
    now += 140;
    e.buzz('dev-11111111');
    expect(e.state.buzzer.queue.map((q) => q.teamId)).toEqual([2, 1]);
    expect(e.state.buzzer.queue[1].deltaMs - e.state.buzzer.queue[0].deltaMs).toBe(140);
    e.command({ type: 'markWrong' });
    expect(e.state.teams[1].score).toBe(-5);
    expect(e.state.teams[1].lockedOut).toBe(true);
    expect(e.state.buzzer.queue[e.state.buzzer.activeIndex].teamId).toBe(1);
    e.command({ type: 'markCorrect' });
    expect(e.state.teams[0].score).toBe(10);
    e.command({ type: 'undoScore' });
    expect(e.state.teams[0].score).toBe(0);
  });

  it('reveal after a buzz closes the buzz card so the answer is visible', () => {
    e.command({ type: 'setPhase', phase: 'buzzer' });
    e.command({ type: 'nextQuestion' });
    e.command({ type: 'setStage', stage: 'full' });
    e.join('dev-r1111111', 1, 'A', '1001');
    e.command({ type: 'armBuzzer' });
    e.buzz('dev-r1111111');
    expect(e.state.overlay).toBe('buzz');
    e.command({ type: 'setStage', stage: 'revealed' });
    expect(e.state.overlay).toBe('none');
    expect(e.publicState().question?.answerText).toBeTruthy();
  });

  it('limits 2 devices per team and checks PIN', () => {
    expect(e.join('dev-x0000000', 1, 'a', '1002').ok).toBe(false); // another team's PIN
    e.join('dev-x1111111', 1, 'a', '1001');
    e.join('dev-x2222222', 1, 'b', '1001');
    expect(e.join('dev-x3333333', 1, 'c', '1001').ok).toBe(false);
  });
});

describe('floor rounds', () => {
  it('waits for admin to start the 60s timer, then auto-reveals at zero', () => {
    e.command({ type: 'setPhase', phase: 'bomb' });
    e.command({ type: 'nextQuestion' });
    e.command({ type: 'setStage', stage: 'full' });
    expect(e.state.timer).toBeNull();
    e.command({ type: 'timerStart' });
    expect(e.state.timer?.running).toBe(true);
    expect(e.state.timer?.durationMs).toBe(60_000);
    now += 60_000;
    vi.advanceTimersByTime(60_000);
    expect(e.state.stage).toBe('revealed');
    expect(e.publicState().question?.answer).toMatch(/[ABCD]/);
  });

  it('hides Malayalam unless enabled', () => {
    e.command({ type: 'setPhase', phase: 'bomb' });
    e.command({ type: 'nextQuestion' });
    e.command({ type: 'setStage', stage: 'full' });
    expect(e.publicState().question?.textMl).toBeNull();
    e.command({ type: 'updateSettings', settings: { showMalayalam: true } });
    expect(e.publicState().question?.textMl).toBeTruthy();
  });
});

describe('locked option', () => {
  it('highlights the team choice and clears it on next question', () => {
    e.command({ type: 'setPhase', phase: 'lifeline' });
    e.command({ type: 'nextQuestion' });
    e.command({ type: 'setStage', stage: 'full' });
    e.command({ type: 'lockOption', option: 'A' });
    expect(e.publicState().lockedOption).toBe('A');
    e.command({ type: 'nextQuestion' });
    expect(e.publicState().lockedOption).toBeNull();
  });
});

describe('timer', () => {
  it('pauses and resumes', () => {
    e.command({ type: 'setPhase', phase: 'bomb' });
    e.command({ type: 'nextQuestion' });
    e.command({ type: 'timerStart', seconds: 30 });
    now += 10_000;
    e.command({ type: 'timerPause' });
    expect(e.state.timer?.remainingMs).toBe(20_000);
    e.command({ type: 'timerStart' });
    expect(e.state.timer?.endsAt).toBe(now + 20_000);
  });

  it('media waits for Play and audience poll has no timer', () => {
    e.command({ type: 'setPhase', phase: 'lifeline' } as any);
    const q = e.state.questions.find((x) => x.bank === 'lifeline')!;
    q.media = { type: 'video', url: '/x.mp4' };
    e.command({ type: 'pushQuestion', questionId: q.id });
    e.command({ type: 'setStage', stage: 'full' });
    expect(e.state.media.playing).toBe(false);
    e.command({ type: 'media', action: 'play' } as any);
    expect(e.state.media.playing).toBe(true);
    e.command({ type: 'pushQuestion', questionId: q.id });
    expect(e.state.media.playing).toBe(false);
    const t = e.state.teams[0];
    e.command({ type: 'startLifeline', teamId: t.id, lifeline: 'poll' } as any);
    expect(e.state.overlay).toBe('poll');
    expect(e.state.timer).toBeNull();
  });

  it('show-safety guards: no PINs on public screens, no double scoring, no onstage question timer', () => {
    expect(e.publicState().teams.every((t) => t.pin === '')).toBe(true);
    e.command({ type: 'setPhase', phase: 'lifeline' });
    expect(e.command({ type: 'timerStart' }).ok).toBe(false);
    e.command({ type: 'nextQuestion' });
    const hot = e.state.hotSeatTeamId!;
    expect(e.command({ type: 'markCorrect' }).ok).toBe(true);
    expect(e.command({ type: 'markCorrect' }).ok).toBe(false);
    expect(e.team(hot)!.score).toBe(10);
    e.command({ type: 'undoScore' });
    expect(e.team(hot)!.score).toBe(0);
    e.command({ type: 'setPhase', phase: 'buzzer' });
    e.command({ type: 'nextQuestion' });
    expect(e.command({ type: 'markCorrect' }).ok).toBe(false); // nobody buzzed
  });

  it('Correction takes back a mark exactly (lifeline and buzzer)', () => {
    e.command({ type: 'setPhase', phase: 'lifeline' });
    e.command({ type: 'nextQuestion' });
    const hot = e.state.hotSeatTeamId!;
    e.command({ type: 'markWrong' });
    expect(e.command({ type: 'markCorrect' }).ok).toBe(false);
    expect(e.command({ type: 'correctMark' }).ok).toBe(true);
    expect(e.command({ type: 'markCorrect' }).ok).toBe(true);
    expect(e.team(hot)!.score).toBe(10);
    e.command({ type: 'setPhase', phase: 'buzzer' });
    e.command({ type: 'nextQuestion' });
    e.command({ type: 'armBuzzer' });
    e.join('d1', 1, 'A', '1001');
    e.join('d2', 2, 'B', '1002');
    const base = e.team(1)!.score;
    e.buzz('d1');
    e.buzz('d2');
    e.command({ type: 'markWrong' }); // team 1 -5, locked out, team 2 answering
    expect(e.team(1)!.lockedOut).toBe(true);
    e.command({ type: 'correctMark' });
    expect(e.team(1)!.lockedOut).toBe(false);
    expect(e.team(1)!.score).toBe(base);
    expect(e.state.buzzer.queue[e.state.buzzer.activeIndex].teamId).toBe(1);
    e.command({ type: 'markCorrect' });
    expect(e.team(1)!.score).toBe(base + 10);
    e.command({ type: 'correctMark' });
    expect(e.team(1)!.score).toBe(base);
    expect(e.state.buzzer.status).toBe('buzzed');
  });
});
