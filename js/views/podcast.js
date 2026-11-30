// js/views/podcast.js
// Weakness Diagnosis & Auto-Updating 2-Host Audio Podcast Studio View

(function (global) {
  'use strict';

  const { escapeHtml, formatRichText, formatSeconds, icon } = global.CertUtils;

  function formatUpdatedTime(iso) {
    if (!iso) return '방금 업데이트됨';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '방금 업데이트됨';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss} 최신 반영`;
  }

  function render(exam) {
    const { episode } = global.CertPodcast.ensureFreshEpisode(exam, false);
    const ps = global.CertPodcast.getState();
    const { analysis, chapters, lines } = episode;
    const isPlayingActive = ps.playing && !ps.paused;
    const progressPct =
      lines.length > 0 && ps.currentLineIdx >= 0
        ? Math.round(((ps.currentLineIdx + 1) / lines.length) * 100)
        : 0;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">🎙️ 취약점 분석 &amp; 오답 팟캐스트</h1>
          <p class="page-subtitle">${escapeHtml(exam.title)} · 문제를 풀고 오답이 추가될 때마다 취약점을 재분석해 2인 대화형 오디오 팟캐스트를 자동 업데이트합니다.</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-accent" data-action="open-udemy-analyzer">
            📥 유데미 풀이 분석 → 팟캐스트 갱신
          </button>
        </div>
      </div>

      <!-- Studio Audio Player Hero Card -->
      <section class="podcast-hero">
        <div class="podcast-hero-top">
          <div>
            <div class="podcast-live-badges">
              <span class="badge" style="background:rgba(98,216,78,0.2);color:#62D84E;">✨ 자동 업데이트 · ${escapeHtml(formatUpdatedTime(episode.generatedAt))}</span>
              <span class="badge" style="background:rgba(255,255,255,0.14);color:#FFFFFF;">핵심 오답 ${episode.featuredCount}문항</span>
              <span class="badge" style="background:rgba(255,255,255,0.14);color:#FFFFFF;">예상 약 ${formatSeconds(episode.estSeconds)}</span>
            </div>
            <h2 class="podcast-ep-title">${escapeHtml(exam.title)} · ${escapeHtml(episode.modeLabel)}</h2>
            <p class="podcast-ep-sub">진행자 지수 &amp; 해설 코치 민준 · 출퇴근·산책 중 귀로 복습하는 맞춤형 오답 브리핑</p>
          </div>

          <div class="podcast-eq ${isPlayingActive ? 'active' : ''}" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span>
          </div>
        </div>

        <!-- Mode Selector -->
        <div class="podcast-mode-row">
          <button type="button" class="podcast-mode-btn ${ps.mode === 'focus' ? 'active' : ''}" data-action="podcast-mode" data-mode="focus">
            🔥 최우선 취약점 집중
          </button>
          <button type="button" class="podcast-mode-btn ${ps.mode === 'allReview' ? 'active' : ''}" data-action="podcast-mode" data-mode="allReview">
            📚 미암기 오답 전체
          </button>
          <button type="button" class="podcast-mode-btn ${ps.mode === 'brief' ? 'active' : ''}" data-action="podcast-mode" data-mode="brief">
            ⚡ 1분 초압축 브리핑
          </button>
        </div>

        <!-- Playback Progress -->
        <div class="podcast-progress-wrap">
          <div class="podcast-progress-track">
            <div class="podcast-progress-fill" id="podcast-progress-fill" style="width:${progressPct}%"></div>
          </div>
          <div class="podcast-progress-meta">
            <span id="podcast-line-counter">${ps.currentLineIdx >= 0 ? `${ps.currentLineIdx + 1} / ${lines.length} 대사 재생 중` : `총 ${lines.length}개 대사 준비 완료`}</span>
            <span>${progressPct}%</span>
          </div>
        </div>

        <!-- Controls -->
        <div class="podcast-controls-row">
          <div class="podcast-transport">
            <button type="button" class="podcast-ctrl-btn" data-action="podcast-prev" title="이전 대사">⏮</button>
            <button type="button" class="podcast-play-btn" data-action="podcast-toggle-play" id="podcast-play-btn">
              ${isPlayingActive ? `${icon('pause')} 일시정지` : `${icon('play')} ${ps.paused ? '이어 듣기' : '팟캐스트 재생'}`}
            </button>
            <button type="button" class="podcast-ctrl-btn" data-action="podcast-next" title="다음 대사">⏭</button>
            <button type="button" class="podcast-ctrl-btn" data-action="podcast-stop" title="정지">⏹</button>
          </div>

          <div class="podcast-speed-group">
            ${[0.85, 1.05, 1.25, 1.45]
              .map(
                (r) => `
                  <button type="button" class="podcast-speed-btn ${Math.abs(ps.rate - r) < 0.05 ? 'active' : ''}" data-action="podcast-rate" data-rate="${r}">
                    ${r}x
                  </button>
                `
              )
              .join('')}
          </div>

          <div class="podcast-export-group">
            <button type="button" class="podcast-ghost-btn" data-action="podcast-copy-script">📋 대본 복사</button>
            <button type="button" class="podcast-ghost-btn" data-action="podcast-download-script">💾 .txt 저장</button>
          </div>
        </div>

        <!-- Chapter Jump Chips -->
        <div class="podcast-chapters">
          ${chapters
            .map(
              (ch) => `
                <button type="button" class="podcast-chapter-chip" data-action="podcast-jump-line" data-line-idx="${ch.startIdx}">
                  ▶ ${escapeHtml(ch.title)}
                </button>
              `
            )
            .join('')}
        </div>
      </section>

      <!-- Weakness Diagnosis Section -->
      <section class="podcast-analysis-grid">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">🎯 취약 영역 위험도 랭킹</h2>
            <span class="badge badge-neutral">2중 오답·미암기·비중 종합</span>
          </div>
          <div class="weakness-rank-list">
            ${analysis.rankedDomains
              .map((d) => {
                const sevBadge =
                  d.severity === 'critical'
                    ? '<span class="badge badge-danger">🔴 집중 보완</span>'
                    : d.severity === 'warning'
                    ? '<span class="badge badge-warning">🟠 주의</span>'
                    : d.severity === 'watch'
                    ? '<span class="badge badge-primary">🔵 점검</span>'
                    : '<span class="badge badge-success">🟢 양호</span>';
                return `
                  <div class="weakness-rank-item" data-action="filter-domain-notes" data-domain-id="${escapeHtml(d.id)}" role="button" tabindex="0">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                      <strong style="font-size:13px;">영역 ${d.number}. ${escapeHtml(d.name)} <span style="color:var(--text-muted);font-weight:600;">(${d.weight}%)</span></strong>
                      ${sevBadge}
                    </div>
                    <div style="font-size:12px;color:var(--text-muted);margin-top:4px;display:flex;gap:10px;flex-wrap:wrap;">
                      <span>누적 오답 <strong>${d.totalNotes}건</strong></span>
                      <span>미암기 <strong>${d.unmasteredCount}건</strong></span>
                      ${d.doubleWrongCount > 0 ? `<span style="color:var(--danger);font-weight:700;">🔥 2중 오답 ${d.doubleWrongCount}건</span>` : ''}
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">🧠 실수 패턴 정밀 진단</h2>
            <span class="badge badge-primary">자동 패턴 감지</span>
          </div>
          ${
            analysis.patterns.length > 0
              ? `
                <div style="display:flex;flex-direction:column;gap:10px;">
                  ${analysis.patterns
                    .map(
                      (p) => `
                        <div class="pattern-card">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
                            <strong style="font-size:13.5px;">${escapeHtml(p.title)}</strong>
                            <span class="badge badge-warning">${p.count}문항</span>
                          </div>
                          <p style="margin:0;font-size:12.5px;color:var(--text-secondary);">${escapeHtml(p.advice)}</p>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              `
              : '<p class="page-subtitle">오답 데이터가 쌓이면 자주 틀리는 실수 패턴(함정 보기, 복수 선택, 명칭 암기)을 자동으로 진단해 드립니다.</p>'
          }
          <div style="margin-top:14px;padding:11px 13px;border-radius:var(--radius-sm);background:var(--brand-soft);font-size:12.5px;color:var(--text-secondary);">
            💡 <strong>자동 업데이트 안내:</strong> 유데미 풀이를 붙여넣거나 오답 노트에서 <code>+1</code>·신규 등록을 할 때마다 위 취약점 분석과 아래 팟캐스트 대본·음성이 즉시 새로 생성됩니다!
          </div>
        </div>
      </section>

      <!-- Synced 2-Host Interactive Transcript -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">📜 2인 대화형 팟캐스트 라이브 대본</h2>
            <p class="page-subtitle">원하는 말풍선을 클릭하면 그 지점부터 바로 음성 재생이 시작됩니다.</p>
          </div>
          <span class="badge badge-neutral">총 ${lines.length}개 대사</span>
        </div>

        <div class="transcript-list" id="podcast-transcript-list">
          ${renderTranscriptLines(lines, ps.currentLineIdx, isPlayingActive)}
        </div>
      </section>
    `;
  }

  function renderTranscriptLines(lines, activeIdx, isPlayingActive) {
    let lastChapter = '';
    return lines
      .map((l) => {
        let chHeader = '';
        if (l.chapter !== lastChapter) {
          lastChapter = l.chapter;
          chHeader = `<div class="transcript-chapter-divider"><span>${escapeHtml(l.chapter)}</span></div>`;
        }
        const isCurrent = l.index === activeIdx;
        const isHostA = l.speaker === 'hostA';
        return `
          ${chHeader}
          <div class="transcript-bubble ${isHostA ? 'host-a' : 'host-b'} ${isCurrent ? 'speaking' : ''}"
            data-action="podcast-jump-line" data-line-idx="${l.index}" data-transcript-idx="${l.index}" role="button" tabindex="0">
            <div class="transcript-speaker-row">
              <span class="transcript-avatar">${isHostA ? '🎙️' : '🧠'}</span>
              <strong>${escapeHtml(l.speakerName)}</strong>
              ${isCurrent && isPlayingActive ? '<span class="badge badge-primary">🔊 재생 중</span>' : ''}
            </div>
            <div class="transcript-text">${formatRichText(l.text)}</div>
          </div>
        `;
      })
      .join('');
  }

  function syncActiveTranscriptHighlight() {
    const ps = global.CertPodcast.getState();
    const list = document.getElementById('podcast-transcript-list');
    if (!list || !ps.episode) return;

    const lines = ps.episode.lines;
    const isPlayingActive = ps.playing && !ps.paused;

    list.querySelectorAll('[data-transcript-idx]').forEach((el) => {
      const idx = Number(el.dataset.transcriptIdx);
      const isCur = idx === ps.currentLineIdx;
      el.classList.toggle('speaking', isCur);
      if (isCur && isPlayingActive) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    const pct =
      lines.length > 0 && ps.currentLineIdx >= 0
        ? Math.round(((ps.currentLineIdx + 1) / lines.length) * 100)
        : 0;
    const fill = document.getElementById('podcast-progress-fill');
    if (fill) fill.style.width = `${pct}%`;

    const counter = document.getElementById('podcast-line-counter');
    if (counter) {
      counter.textContent =
        ps.currentLineIdx >= 0 ? `${ps.currentLineIdx + 1} / ${lines.length} 대사 재생 중` : `총 ${lines.length}개 대사 준비 완료`;
    }

    const playBtn = document.getElementById('podcast-play-btn');
    if (playBtn) {
      playBtn.innerHTML = isPlayingActive
        ? `${icon('pause')} 일시정지`
        : `${icon('play')} ${ps.paused ? '이어 듣기' : '팟캐스트 재생'}`;
    }

    const eq = document.querySelector('.podcast-eq');
    if (eq) eq.classList.toggle('active', isPlayingActive);
  }

  global.ViewPodcast = {
    render,
    syncActiveTranscriptHighlight
  };
})(window);
