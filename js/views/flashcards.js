// js/views/flashcards.js
// Quick Review 3D Flip Flashcards with Review Queue, Mastered/Again/+1 Wrong, Keyboard Shortcuts

(function (global) {
  'use strict';

  const { escapeHtml, formatRichText, icon } = global.CertUtils;

  const viewState = {
    queueMode: 'review', // 'review' | 'double' | 'all' | 'mastered'
    domainId: 'all',
    currentIndex: 0,
    flipped: false,
    shuffledOrder: null // null or array of note IDs
  };

  function getDeck(exam) {
    let cards = exam.wrongNotes.filter((n) => {
      if (viewState.domainId !== 'all' && n.domainId !== viewState.domainId) return false;
      if (viewState.queueMode === 'review') return n.mastery !== 'mastered';
      if (viewState.queueMode === 'double') return (n.wrongCount || 1) >= 2;
      if (viewState.queueMode === 'mastered') return n.mastery === 'mastered';
      return true;
    });

    if (Array.isArray(viewState.shuffledOrder)) {
      const orderMap = new Map(viewState.shuffledOrder.map((id, i) => [id, i]));
      cards = cards.slice().sort((a, b) => {
        const ia = orderMap.has(a.id) ? orderMap.get(a.id) : 99999;
        const ib = orderMap.has(b.id) ? orderMap.get(b.id) : 99999;
        return ia - ib;
      });
    }

    return cards;
  }

  function shuffleDeck(exam) {
    const ids = exam.wrongNotes.map((n) => n.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    viewState.shuffledOrder = ids;
    viewState.currentIndex = 0;
    viewState.flipped = false;
  }

  function resetPosition() {
    viewState.currentIndex = 0;
    viewState.flipped = false;
  }

  function toggleFlip() {
    viewState.flipped = !viewState.flipped;
    const cardEl = document.getElementById('flashcard-flip-card');
    if (cardEl) {
      cardEl.classList.toggle('flipped', viewState.flipped);
    }
  }

  function stepCard(exam, delta) {
    const deck = getDeck(exam);
    if (!deck.length) return;
    viewState.currentIndex = (viewState.currentIndex + delta + deck.length) % deck.length;
    viewState.flipped = false;
  }

  function render(exam) {
    const deck = getDeck(exam);
    if (viewState.currentIndex >= deck.length) {
      viewState.currentIndex = Math.max(0, deck.length - 1);
    }
    const card = deck[viewState.currentIndex] || null;

    const domainMap = {};
    exam.domains.forEach((d, idx) => {
      domainMap[d.id] = { ...d, number: d.number || idx + 1 };
    });

    const reviewCount = exam.wrongNotes.filter((n) => n.mastery !== 'mastered').length;
    const doubleCount = exam.wrongNotes.filter((n) => (n.wrongCount || 1) >= 2).length;
    const masteredCount = exam.wrongNotes.filter((n) => n.mastery === 'mastered').length;
    const totalCount = exam.wrongNotes.length;

    const dom = card ? domainMap[card.domainId] : null;
    const wc = card ? card.wrongCount || 1 : 1;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">핵심 암기 플래시카드</h1>
          <p class="page-subtitle">${escapeHtml(exam.title)} · 카드를 클릭해 뒤집고 "외웠음 / 다시 보기"로 시험 직전까지 빠르게 회독하세요.</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" data-action="fc-shuffle">
            ${icon('shuffle', 'sm')} 순서 섞기
          </button>
          <button type="button" class="btn btn-secondary" data-action="fc-reset-mastery" title="모든 카드를 '다시 보기' 상태로 되돌립니다 (시험 당일 아침 워밍업용)">
            ${icon('rotate', 'sm')} 전체 복습 초기화
          </button>
        </div>
      </div>

      <!-- Queue Filter Bar -->
      <div class="filter-toolbar">
        <div class="pill-tabs">
          <button type="button" class="pill-tab ${viewState.queueMode === 'review' ? 'active' : ''}" data-action="fc-queue" data-mode="review">
            🔁 다시 보기 큐 <span class="badge badge-warning">${reviewCount}</span>
          </button>
          <button type="button" class="pill-tab danger ${viewState.queueMode === 'double' ? 'active' : ''}" data-action="fc-queue" data-mode="double">
            🔥 2중 오답 집중 <span class="badge ${viewState.queueMode === 'double' ? 'badge-navy' : 'badge-danger'}">${doubleCount}</span>
          </button>
          <button type="button" class="pill-tab ${viewState.queueMode === 'all' ? 'active' : ''}" data-action="fc-queue" data-mode="all">
            전체 카드 <span class="badge badge-neutral">${totalCount}</span>
          </button>
          <button type="button" class="pill-tab ${viewState.queueMode === 'mastered' ? 'active' : ''}" data-action="fc-queue" data-mode="mastered">
            ✅ 외웠음 <span class="badge badge-success">${masteredCount}</span>
          </button>
        </div>

        <select class="select" style="width:auto;min-width:190px;" data-action="fc-domain-filter" aria-label="플래시카드 영역 필터">
          <option value="all" ${viewState.domainId === 'all' ? 'selected' : ''}>모든 영역</option>
          ${exam.domains
            .map(
              (d, idx) => `
                <option value="${escapeHtml(d.id)}" ${viewState.domainId === d.id ? 'selected' : ''}>
                  영역 ${d.number || idx + 1}. ${escapeHtml(d.name)}
                </option>
              `
            )
            .join('')}
        </select>
      </div>

      ${
        card
          ? `
            <div class="flashcard-stage">
              <div class="flashcard-progress-bar">
                <span>카드 ${viewState.currentIndex + 1} / ${deck.length}</span>
                <div class="progress-track" style="flex:1;max-width:340px;">
                  <div class="progress-fill" style="width:${Math.round(((viewState.currentIndex + 1) / deck.length) * 100)}%"></div>
                </div>
                <span>전체 암기율 ${totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0}%</span>
              </div>

              <!-- 3D Flip Card -->
              <div class="flip-scene" data-action="fc-flip" role="button" tabindex="0" aria-label="플래시카드 뒤집기">
                <div class="flip-card ${viewState.flipped ? 'flipped' : ''}" id="flashcard-flip-card">
                  <!-- Front -->
                  <div class="flip-face front">
                    <div class="flip-face-top">
                      <span class="badge badge-navy">${dom ? `영역 ${dom.number} · ${escapeHtml(dom.name)}` : '핵심 암기'}</span>
                      <div style="display:flex;gap:6px;">
                        ${wc >= 2 ? `<span class="badge badge-danger">🔥 ${wc}중 오답</span>` : ''}
                        <span class="badge ${card.mastery === 'mastered' ? 'badge-success' : 'badge-neutral'}">${card.mastery === 'mastered' ? '외웠음' : '복습 중'}</span>
                      </div>
                    </div>

                    <div class="flip-face-center">
                      <div style="font-size:12px;font-weight:800;color:var(--brand-accent);letter-spacing:0.08em;margin-bottom:10px;">QUESTION</div>
                      <div class="flip-question-text">${formatRichText(card.question)}</div>
                    </div>

                    <div class="flip-face-hint">카드를 클릭하거나 Space 키를 눌러 정답을 확인하세요</div>
                  </div>

                  <!-- Back -->
                  <div class="flip-face back">
                    <div class="flip-face-top">
                      <span class="badge badge-success">ANSWER · 핵심 정답</span>
                      ${wc >= 2 ? `<span class="badge badge-danger">🔥 ${wc}중 오답</span>` : ''}
                    </div>

                    <div class="flip-face-center">
                      <div class="flip-answer-main">${formatRichText(card.correctAnswer)}</div>
                      ${
                        card.keyPoint
                          ? `<div class="flip-answer-keypoint"><strong>핵심 포인트:</strong> ${formatRichText(card.keyPoint)}</div>`
                          : ''
                      }
                      ${
                        card.myWrongAnswer
                          ? `<div class="flip-answer-wrong">주의(헷갈린 오답): ${formatRichText(card.myWrongAnswer)}</div>`
                          : ''
                      }
                    </div>

                    <div class="flip-face-hint">다시 클릭하면 앞면으로 돌아갑니다</div>
                  </div>
                </div>
              </div>

              <!-- Study Action Buttons -->
              <div class="flashcard-actions">
                <button type="button" class="fc-action-btn again" data-action="fc-mark-again" data-note-id="${escapeHtml(card.id)}">
                  🔁 다시 보기 (1)
                </button>
                <button type="button" class="fc-action-btn hot" data-action="fc-mark-wrong" data-note-id="${escapeHtml(card.id)}">
                  🔥 또 틀림 +1 (3)
                </button>
                <button type="button" class="fc-action-btn mastered" data-action="fc-mark-mastered" data-note-id="${escapeHtml(card.id)}">
                  ✅ 외웠음 (2)
                </button>
              </div>

              <div class="flashcard-nav-row">
                <button type="button" class="btn btn-sm btn-secondary" data-action="fc-prev">← 이전 카드</button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="fc-flip">카드 뒤집기</button>
                <button type="button" class="btn btn-sm btn-secondary" data-action="fc-next">다음 카드 →</button>
              </div>

              <div class="kbd-hint">단축키: Space 뒤집기 · ← / → 이동 · 1 다시 보기 · 2 외웠음 · 3 또 틀림(+1)</div>
            </div>
          `
          : `
            <div class="empty-state" style="margin-top:16px;">
              <h3>${viewState.queueMode === 'review' && totalCount > 0 ? '🎉 복습 큐의 모든 카드를 외웠습니다!' : '표시할 플래시카드가 없습니다'}</h3>
              <p>${
                viewState.queueMode === 'review' && totalCount > 0
                  ? '시험 당일 아침 워밍업을 위해 전체 복습 초기화를 누르거나, 전체 카드 탭에서 다시 점검해 보세요.'
                  : '다른 큐 필터를 선택하거나 오답 노트에서 새 카드를 추가해 보세요.'
              }</p>
              <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-accent" data-action="fc-queue" data-mode="all">전체 카드 보기</button>
                ${
                  totalCount > 0
                    ? '<button type="button" class="btn btn-secondary" data-action="fc-reset-mastery">전체 복습 초기화</button>'
                    : '<button type="button" class="btn btn-primary" data-action="open-note-modal">오답 카드 등록</button>'
                }
              </div>
            </div>
          `
      }
    `;
  }

  global.ViewFlashcards = {
    viewState,
    getDeck,
    shuffleDeck,
    resetPosition,
    toggleFlip,
    stepCard,
    render
  };
})(window);
