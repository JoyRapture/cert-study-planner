// js/views/schedule.js
// Weekly Schedule View & Built-in Dual Study Timers (Routine 50+70m & Mock 90m/60q)

(function (global) {
  'use strict';

  const { escapeHtml, formatDateKorean, formatSeconds, getTodayDateStr, icon } = global.CertUtils;

  const viewState = {
    selectedWeek: 'all', // 'all' | weekNumber
    statusFilter: 'all', // 'all' | 'pending' | 'done'
    timerExpanded: true
  };

  function renderTimerPanel(exam) {
    const ts = global.CertTimer.getState();
    const isRoutine = ts.mode === 'routine';
    const totalSec = isRoutine
      ? (ts.routinePhase === 1 ? ts.routinePhase1Min : ts.routinePhase2Min) * 60
      : ts.mockTotalMin * 60;
    const remainSec = isRoutine ? ts.routineRemainingSec : ts.mockRemainingSec;
    const progress = totalSec > 0 ? Math.max(0, Math.min(1, remainSec / totalSec)) : 0;
    const radius = 82;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - progress);

    const flaggedCount = ts.mockQuestionStates.filter((s) => s === 2).length;
    const remainingQ = Math.max(0, ts.mockTotalQuestions - ts.mockSolvedCount);
    const secPerRemQ = remainingQ > 0 ? Math.round(ts.mockRemainingSec / remainingQ) : 0;

    return `
      <section class="timer-panel" id="schedule-timer-panel">
        <div class="timer-top-row">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <h2 class="card-title">${icon('timer')} 집중 학습 타이머</h2>
            <div class="pill-tabs">
              <button type="button" class="pill-tab ${isRoutine ? 'active' : ''}" data-action="timer-mode" data-mode="routine">
                평일 루틴 (${ts.routinePhase1Min}+${ts.routinePhase2Min}분)
              </button>
              <button type="button" class="pill-tab ${!isRoutine ? 'active' : ''}" data-action="timer-mode" data-mode="mock">
                실전 모의고사 (${ts.mockTotalMin}분 · ${ts.mockTotalQuestions}문항)
              </button>
            </div>
          </div>
          <button type="button" class="btn btn-xs btn-ghost" data-action="toggle-timer-panel">
            ${viewState.timerExpanded ? '타이머 접기 ▲' : '타이머 펼치기 ▼'}
          </button>
        </div>

        ${
          viewState.timerExpanded
            ? `
              <div class="timer-body">
                <div class="timer-dial-wrap">
                  <div class="timer-ring-box">
                    <svg class="timer-ring-svg" viewBox="0 0 190 190">
                      <circle class="timer-ring-bg" cx="95" cy="95" r="${radius}"></circle>
                      <circle class="timer-ring-progress" id="timer-ring-progress" cx="95" cy="95" r="${radius}"
                        stroke-dasharray="${circumference.toFixed(2)}"
                        stroke-dashoffset="${dashOffset.toFixed(2)}"></circle>
                    </svg>
                    <div class="timer-ring-center">
                      <div class="timer-clock" id="timer-clock-display">${formatSeconds(remainSec)}</div>
                      <div class="timer-phase-label" id="timer-phase-display">
                        ${
                          isRoutine
                            ? `${ts.routinePhase}단계 · ${escapeHtml(ts.routinePhase === 1 ? ts.routinePhase1Label : ts.routinePhase2Label)}`
                            : `실전 모의고사 · ${ts.mockSolvedCount}/${ts.mockTotalQuestions}문항`
                        }
                      </div>
                    </div>
                  </div>
                  <div class="timer-controls">
                    <button type="button" class="btn ${ts.running ? 'btn-secondary' : 'btn-accent'}" data-action="timer-toggle" id="timer-toggle-btn">
                      ${ts.running ? `${icon('pause', 'sm')} 일시정지` : `${icon('play', 'sm')} 시작`}
                    </button>
                    <button type="button" class="btn btn-secondary" data-action="timer-reset">
                      ${icon('rotate', 'sm')} 초기화
                    </button>
                  </div>
                </div>

                <div class="timer-side-panel">
                  ${
                    isRoutine
                      ? `
                        <div class="routine-phases">
                          <button type="button" class="phase-card ${ts.routinePhase === 1 ? 'active' : ''}" data-action="timer-routine-phase" data-phase="1">
                            <div class="phase-card-num">PHASE 1</div>
                            <div class="phase-card-name">${escapeHtml(ts.routinePhase1Label)}</div>
                            <div class="phase-card-min">${ts.routinePhase1Min}분 집중</div>
                          </button>
                          <button type="button" class="phase-card ${ts.routinePhase === 2 ? 'active' : ''}" data-action="timer-routine-phase" data-phase="2">
                            <div class="phase-card-num">PHASE 2</div>
                            <div class="phase-card-name">${escapeHtml(ts.routinePhase2Label)}</div>
                            <div class="phase-card-min">${ts.routinePhase2Min}분 암기·정리</div>
                          </button>
                        </div>
                        <p class="page-subtitle" style="margin:0;">
                          총 <strong>${ts.routinePhase1Min + ts.routinePhase2Min}분</strong> 루틴 프리셋입니다. 1단계 종료 시 알림음과 함께 2단계로 자동 전환되며, 다른 탭으로 이동해도 타이머는 상단 바에서 계속 유지됩니다. (시험 설정에서 시간 변경 가능)
                        </p>
                      `
                      : `
                        <div class="mock-pace-row">
                          <div>
                            <strong style="font-size:14.5px;">문항 진행 체크 (${ts.mockSolvedCount} / ${ts.mockTotalQuestions})</strong>
                            <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                              남은 문항 ${remainingQ}개 · 문항당 여유 <strong>${formatSeconds(secPerRemQ)}</strong> ${flaggedCount > 0 ? `· 재확인 플래그 <strong style="color:var(--warning)">${flaggedCount}개</strong>` : ''}
                            </div>
                          </div>
                          <div style="display:flex;align-items:center;gap:6px;">
                            <button type="button" class="btn btn-xs btn-secondary" data-action="mock-q-quick" data-delta="-1">-1</button>
                            <button type="button" class="btn btn-xs btn-accent" data-action="mock-q-quick" data-delta="1">+1 완료</button>
                            <button type="button" class="btn btn-xs btn-secondary" data-nav="dumps">점수 기록 →</button>
                          </div>
                        </div>
                        <div class="mock-q-grid" id="mock-q-grid" title="클릭: 풀이 완료(초록) → 재확인(주황) → 미풀이">
                          ${ts.mockQuestionStates
                            .map((st, idx) => {
                              const cls = st === 1 ? 'solved' : st === 2 ? 'flagged' : '';
                              return `<button type="button" class="mock-q-dot ${cls}" data-action="mock-q-dot" data-q-index="${idx}">${idx + 1}</button>`;
                            })
                            .join('')}
                        </div>
                        <div style="font-size:11.5px;color:var(--text-muted);display:flex;gap:12px;flex-wrap:wrap;">
                          <span>번호 클릭: 1회 <strong style="color:var(--brand-accent)">완료</strong> · 2회 <strong style="color:var(--warning)">재확인 플래그</strong> · 3회 해제</span>
                        </div>
                      `
                  }
                </div>
              </div>
            `
            : ''
        }
      </section>
    `;
  }

  function renderDayCard(day, todayStr) {
    const isToday = day.date === todayStr;
    const totalTasks = day.tasks.length;
    const doneTasks = day.tasks.filter((t) => t.done).length;
    const allDone = !day.isOffDay && totalTasks > 0 && doneTasks === totalTasks;

    const cardClasses = [
      'day-card',
      isToday ? 'today' : '',
      day.isOffDay ? 'off-day' : '',
      day.isExamDay ? 'exam-day' : '',
      allDone ? 'all-done' : ''
    ]
      .filter(Boolean)
      .join(' ');

    return `
      <article class="${cardClasses}" data-day-card="${escapeHtml(day.id)}">
        <div class="day-card-head">
          <div class="day-date-row">
            <span class="day-date-label">${escapeHtml(formatDateKorean(day.date))}</span>
            ${isToday ? '<span class="badge badge-primary">TODAY</span>' : ''}
            ${
              day.isOffDay
                ? '<span class="badge badge-warning">🌿 휴무</span>'
                : day.isExamDay
                ? '<span class="badge badge-navy">🎯 D-Day</span>'
                : `<span class="badge badge-neutral">${escapeHtml(day.hoursLabel || '학습')}</span>`
            }
            ${allDone ? '<span class="badge badge-success">완료</span>' : ''}
          </div>
          <div style="display:flex;align-items:center;gap:2px;">
            ${
              !day.isOffDay && totalTasks > 0
                ? `<button type="button" class="icon-btn" data-action="toggle-day-all" data-day-id="${escapeHtml(day.id)}" title="전체 완료 토글">${icon('check', 'sm')}</button>`
                : ''
            }
            <button type="button" class="icon-btn" data-action="edit-day" data-day-id="${escapeHtml(day.id)}" title="일정 편집">${icon('edit', 'sm')}</button>
          </div>
        </div>

        ${
          day.isOffDay
            ? `
              <div style="padding:10px 12px;border-radius:var(--radius-sm);background:rgba(245,158,11,0.1);font-size:13px;font-weight:600;color:var(--text-secondary);">
                ${escapeHtml(day.offReason || '휴무일 — 공부 제외')}
              </div>
            `
            : `
              <div class="task-list">
                ${day.tasks
                  .map(
                    (t) => `
                      <div class="task-item ${t.done ? 'done' : ''}">
                        <input type="checkbox" class="task-checkbox" data-action="toggle-task" data-day-id="${escapeHtml(day.id)}" data-task-id="${escapeHtml(t.id)}" ${t.done ? 'checked' : ''} />
                        <span class="task-text">${escapeHtml(t.text)}</span>
                        <button type="button" class="task-del-btn" data-action="delete-task" data-day-id="${escapeHtml(day.id)}" data-task-id="${escapeHtml(t.id)}" title="할 일 삭제">${icon('close', 'sm')}</button>
                      </div>
                    `
                  )
                  .join('')}
              </div>

              <form class="day-add-task-row" data-action="add-task-form" data-day-id="${escapeHtml(day.id)}">
                <input type="text" class="input" name="taskText" placeholder="+ 세부 할 일 추가..." autocomplete="off" />
                <button type="submit" class="btn btn-xs btn-secondary">추가</button>
              </form>
            `
        }

        <input type="text" class="day-memo-input" data-action="day-memo" data-day-id="${escapeHtml(day.id)}" value="${escapeHtml(day.memo || '')}" placeholder="간단 메모 기록..." />
      </article>
    `;
  }

  function render(exam) {
    const todayStr = getTodayDateStr();
    const weeksSet = Array.from(new Set(exam.schedule.map((d) => d.week))).sort((a, b) => a - b);

    const filteredDays = exam.schedule.filter((day) => {
      if (viewState.selectedWeek !== 'all' && day.week !== Number(viewState.selectedWeek)) return false;
      if (viewState.statusFilter === 'pending') {
        if (day.isOffDay) return false;
        return day.tasks.length === 0 || day.tasks.some((t) => !t.done);
      }
      if (viewState.statusFilter === 'done') {
        return !day.isOffDay && day.tasks.length > 0 && day.tasks.every((t) => t.done);
      }
      return true;
    });

    const groupedByWeek = {};
    filteredDays.forEach((d) => {
      if (!groupedByWeek[d.week]) groupedByWeek[d.week] = [];
      groupedByWeek[d.week].push(d);
    });

    const renderedWeeks = Object.keys(groupedByWeek)
      .map(Number)
      .sort((a, b) => a - b);

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">학습 일정 &amp; 타이머</h1>
          <p class="page-subtitle">${escapeHtml(exam.title)} · 주차별 스케줄 체크, 휴무일 관리 및 내장 타이머</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-primary" data-action="add-day">
            ${icon('plus', 'sm')} 일정 추가
          </button>
        </div>
      </div>

      ${renderTimerPanel(exam)}

      <div class="filter-toolbar">
        <div class="pill-tabs">
          <button type="button" class="pill-tab ${viewState.selectedWeek === 'all' ? 'active' : ''}" data-action="schedule-week" data-week="all">전체 주차</button>
          ${weeksSet
            .map(
              (w) => `
                <button type="button" class="pill-tab ${String(viewState.selectedWeek) === String(w) ? 'active' : ''}" data-action="schedule-week" data-week="${w}">${w}주차</button>
              `
            )
            .join('')}
        </div>

        <div class="pill-tabs">
          <button type="button" class="pill-tab ${viewState.statusFilter === 'all' ? 'active' : ''}" data-action="schedule-status" data-status="all">전체</button>
          <button type="button" class="pill-tab ${viewState.statusFilter === 'pending' ? 'active' : ''}" data-action="schedule-status" data-status="pending">진행 중</button>
          <button type="button" class="pill-tab ${viewState.statusFilter === 'done' ? 'active' : ''}" data-action="schedule-status" data-status="done">완료</button>
        </div>
      </div>

      ${
        renderedWeeks.length > 0
          ? renderedWeeks
              .map((weekNum) => {
                const weekAllDays = exam.schedule.filter((d) => d.week === weekNum);
                const wTotal = weekAllDays.reduce((a, d) => a + d.tasks.length, 0);
                const wDone = weekAllDays.reduce((a, d) => a + d.tasks.filter((t) => t.done).length, 0);
                const wPct = wTotal > 0 ? Math.round((wDone / wTotal) * 100) : 0;
                const title = (exam.weekTitles && exam.weekTitles[weekNum]) || `${weekNum}주차 학습 플랜`;

                return `
                  <section class="week-section">
                    <div class="week-header">
                      <h2 class="week-title">${escapeHtml(title)}</h2>
                      <div class="week-progress-inline">
                        <div class="progress-track"><div class="progress-fill" style="width:${wPct}%"></div></div>
                        <span style="font-size:12px;font-weight:700;color:var(--text-muted);white-space:nowrap;">${wDone}/${wTotal} (${wPct}%)</span>
                      </div>
                    </div>
                    <div class="schedule-grid">
                      ${groupedByWeek[weekNum].map((day) => renderDayCard(day, todayStr)).join('')}
                    </div>
                  </section>
                `;
              })
              .join('')
          : `
            <div class="empty-state">
              <h3>표시할 학습 일정이 없습니다</h3>
              <p>필터를 변경하거나 새로운 학습 날짜를 추가해 보세요.</p>
              <button type="button" class="btn btn-primary" data-action="add-day">${icon('plus', 'sm')} 새 일정 추가</button>
            </div>
          `
      }
    `;
  }

  function updateTimerDisplayOnly() {
    const ts = global.CertTimer.getState();
    const clockEl = document.getElementById('timer-clock-display');
    const phaseEl = document.getElementById('timer-phase-display');
    const ringEl = document.getElementById('timer-ring-progress');
    if (!clockEl) return;

    const isRoutine = ts.mode === 'routine';
    const totalSec = isRoutine
      ? (ts.routinePhase === 1 ? ts.routinePhase1Min : ts.routinePhase2Min) * 60
      : ts.mockTotalMin * 60;
    const remainSec = isRoutine ? ts.routineRemainingSec : ts.mockRemainingSec;
    const progress = totalSec > 0 ? Math.max(0, Math.min(1, remainSec / totalSec)) : 0;
    const circumference = 2 * Math.PI * 82;

    clockEl.textContent = formatSeconds(remainSec);
    if (phaseEl) {
      phaseEl.textContent = isRoutine
        ? `${ts.routinePhase}단계 · ${ts.routinePhase === 1 ? ts.routinePhase1Label : ts.routinePhase2Label}`
        : `실전 모의고사 · ${ts.mockSolvedCount}/${ts.mockTotalQuestions}문항`;
    }
    if (ringEl) {
      ringEl.setAttribute('stroke-dashoffset', (circumference * (1 - progress)).toFixed(2));
    }
  }

  global.ViewSchedule = {
    viewState,
    render,
    updateTimerDisplayOnly
  };
})(window);
