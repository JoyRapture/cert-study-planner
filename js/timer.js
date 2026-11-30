// js/timer.js
// Persistent background dual-mode timer engine (Routine 50+70m & Mock 90m/60q)

(function (global) {
  'use strict';

  const tickListeners = new Set();
  let intervalId = null;

  const timerState = {
    mode: 'routine', // 'routine' | 'mock'
    running: false,
    // Routine Timer
    routinePhase: 1, // 1 or 2
    routinePhase1Min: 50,
    routinePhase2Min: 70,
    routinePhase1Label: '문제 풀이',
    routinePhase2Label: '오답·이론 암기',
    routineRemainingSec: 50 * 60,
    // Mock Exam Timer
    mockTotalMin: 90,
    mockTotalQuestions: 60,
    mockRemainingSec: 90 * 60,
    mockSolvedCount: 0,
    mockQuestionStates: [] // 0: unsolved, 1: solved, 2: flagged
  };

  function syncFromExam(exam, forceReset) {
    if (!exam) return;
    const p1 = Number(exam.routinePhase1Min) || 50;
    const p2 = Number(exam.routinePhase2Min) || 70;
    const mMin = Number(exam.mockDurationMin) || 90;
    const mQ = Number(exam.mockQuestionCount) || 60;

    timerState.routinePhase1Min = p1;
    timerState.routinePhase2Min = p2;
    timerState.routinePhase1Label = exam.routinePhase1Label || '문제 풀이';
    timerState.routinePhase2Label = exam.routinePhase2Label || '오답·이론 암기';
    timerState.mockTotalMin = mMin;
    timerState.mockTotalQuestions = mQ;

    if (forceReset || !timerState.running) {
      timerState.routinePhase = 1;
      timerState.routineRemainingSec = p1 * 60;
      timerState.mockRemainingSec = mMin * 60;
      timerState.mockSolvedCount = 0;
      timerState.mockQuestionStates = Array.from({ length: mQ }, () => 0);
    } else if (timerState.mockQuestionStates.length !== mQ) {
      timerState.mockQuestionStates = Array.from({ length: mQ }, (_, i) => timerState.mockQuestionStates[i] || 0);
    }
    emit();
  }

  function emit() {
    tickListeners.forEach((fn) => {
      try {
        fn(timerState);
      } catch (e) {
        console.error('Timer listener error:', e);
      }
    });
  }

  function subscribe(fn) {
    tickListeners.add(fn);
    return () => tickListeners.delete(fn);
  }

  function getState() {
    return timerState;
  }

  function setMode(mode) {
    if (mode !== 'routine' && mode !== 'mock') return;
    if (timerState.mode !== mode) {
      pause();
      timerState.mode = mode;
      emit();
    }
  }

  function setRoutinePhase(phase) {
    pause();
    timerState.routinePhase = phase === 2 ? 2 : 1;
    timerState.routineRemainingSec =
      (timerState.routinePhase === 1 ? timerState.routinePhase1Min : timerState.routinePhase2Min) * 60;
    emit();
  }

  function start() {
    if (timerState.running) return;
    timerState.running = true;
    intervalId = setInterval(() => {
      if (timerState.mode === 'routine') {
        if (timerState.routineRemainingSec > 0) {
          timerState.routineRemainingSec--;
        } else {
          global.CertUtils.playChime();
          if (timerState.routinePhase === 1) {
            timerState.routinePhase = 2;
            timerState.routineRemainingSec = timerState.routinePhase2Min * 60;
            global.CertUtils.showToast(
              `1단계(${timerState.routinePhase1Label}) 완료! 2단계(${timerState.routinePhase2Label})로 자동 전환됩니다.`,
              'success'
            );
          } else {
            pause();
            global.CertUtils.showToast('오늘의 루틴 타이머를 모두 완료했습니다! 고생하셨습니다 🎉', 'success');
          }
        }
      } else {
        if (timerState.mockRemainingSec > 0) {
          timerState.mockRemainingSec--;
        } else {
          pause();
          global.CertUtils.playChime();
          global.CertUtils.showToast('실전 모의고사 제한 시간이 종료되었습니다!', 'warning');
        }
      }
      emit();
    }, 1000);
    emit();
  }

  function pause() {
    timerState.running = false;
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    emit();
  }

  function toggle() {
    if (timerState.running) pause();
    else start();
  }

  function resetCurrent() {
    pause();
    if (timerState.mode === 'routine') {
      timerState.routineRemainingSec =
        (timerState.routinePhase === 1 ? timerState.routinePhase1Min : timerState.routinePhase2Min) * 60;
    } else {
      timerState.mockRemainingSec = timerState.mockTotalMin * 60;
      timerState.mockSolvedCount = 0;
      timerState.mockQuestionStates = Array.from({ length: timerState.mockTotalQuestions }, () => 0);
    }
    emit();
  }

  function cycleQuestionState(index) {
    if (index < 0 || index >= timerState.mockQuestionStates.length) return;
    // 0 -> 1 (solved) -> 2 (flagged) -> 0 (unsolved)
    timerState.mockQuestionStates[index] = (timerState.mockQuestionStates[index] + 1) % 3;
    timerState.mockSolvedCount = timerState.mockQuestionStates.filter((s) => s === 1).length;
    emit();
  }

  function adjustSolvedQuick(delta) {
    if (delta > 0) {
      const idx = timerState.mockQuestionStates.findIndex((s) => s === 0);
      if (idx >= 0) timerState.mockQuestionStates[idx] = 1;
    } else if (delta < 0) {
      for (let i = timerState.mockQuestionStates.length - 1; i >= 0; i--) {
        if (timerState.mockQuestionStates[i] === 1) {
          timerState.mockQuestionStates[i] = 0;
          break;
        }
      }
    }
    timerState.mockSolvedCount = timerState.mockQuestionStates.filter((s) => s === 1).length;
    emit();
  }

  global.CertTimer = {
    syncFromExam,
    subscribe,
    getState,
    setMode,
    setRoutinePhase,
    start,
    pause,
    toggle,
    resetCurrent,
    cycleQuestionState,
    adjustSolvedQuick
  };
})(window);
