import { describe, expect, it } from 'vitest';
import {
  FALSE_START_COOLDOWN_MS,
  FalseStartAlert,
  LifelineRequest,
  SfxCue,
} from '../shared/types';
import { GameEngine } from './gameEngine';

function createTestHarness() {
  let currentNow = 1_700_000_000_000;
  let currentHr = 10_000_000_000n; // 10 seconds in ns

  const sfxLog: SfxCue[] = [];
  const falseStarts: Array<{ socketId: string; alert: FalseStartAlert }> = [];
  const lifelineRequests: LifelineRequest[] = [];
  const kickedSockets: Array<{ socketId: string; reason: string }> = [];

  const engine = new GameEngine({
    nowProvider: () => currentNow,
    hrtimeProvider: () => currentHr,
    enableTimerInterval: false,
    callbacks: {
      onSfx: (cue) => sfxLog.push(cue),
      onFalseStart: (socketId, _payload, alert) => {
        falseStarts.push({ socketId, alert });
      },
      onLifelineRequest: (req) => lifelineRequests.push(req),
      onDeviceKicked: (socketId, reason) =>
        kickedSockets.push({ socketId, reason }),
    },
  });

  return {
    engine,
    sfxLog,
    falseStarts,
    lifelineRequests,
    kickedSockets,
    advanceMs: (ms: number) => {
      currentNow += ms;
      currentHr += BigInt(ms) * 1_000_000n;
    },
  };
}

describe('GameEngine', () => {
  it('enforces Room PIN, max 2 connected devices per team, and seamless reconnect', () => {
    const { engine } = createTestHarness();

    // Wrong PIN rejected
    const badPin = engine.joinTeam({
      teamId: 1,
      roomPin: '9999',
      playerName: 'Arun',
      deviceId: 'dev-1',
      socketId: 'sock-1',
    });
    expect(badPin.ok).toBe(false);
    expect(badPin.error).toMatch(/PIN/i);

    // 1st device joins team 1
    const join1 = engine.joinTeam({
      teamId: 1,
      roomPin: '1000',
      playerName: 'Arun',
      deviceId: 'dev-1',
      socketId: 'sock-1',
    });
    expect(join1.ok).toBe(true);
    expect(join1.state?.teams[0].connectedDevices).toHaveLength(1);

    // 2nd device joins team 1
    const join2 = engine.joinTeam({
      teamId: 1,
      roomPin: '1000',
      playerName: 'Meera',
      deviceId: 'dev-2',
      socketId: 'sock-2',
    });
    expect(join2.ok).toBe(true);
    expect(join2.state?.teams[0].connectedDevices).toHaveLength(2);

    // 3rd distinct device rejected
    const join3 = engine.joinTeam({
      teamId: 1,
      roomPin: '1000',
      playerName: 'Joel',
      deviceId: 'dev-3',
      socketId: 'sock-3',
    });
    expect(join3.ok).toBe(false);
    expect(join3.error).toMatch(/2 connected devices/i);

    // Disconnect device 1, then reconnect with same deviceId & new socketId
    engine.handleDisconnect('sock-1');
    const afterDisconnect = engine.getPublicState().teams[0].connectedDevices;
    expect(afterDisconnect.find((d) => d.deviceId === 'dev-1')?.connected).toBe(
      false
    );

    const reconnect = engine.joinTeam({
      teamId: 1,
      roomPin: '1000',
      playerName: 'Arun',
      deviceId: 'dev-1',
      socketId: 'sock-1-new',
    });
    expect(reconnect.ok).toBe(true);
    expect(reconnect.state?.teams[0].connectedDevices).toHaveLength(2);
    const reconnectedDev = reconnect.state?.teams[0].connectedDevices.find(
      (d) => d.deviceId === 'dev-1'
    );
    expect(reconnectedDev?.connected).toBe(true);
    expect(reconnectedDev?.socketId).toBe('sock-1-new');
  });

  it('orders buzzes authoritatively via hrtime deltas and triggers overlay + answer timer', () => {
    const { engine, sfxLog, advanceMs } = createTestHarness();

    engine.joinTeam({
      teamId: 1,
      roomPin: '1000',
      playerName: 'Arun',
      deviceId: 'dev-t1',
      socketId: 'sock-t1',
    });
    engine.joinTeam({
      teamId: 2,
      roomPin: '1000',
      playerName: 'Sneha',
      deviceId: 'dev-t2',
      socketId: 'sock-t2',
    });
    engine.joinTeam({
      teamId: 3,
      roomPin: '1000',
      playerName: 'Nikhil',
      deviceId: 'dev-t3',
      socketId: 'sock-t3',
    });

    engine.setRoundMode('buzzer');
    engine.pushQuestion('q-buzz-1', true);
    expect(engine.getPublicState().buzzerStatus).toBe('armed');

    // Team 2 buzzes first
    const b1 = engine.buzz({ socketId: 'sock-t2' });
    expect(b1.ok).toBe(true);
    expect(b1.position).toBe(1);
    expect(b1.deltaMs).toBe(0);

    // Team 1 buzzes 42ms later
    advanceMs(42);
    const b2 = engine.buzz({ socketId: 'sock-t1' });
    expect(b2.ok).toBe(true);
    expect(b2.position).toBe(2);
    expect(b2.deltaMs).toBe(42);

    // Team 3 buzzes 185ms after Team 2
    advanceMs(143);
    const b3 = engine.buzz({ socketId: 'sock-t3' });
    expect(b3.ok).toBe(true);
    expect(b3.position).toBe(3);
    expect(b3.deltaMs).toBe(185);

    const state = engine.getPublicState();
    expect(state.buzzerStatus).toBe('buzzed');
    expect(state.activeBuzzTeamId).toBe(2);
    expect(state.buzzQueue.map((e) => [e.teamId, e.deltaMs])).toEqual([
      [2, 0],
      [1, 42],
      [3, 185],
    ]);
    expect(state.overlay.type).toBe('buzz');
    expect(state.overlay.teamId).toBe(2);
    expect(state.timer.mode).toBe('answer');
    expect(state.timer.running).toBe(true);
    expect(state.timer.durationSec).toBe(10);
    expect(sfxLog).toContain('buzzer');
  });

  it('enforces 1.5s false-start cooldown and logs Admin FalseStartAlert when buzzing locked', () => {
    const { engine, falseStarts, advanceMs } = createTestHarness();

    engine.joinTeam({
      teamId: 4,
      roomPin: '1000',
      playerName: 'Riya',
      deviceId: 'dev-t4',
      socketId: 'sock-t4',
    });

    engine.setRoundMode('buzzer');
    expect(engine.getPublicState().buzzerStatus).toBe('locked');

    const fs1 = engine.buzz({ socketId: 'sock-t4' });
    expect(fs1.ok).toBe(false);
    expect(fs1.falseStart).toBe(true);
    expect(falseStarts).toHaveLength(1);
    expect(falseStarts[0].alert.teamId).toBe(4);
    expect(engine.getAdminState().falseStartAlerts).toHaveLength(1);

    // Arm buzzer while still inside 1500ms cooldown -> still blocked
    advanceMs(500);
    engine.armBuzzer();
    const blocked = engine.buzz({ socketId: 'sock-t4' });
    expect(blocked.ok).toBe(false);
    expect(blocked.falseStart).toBe(true);

    // Advance past 1500ms cooldown -> buzz succeeds
    advanceMs(FALSE_START_COOLDOWN_MS);
    const allowed = engine.buzz({ socketId: 'sock-t4' });
    expect(allowed.ok).toBe(true);
    expect(allowed.position).toBe(1);
  });

  it('passes buzz to 2nd fastest team, locks out 1st team, and restarts answer timer', () => {
    const { engine, advanceMs } = createTestHarness();

    engine.joinTeam({
      teamId: 1,
      roomPin: '1000',
      playerName: 'P1',
      deviceId: 'd1',
      socketId: 's1',
    });
    engine.joinTeam({
      teamId: 2,
      roomPin: '1000',
      playerName: 'P2',
      deviceId: 'd2',
      socketId: 's2',
    });

    engine.setRoundMode('buzzer');
    engine.armBuzzer();

    engine.buzz({ socketId: 's1' });
    advanceMs(50);
    engine.buzz({ socketId: 's2' });

    // Drain 4 seconds from answer timer
    engine.tick(4000);
    expect(engine.getPublicState().timer.remainingMs).toBe(6000);

    // Pass to 2nd fastest
    const passRes = engine.passToNextBuzzer();
    expect(passRes.ok).toBe(true);

    const state = engine.getPublicState();
    expect(state.teams.find((t) => t.id === 1)?.lockedOut).toBe(true);
    expect(state.buzzQueue[0].passed).toBe(true);
    expect(state.activeBuzzTeamId).toBe(2);
    expect(state.overlay.type).toBe('buzz');
    expect(state.overlay.teamId).toBe(2);
    expect(state.timer.remainingMs).toBe(10000);
    expect(state.timer.running).toBe(true);
  });

  it('enforces Hot Seat lifeline rules for Audience Poll (30s) and Meet a Friend (120s)', () => {
    const { engine, sfxLog, lifelineRequests } = createTestHarness();

    engine.joinTeam({
      teamId: 1,
      roomPin: '1000',
      playerName: 'Alpha',
      deviceId: 'd1',
      socketId: 's1',
    });
    engine.joinTeam({
      teamId: 2,
      roomPin: '1000',
      playerName: 'Beta',
      deviceId: 'd2',
      socketId: 's2',
    });

    engine.setRoundMode('lifeline');
    engine.setHotSeatTeam(1);

    // Non-hot-seat team cannot request lifeline
    const deniedNonHot = engine.requestLifeline({
      socketId: 's2',
      lifelineId: 'audience_poll',
    });
    expect(deniedNonHot.ok).toBe(false);

    // Hot seat team requests Audience Poll
    const req1 = engine.requestLifeline({
      socketId: 's1',
      lifelineId: 'audience_poll',
    });
    expect(req1.ok).toBe(true);
    expect(lifelineRequests).toHaveLength(1);

    // Admin approves Audience Poll -> 30s timer, active status, lifeline SFX
    const approve1 = engine.approveLifelineRequest(lifelineRequests[0].id);
    expect(approve1.ok).toBe(true);

    let state = engine.getPublicState();
    expect(state.teams[0].lifelines.audience_poll).toBe('active');
    expect(state.timer.mode).toBe('audience_poll');
    expect(state.timer.durationSec).toBe(30);
    expect(state.timer.running).toBe(true);
    expect(state.audiencePoll.active).toBe(true);
    expect(state.overlay.type).toBe('lifeline');
    expect(state.overlay.lifelineId).toBe('audience_poll');
    expect(sfxLog).toContain('lifeline');

    // Admin updates poll chart percentages & shows chart on Display
    engine.updateAudiencePoll({
      percentages: { A: 12, B: 64, C: 18, D: 6 },
      showChartOnDisplay: true,
    });
    state = engine.getPublicState();
    expect(state.audiencePoll.percentages.B).toBe(64);
    expect(state.audiencePoll.showChartOnDisplay).toBe(true);

    // Dismissing lifeline marks it 'used'
    engine.dismissLifeline();
    state = engine.getPublicState();
    expect(state.teams[0].lifelines.audience_poll).toBe('used');
    expect(state.audiencePoll.active).toBe(false);
    expect(state.overlay.type).toBe('none');

    // Hot seat team requests Meet a Friend -> 120s (2-min) timer
    const req2 = engine.requestLifeline({
      socketId: 's1',
      lifelineId: 'meet_a_friend',
    });
    expect(req2.ok).toBe(true);
    engine.approveLifelineRequest(lifelineRequests[1].id);
    state = engine.getPublicState();
    expect(state.teams[0].lifelines.meet_a_friend).toBe('active');
    expect(state.timer.mode).toBe('meet_a_friend');
    expect(state.timer.durationSec).toBe(120);
    expect(state.meetFriend.active).toBe(true);
  });

  it('supports undo stack for scoring and lifeline toggles without losing devices', () => {
    const { engine } = createTestHarness();

    engine.joinTeam({
      teamId: 1,
      roomPin: '1000',
      playerName: 'Arun',
      deviceId: 'dev-1',
      socketId: 'sock-1',
    });

    engine.markCorrect(1, 10);
    engine.markWrong(1, -5, true);
    engine.setLifelineStatus(1, 'audience_poll', 'used');

    expect(engine.getPublicState().teams[0].score).toBe(5);
    expect(engine.getPublicState().teams[0].lifelines.audience_poll).toBe('used');
    expect(engine.getAdminState().undoCount).toBe(3);

    // Undo lifeline change
    engine.undoLastAction();
    expect(engine.getPublicState().teams[0].lifelines.audience_poll).toBe(
      'available'
    );

    // Undo markWrong
    engine.undoLastAction();
    expect(engine.getPublicState().teams[0].score).toBe(10);
    expect(engine.getPublicState().teams[0].lockedOut).toBe(false);

    // Undo markCorrect
    engine.undoLastAction();
    expect(engine.getPublicState().teams[0].score).toBe(0);
    // Live device still connected!
    expect(engine.getPublicState().teams[0].connectedDevices).toHaveLength(1);
    expect(engine.getPublicState().teams[0].connectedDevices[0].connected).toBe(
      true
    );
  });

  it('emits tick SFX on whole seconds 5, 4, 3, 2, 1 during timer countdown', () => {
    const { engine, sfxLog } = createTestHarness();

    engine.setTimer({
      durationSec: 7,
      label: 'Countdown',
      mode: 'question',
      autoStart: true,
    });

    // Step 100ms at a time for 7.2 seconds
    for (let i = 0; i < 72; i++) {
      engine.tick(100);
    }

    const ticks = sfxLog.filter((c) => c === 'tick');
    expect(ticks).toHaveLength(5);
    expect(engine.getPublicState().timer.remainingMs).toBe(0);
    expect(engine.getPublicState().timer.running).toBe(false);
  });

  it('sanitizes PublicGameState with zero spoilers, no adminPassword, and no tiebreaker bank', () => {
    const { engine } = createTestHarness();

    engine.pushQuestion('q-life-1', false);

    const pub = engine.getPublicState();
    const pubJson = JSON.stringify(pub);

    expect(pub.activeQuestion).not.toBeNull();
    expect(pub.activeQuestion?.correctAnswer).toBeUndefined();
    expect('hostNotes' in (pub.activeQuestion as object)).toBe(false);
    expect('cueNotes' in (pub.activeQuestion as object)).toBe(false);
    expect('questions' in (pub as object)).toBe(false);
    expect(pubJson).not.toContain('one2026');
    expect(pubJson).not.toContain('q-tie-1');

    // Admin state has full spoilers and tiebreaker bank
    const admin = engine.getAdminState();
    expect(admin.activeQuestionFull?.correctAnswer).toBe('B');
    expect(admin.questions.some((q) => q.bank === 'tiebreaker')).toBe(true);

    // After revealAnswer(), PublicQuestion includes correctAnswer
    engine.revealAnswer();
    const pubAfterReveal = engine.getPublicState();
    expect(pubAfterReveal.answerRevealed).toBe(true);
    expect(pubAfterReveal.activeQuestion?.correctAnswer).toBe('B');
  });

  it('loads real bilingual Round 1, Lifeline, open-ended Buzzer, and Tie-Breaker banks and hides answerText before reveal', () => {
    const { engine } = createTestHarness();
    const questions = engine.getAdminState().questions;

    const round1 = questions.filter((q) => q.bank === 'round1');
    const lifeline = questions.filter((q) => q.bank === 'lifeline');
    const buzzer = questions.filter((q) => q.bank === 'buzzer');
    const tiebreaker = questions.filter((q) => q.bank === 'tiebreaker');

    expect(round1).toHaveLength(7);
    expect(lifeline).toHaveLength(12);
    expect(buzzer).toHaveLength(6);
    expect(tiebreaker).toHaveLength(48);
    expect(round1[0].questionMalayalam).toBeTruthy();
    expect(round1[0].optionsMalayalam?.C).toBe('മിഥുൻ പോൾ');
    expect(round1[0].teamLabel).toBe('Mock');

    // Push open-ended Buzzer question -> answerText must be hidden before reveal
    engine.pushQuestion('q-buzz-1', true);
    const pubBefore = engine.getPublicState();
    expect(pubBefore.activeQuestion?.id).toBe('q-buzz-1');
    expect(pubBefore.activeQuestion?.answerText).toBeUndefined();
    expect(JSON.stringify(pubBefore.activeQuestion)).not.toContain('Abode');

    // Admin always sees answerText
    expect(engine.getAdminState().activeQuestionFull?.answerText).toBe('Abode');

    // After revealAnswer(), PublicQuestion exposes answerText
    engine.revealAnswer();
    const pubAfter = engine.getPublicState();
    expect(pubAfter.activeQuestion?.answerText).toBe('Abode');
  });

  it('exports and imports full show state cleanly', () => {
    const { engine } = createTestHarness();

    engine.adjustScore(1, 35);
    engine.adjustScore(5, 20);
    engine.setLifelineStatus(1, 'meet_a_friend', 'used');
    engine.setRoundMode('buzzer');
    engine.pushQuestion('q-buzz-2', false);

    const exported = engine.exportState();

    const { engine: freshEngine } = createTestHarness();
    const importRes = freshEngine.importState(exported);
    expect(importRes.ok).toBe(true);

    const restored = freshEngine.getAdminState();
    expect(restored.roundMode).toBe('buzzer');
    expect(restored.teams.find((t) => t.id === 1)?.score).toBe(35);
    expect(restored.teams.find((t) => t.id === 5)?.score).toBe(20);
    expect(
      restored.teams.find((t) => t.id === 1)?.lifelines.meet_a_friend
    ).toBe('used');
    expect(restored.activeQuestionFull?.id).toBe('q-buzz-2');
    expect(restored.questions).toHaveLength(73);
  });
});
