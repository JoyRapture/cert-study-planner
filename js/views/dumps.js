// js/views/dumps.js
// Practice Test (Dump) Multi-Round Score Tracker & Interactive SVG Progress Charts

(function (global) {
  'use strict';

  const { escapeHtml, icon } = global.CertUtils;

  const ROUND_COLORS = ['#64748B', '#0EA5E9', '#22C55E', '#8B5CF6', '#F59E0B'];

  const viewState = {
    chartMode: 'bar' // 'bar' | 'line'
  };

  function renderBarChart(exam, roundCount) {
    const tests = exam.practiceTests;
    const targetRate = exam.targetPassRate || 90;
    const w = Math.max(540, tests.length * 92 + 70);
    const h = 250;
    const padL = 44;
    const padR = 20;
    const padT = 22;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const yForPct = (pct) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;
    const targetY = yForPct(targetRate);

    const gridLines = [0, 25, 50, 75, 100]
      .map((val) => {
        const y = yForPct(val);
        return `
          <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--border)" stroke-width="1" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="var(--text-muted)" font-size="11">${val}%</text>
        `;
      })
      .join('');

    const groupW = tests.length > 0 ? plotW / tests.length : plotW;
    const barGap = 4;
    const maxGroupInner = Math.min(groupW - 18, roundCount * 22);
    const barW = Math.max(10, (maxGroupInner - barGap * (roundCount - 1)) / roundCount);

    const barsSvg = tests
      .map((pt, tIdx) => {
        const cx = padL + groupW * tIdx + groupW / 2;
        const startX = cx - (barW * roundCount + barGap * (roundCount - 1)) / 2;
        const totalQ = pt.totalQuestions || exam.mockQuestionCount || 60;

        const rects = Array.from({ length: roundCount }, (_, rIdx) => {
          const score = pt.rounds[rIdx];
          const bx = startX + rIdx * (barW + barGap);
          if (score === null || score === undefined) {
            return `<rect x="${bx}" y="${yForPct(3)}" width="${barW}" height="${plotH - (yForPct(3) - padT)}" rx="3" fill="var(--border)" opacity="0.35"><title>${escapeHtml(pt.name)} ${rIdx + 1}회독: 미기록</title></rect>`;
          }
          const pct = Math.round((score / totalQ) * 1000) / 10;
          const by = yForPct(pct);
          const bh = Math.max(2, padT + plotH - by);
          const color = ROUND_COLORS[rIdx % ROUND_COLORS.length];
          return `
            <g>
              <rect x="${bx}" y="${by}" width="${barW}" height="${bh}" rx="4" fill="${color}">
                <title>${escapeHtml(pt.name)} ${rIdx + 1}회독: ${score}/${totalQ} (${pct}%)</title>
              </rect>
              ${
                bh > 18
                  ? `<text x="${bx + barW / 2}" y="${by - 4}" text-anchor="middle" fill="var(--text-secondary)" font-size="9.5" font-weight="700">${Math.round(pct)}</text>`
                  : ''
              }
            </g>
          `;
        }).join('');

        const shortName = pt.name
          .replace('실전 테스트 ', '')
          .replace('[강의A] ', 'A-')
          .replace('[강의B] ', 'B-')
          .replace(': Practice Test', '')
          .replace('Real Exam ', 'Real ')
          .replace('Additional 1 (JAN 2026 Zurich)', 'Zurich1')
          .replace('Additional 2 (NOV 2026 Zurich)', 'Zurich2');
        return `
          ${rects}
          <text x="${cx}" y="${h - 14}" text-anchor="middle" fill="var(--text-secondary)" font-size="11.5" font-weight="700">${escapeHtml(shortName)}</text>
        `;
      })
      .join('');

    return `
      <svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="회차별 회독 점수 막대 그래프">
        ${gridLines}
        ${barsSvg}
        <line x1="${padL}" y1="${targetY}" x2="${w - padR}" y2="${targetY}" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="6 4" />
        <rect x="${w - padR - 82}" y="${targetY - 20}" width="80" height="17" rx="4" fill="var(--danger)" />
        <text x="${w - padR - 42}" y="${targetY - 8}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="700">목표 ${targetRate}%</text>
      </svg>
    `;
  }

  function renderLineChart(exam, roundCount, roundAvgs) {
    const targetRate = exam.targetPassRate || 90;
    const w = 560;
    const h = 250;
    const padL = 48;
    const padR = 32;
    const padT = 24;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const yForPct = (pct) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;
    const targetY = yForPct(targetRate);

    const gridLines = [0, 25, 50, 75, 100]
      .map((val) => {
        const y = yForPct(val);
        return `
          <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="var(--border)" stroke-width="1" />
          <text x="${padL - 10}" y="${y + 4}" text-anchor="end" fill="var(--text-muted)" font-size="11">${val}%</text>
        `;
      })
      .join('');

    const stepX = roundCount > 1 ? plotW / (roundCount - 1) : 0;
    const points = [];
    const labelsAndNodes = Array.from({ length: roundCount }, (_, rIdx) => {
      const x = roundCount > 1 ? padL + stepX * rIdx : padL + plotW / 2;
      const avg = roundAvgs[rIdx];
      let nodeSvg = '';
      if (avg !== null) {
        const y = yForPct(avg);
        points.push(`${x},${y}`);
        nodeSvg = `
          <circle cx="${x}" cy="${y}" r="6" fill="var(--bg-surface)" stroke="var(--brand-accent)" stroke-width="3">
            <title>${rIdx + 1}회독 평균: ${avg}%</title>
          </circle>
          <text x="${x}" y="${y - 12}" text-anchor="middle" fill="var(--text-primary)" font-size="12" font-weight="800">${avg}%</text>
        `;
      } else {
        nodeSvg = `
          <circle cx="${x}" cy="${yForPct(0)}" r="4" fill="var(--border)" />
          <text x="${x}" y="${yForPct(0) - 10}" text-anchor="middle" fill="var(--text-muted)" font-size="11">미기록</text>
        `;
      }
      return `
        ${nodeSvg}
        <text x="${x}" y="${h - 14}" text-anchor="middle" fill="var(--text-secondary)" font-size="12" font-weight="700">${rIdx + 1}회독</text>
      `;
    }).join('');

    const polyline =
      points.length >= 2
        ? `<polyline fill="none" stroke="var(--brand-accent)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" points="${points.join(' ')}" />`
        : '';

    return `
      <svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="회독별 평균 상승 꺾은선 그래프">
        ${gridLines}
        <line x1="${padL}" y1="${targetY}" x2="${w - padR}" y2="${targetY}" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="6 4" />
        <rect x="${w - padR - 82}" y="${targetY - 20}" width="80" height="17" rx="4" fill="var(--danger)" />
        <text x="${w - padR - 42}" y="${targetY - 8}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="700">목표 ${targetRate}%</text>
        ${polyline}
        ${labelsAndNodes}
      </svg>
    `;
  }

  function render(exam) {
    const roundCount = Math.max(3, exam.roundCount || 3);
    const targetRate = exam.targetPassRate || 90;

    // Compute per-round averages
    const roundAvgs = Array.from({ length: roundCount }, (_, rIdx) => {
      const vals = [];
      exam.practiceTests.forEach((pt) => {
        const s = pt.rounds[rIdx];
        const totalQ = pt.totalQuestions || exam.mockQuestionCount || 60;
        if (s !== null && s !== undefined && !isNaN(s)) {
          vals.push((s / totalQ) * 100);
        }
      });
      if (!vals.length) return null;
      return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
    });

    const stats = global.CertStore.computeExamStats(exam);

    const totalAllQuestions = exam.practiceTests.reduce((sum, pt) => sum + (pt.totalQuestions || 0), 0);

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">덤프 회독 트래커</h1>
          <p class="page-subtitle">${escapeHtml(exam.title)} · 총 ${exam.practiceTests.length}세트 (${totalAllQuestions}문항) × ${roundCount}회독 · 목표 합격선 ${targetRate}%</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-accent" data-action="open-udemy-analyzer">
            📥 유데미 풀이 분석·자동 기록
          </button>
          <button type="button" class="btn btn-secondary" data-action="add-practice-round">
            ${icon('plus', 'sm')} ${roundCount + 1}회독 열 추가
          </button>
          <button type="button" class="btn btn-primary" data-action="add-practice-test">
            ${icon('plus', 'sm')} 테스트 회차 추가
          </button>
        </div>
      </div>

      <!-- Summary KPIs -->
      <section class="dump-summary-grid">
        ${[0, 1, 2]
          .map((rIdx) => {
            const avg = roundAvgs[rIdx];
            const ok = avg !== null && avg >= targetRate;
            return `
              <div class="kpi-card">
                <div class="kpi-top">
                  <span>${rIdx + 1}회독 평균 정답률</span>
                  <span class="legend-dot" style="background:${ROUND_COLORS[rIdx]}"></span>
                </div>
                <div class="kpi-value" style="color:${avg === null ? 'var(--text-muted)' : ok ? 'var(--success)' : 'var(--text-primary)'}">
                  ${avg !== null ? `${avg}%` : '-'}
                </div>
                <div class="kpi-sub">${ok ? '목표 합격선 돌파! 🏆' : avg !== null ? `목표까지 ${(targetRate - avg).toFixed(1)}%p` : '점수 입력 대기 중'}</div>
              </div>
            `;
          })
          .join('')}
        <div class="kpi-card">
          <div class="kpi-top">
            <span>합격선(${targetRate}%) 도달</span>
            ${icon('award', 'sm')}
          </div>
          <div class="kpi-value">${stats.passedTestsCount} / ${stats.totalTestsCount}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${stats.totalTestsCount > 0 ? Math.round((stats.passedTestsCount / stats.totalTestsCount) * 100) : 0}%"></div></div>
          <div class="kpi-sub">최고 점수 기준 목표 달성 세트</div>
        </div>
      </section>

      <!-- Chart Card -->
      <section class="card chart-card">
        <div class="card-header">
          <h2 class="card-title">${icon('chart')} 회독별 점수 상승 그래프</h2>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${viewState.chartMode === 'bar' ? 'active' : ''}" data-action="dump-chart-mode" data-mode="bar">회차별 비교</button>
            <button type="button" class="pill-tab ${viewState.chartMode === 'line' ? 'active' : ''}" data-action="dump-chart-mode" data-mode="line">회독 평균 추이</button>
          </div>
        </div>
        <div class="chart-wrap">
          ${viewState.chartMode === 'bar' ? renderBarChart(exam, roundCount) : renderLineChart(exam, roundCount, roundAvgs)}
        </div>
        <div class="chart-legend">
          ${Array.from({ length: roundCount }, (_, rIdx) => `
            <span class="legend-item">
              <span class="legend-dot" style="background:${ROUND_COLORS[rIdx % ROUND_COLORS.length]}"></span>
              <span>${rIdx + 1}회독</span>
            </span>
          `).join('')}
          <span class="legend-item">
            <span class="legend-dot" style="background:var(--danger)"></span>
            <span>목표 합격선 (${targetRate}%)</span>
          </span>
        </div>
      </section>

      <!-- Score Table -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">회차별 맞힌 문항 수 입력</h2>
            <p class="page-subtitle">각 회독 칸에 맞힌 개수(예: 54)를 입력하면 정답률(%)과 목표 달성 여부가 자동 계산됩니다.</p>
          </div>
        </div>

        <div class="dump-table-wrap">
          <table class="dump-table">
            <thead>
              <tr>
                <th>테스트 회차</th>
                ${Array.from({ length: roundCount }, (_, rIdx) => `<th>${rIdx + 1}회독</th>`).join('')}
                <th>목표(${targetRate}%)</th>
                <th>메모</th>
                <th style="width:44px;"></th>
              </tr>
            </thead>
            <tbody>
              ${exam.practiceTests
                .map((pt) => {
                  const totalQ = pt.totalQuestions || exam.mockQuestionCount || 60;
                  const numericScores = (pt.rounds || []).filter((v) => v !== null && v !== undefined && !isNaN(v));
                  const bestPct = numericScores.length > 0 ? Math.round((Math.max(...numericScores) / totalQ) * 1000) / 10 : null;
                  const reached = bestPct !== null && bestPct >= targetRate;

                  return `
                    <tr>
                      <td>
                        ${pt.courseGroup ? `<div style="margin-bottom:3px;"><span class="badge badge-neutral" style="font-size:10.5px;">${escapeHtml(pt.courseGroup)}</span></div>` : ''}
                        <strong>${escapeHtml(pt.name)}</strong>
                        <div style="font-size:11.5px;color:var(--text-muted);">${totalQ}문항 기준</div>
                      </td>
                      ${Array.from({ length: roundCount }, (_, rIdx) => {
                        const val = pt.rounds[rIdx];
                        const hasVal = val !== null && val !== undefined;
                        const pct = hasVal ? Math.round((val / totalQ) * 1000) / 10 : null;
                        const pctCls = pct === null ? '' : pct >= targetRate ? 'pass' : pct >= targetRate - 15 ? 'close' : 'low';
                        return `
                          <td>
                            <div class="dump-score-cell">
                              <input type="number" class="score-input" min="0" max="${totalQ}" placeholder="-"
                                value="${hasVal ? val : ''}"
                                data-action="practice-score" data-test-id="${escapeHtml(pt.id)}" data-round-idx="${rIdx}" />
                              <span class="score-pct ${pctCls}">${pct !== null ? `${pct}%` : ''}</span>
                            </div>
                          </td>
                        `;
                      }).join('')}
                      <td>
                        ${
                          bestPct === null
                            ? '<span class="badge badge-neutral">미응시</span>'
                            : reached
                            ? `<span class="badge badge-success">목표 달성 🏆</span>`
                            : `<span class="badge badge-warning">최고 ${bestPct}%</span>`
                        }
                      </td>
                      <td>
                        <input type="text" class="day-memo-input" style="min-width:130px;" placeholder="취약 파트 메모..."
                          value="${escapeHtml(pt.note || '')}"
                          data-action="practice-note" data-test-id="${escapeHtml(pt.id)}" />
                      </td>
                      <td>
                        <button type="button" class="icon-btn" data-action="delete-practice-test" data-test-id="${escapeHtml(pt.id)}" title="회차 삭제">
                          ${icon('trash', 'sm')}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  global.ViewDumps = {
    viewState,
    render
  };
})(window);
