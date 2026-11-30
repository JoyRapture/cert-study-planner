// js/podcast.js
// Real-time Weakness Analyzer, 2-Host Conversational Podcast Script Generator & Dual-Voice Web Speech Audio Player

(function (global) {
  'use strict';

  const listeners = new Set();

  const playerState = {
    mode: 'focus', // 'focus' | 'allReview' | 'brief'
    rate: 1.05,
    playing: false,
    paused: false,
    currentLineIdx: -1,
    episode: null,
    lastDataSignature: '',
    autoUpdatedAt: ''
  };

  let availableVoices = [];
  let speakWatchdog = null;

  function loadVoices() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      availableVoices = window.speechSynthesis.getVoices() || [];
    }
  }

  function emit() {
    listeners.forEach((fn) => {
      try {
        fn(playerState);
      } catch (e) {
        console.error('Podcast listener error:', e);
      }
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return playerState;
  }

  function computeDataSignature(exam) {
    if (!exam) return '';
    const notesSig = (exam.wrongNotes || [])
      .map((n) => `${n.id}:${n.wrongCount}:${n.mastery}:${n.domainId}:${(n.myWrongAnswer || '').length}`)
      .join('|');
    const dumpsSig = (exam.practiceTests || [])
      .map((t) => `${t.id}:${(t.rounds || []).join(',')}`)
      .join('|');
    return `${exam.id}#${playerState.mode}#${notesSig}#${dumpsSig}`;
  }

  // ==================== 1. WEAKNESS ANALYSIS ENGINE ====================
  function analyzeWeaknesses(exam) {
    const stats = global.CertStore.computeExamStats(exam);
    const notes = exam.wrongNotes || [];
    const domains = exam.domains || [];

    const domainAnalysis = domains.map((d, idx) => {
      const domNotes = notes.filter((n) => n.domainId === d.id);
      const unmastered = domNotes.filter((n) => n.mastery !== 'mastered');
      const doubleWrongs = domNotes.filter((n) => (n.wrongCount || 1) >= 2);
      const totalMistakes = domNotes.reduce((sum, n) => sum + (n.wrongCount || 1), 0);
      const weight = Number(d.weight) || 0;

      // Risk score prioritizes repeated mistakes (2중 오답), unmastered count, and exam weight
      const riskScore =
        doubleWrongs.length * 4.5 +
        unmastered.length * 2.0 +
        totalMistakes * 0.8 +
        (domNotes.length > 0 ? weight * 0.08 : 0);

      let severity = 'safe';
      if (doubleWrongs.length >= 2 || riskScore >= 12) severity = 'critical';
      else if (doubleWrongs.length >= 1 || unmastered.length >= 3 || riskScore >= 6) severity = 'warning';
      else if (unmastered.length >= 1) severity = 'watch';

      return {
        id: d.id,
        number: d.number || idx + 1,
        name: d.name,
        weight,
        totalNotes: domNotes.length,
        unmasteredCount: unmastered.length,
        doubleWrongCount: doubleWrongs.length,
        totalMistakes,
        riskScore: Math.round(riskScore * 10) / 10,
        severity
      };
    });

    const rankedDomains = domainAnalysis
      .slice()
      .sort((a, b) => b.riskScore - a.riskScore || b.weight - a.weight);

    const weakDomains = rankedDomains.filter((d) => d.totalNotes > 0);

    // Mistake pattern diagnosis
    const trapNotes = notes.filter((n) => (n.myWrongAnswer || '').trim().length > 0);
    const multiSelectNotes = notes.filter((n) =>
      /select\s*\d|2가지|3가지|놓친 정답/i.test(`${n.question} ${n.myWrongAnswer} ${n.correctAnswer}`)
    );
    const apiRoleNotes = notes.filter((n) =>
      /role|역할|api|메서드|method|프로퍼티|property|플러그인|plugin|테이블|table|`[^`]+`/i.test(
        `${n.question} ${n.correctAnswer}`
      )
    );

    const patterns = [];
    if (trapNotes.length > 0) {
      patterns.push({
        id: 'trap',
        title: '유사 용어·함정 보기 혼동',
        count: trapNotes.length,
        advice: '정답과 비슷해 보이는 오답 보기(예: 비슷한 API/Role명)를 나란히 비교해 소거하는 훈련이 필요합니다.'
      });
    }
    if (multiSelectNotes.length > 0) {
      patterns.push({
        id: 'multi',
        title: '복수 선택(Select 2·3) 부분 누락',
        count: multiSelectNotes.length,
        advice: '확실한 오답부터 먼저 지우고, 선택해야 할 개수(2개/3개)를 끝까지 대조하는 소거법이 효과적입니다.'
      });
    }
    if (apiRoleNotes.length > 0) {
      patterns.push({
        id: 'memorize',
        title: '정확한 명칭(Role · API · 프로퍼티) 암기',
        count: apiRoleNotes.length,
        advice: '스펠링 하나 차이로 갈리는 핵심 명칭은 이동 중 팟캐스트 반복 청취와 플래시카드로 고착화하세요.'
      });
    }

    // Priority focus notes sorted by: double wrong first -> highest wrongCount -> unmastered -> weakest domain
    const domRiskMap = new Map(domainAnalysis.map((d) => [d.id, d.riskScore]));
    const prioritizedNotes = notes.slice().sort((a, b) => {
      const aDouble = (a.wrongCount || 1) >= 2 ? 1 : 0;
      const bDouble = (b.wrongCount || 1) >= 2 ? 1 : 0;
      if (bDouble !== aDouble) return bDouble - aDouble;
      if ((b.wrongCount || 1) !== (a.wrongCount || 1)) return (b.wrongCount || 1) - (a.wrongCount || 1);
      const aUnm = a.mastery !== 'mastered' ? 1 : 0;
      const bUnm = b.mastery !== 'mastered' ? 1 : 0;
      if (bUnm !== aUnm) return bUnm - aUnm;
      return (domRiskMap.get(b.domainId) || 0) - (domRiskMap.get(a.domainId) || 0);
    });

    return {
      stats,
      domainAnalysis,
      rankedDomains,
      weakDomains,
      patterns,
      prioritizedNotes
    };
  }

  // Clean text for natural Korean TTS pronunciation
  function cleanForSpeech(str) {
    return String(str || '')
      .replace(/`([^`]+)`/g, ' $1 ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanCodeDisplay(str) {
    return String(str || '').replace(/`/g, '').trim();
  }

  // ==================== 2. 2-HOST PODCAST SCRIPT GENERATOR ====================
  function generateEpisode(exam, modeOverride) {
    const mode = modeOverride || playerState.mode || 'focus';
    const analysis = analyzeWeaknesses(exam);
    const { stats, weakDomains, patterns, prioritizedNotes } = analysis;
    const cd = global.CertUtils.getCountdownParts(exam.targetDateTime);
    const targetRate = exam.targetPassRate || 90;

    const domainMap = {};
    (exam.domains || []).forEach((d, idx) => {
      domainMap[d.id] = { ...d, number: d.number || idx + 1 };
    });

    // Pick which notes to feature in this episode based on mode
    let selectedNotes = [];
    if (mode === 'brief') {
      selectedNotes = prioritizedNotes.filter((n) => n.mastery !== 'mastered').slice(0, 5);
      if (selectedNotes.length === 0) selectedNotes = prioritizedNotes.slice(0, 4);
    } else if (mode === 'allReview') {
      selectedNotes = prioritizedNotes.filter((n) => n.mastery !== 'mastered');
      if (selectedNotes.length === 0) selectedNotes = prioritizedNotes.slice(0, 10);
    } else {
      // 'focus' mode: ALL double wrongs + top unmastered from weakest domains (up to 8~10 cards)
      const doubles = prioritizedNotes.filter((n) => (n.wrongCount || 1) >= 2);
      const others = prioritizedNotes.filter((n) => (n.wrongCount || 1) < 2 && n.mastery !== 'mastered');
      const targetLen = Math.max(6, doubles.length + 3);
      selectedNotes = doubles.concat(others).slice(0, Math.min(10, targetLen));
      if (selectedNotes.length === 0) selectedNotes = prioritizedNotes.slice(0, 6);
    }

    const lines = [];
    const addLine = (speaker, chapter, text, noteId) => {
      lines.push({
        index: lines.length,
        speaker, // 'hostA' (지수 - 진행자) | 'hostB' (민준 - 전문가)
        speakerName: speaker === 'hostA' ? '지수 (진행자)' : '민준 (해설 코치)',
        chapter,
        text,
        speechText: cleanForSpeech(text),
        noteId: noteId || null
      });
    };

    // --- CHAPTER 1: 오프닝 & 현재 성적 브리핑 ---
    const modeLabel =
      mode === 'brief'
        ? '시험 직전 1분 초압축 브리핑'
        : mode === 'allReview'
        ? '미암기 오답 전체 총정리'
        : '최우선 취약점 집중 공략';

    addLine(
      'hostA',
      '오프닝 브리핑',
      `안녕하세요! ${exam.title} 합격 메이트, 오답 팟캐스트입니다. 현재 시험까지 ${cd.dDayLabel} 남았고요, 오늘은 '${modeLabel}' 에피소드로 준비했습니다.`
    );

    const dumpStatusText =
      stats.avgDumpPct !== null
        ? `현재 덤프 평균 정답률은 ${stats.avgDumpPct}%로 목표 합격선 ${targetRate}%${stats.avgDumpPct >= targetRate ? '을 이미 넘겼습니다! 끝까지 방심하지 말고' : `까지 ${(targetRate - stats.avgDumpPct).toFixed(1)}%포인트 남았습니다.`} 지금 누적된 오답은 총 ${stats.totalWrongNotes}문항, 그중 최우선 2중 오답은 ${stats.doubleWrongCount}건입니다.`
        : `현재 누적된 핵심 오답은 총 ${stats.totalWrongNotes}문항이고, 최우선 2중 오답은 ${stats.doubleWrongCount}건입니다. 덤프 점수를 기록하거나 유데미 풀이를 붙여넣으면 매번 최신 데이터로 이 방송이 자동 업데이트됩니다.`;

    addLine('hostB', '오프닝 브리핑', `반갑습니다 민준입니다. ${dumpStatusText}`);

    // --- CHAPTER 2: 취약 영역 & 실수 패턴 진단 ---
    if (weakDomains.length > 0) {
      const top1 = weakDomains[0];
      const top2 = weakDomains[1];
      const topMsg = top2
        ? `데이터를 분석해 보니 지금 가장 집중해야 할 취약 영역 1순위는 출제 비중 ${top1.weight}%인 '영역 ${top1.number}, ${top1.name}'입니다. 오답이 ${top1.totalNotes}건${top1.doubleWrongCount > 0 ? `(2중 오답 ${top1.doubleWrongCount}건)` : ''} 쌓여 있어요. 이어서 2순위는 '영역 ${top2.number}, ${top2.name}'입니다.`
        : `현재 가장 집중해야 할 영역은 출제 비중 ${top1.weight}%인 '영역 ${top1.number}, ${top1.name}'이며 오답 ${top1.totalNotes}건이 집중되어 있습니다.`;
      addLine('hostA', '취약 영역 진단', topMsg);

      if (patterns.length > 0) {
        const pSummary = patterns
          .slice(0, 2)
          .map((p) => `${p.title}(${p.count}건)`)
          .join('과 ');
        addLine(
          'hostB',
          '취약 영역 진단',
          `실수 패턴을 보면 특히 ${pSummary} 비중이 높습니다. ${patterns[0].advice} 바로 핵심 문제부터 짚어볼게요!`
        );
      }
    } else {
      addLine('hostA', '취약 영역 진단', '아직 등록된 오답이 없습니다. 유데미 풀이를 붙여넣거나 오답을 추가하면 맞춤형 취약점 분석이 바로 생성됩니다!');
    }

    // --- CHAPTER 3: 핵심 취약 오답 딥다이브 ---
    selectedNotes.forEach((note, idx) => {
      const dom = domainMap[note.domainId];
      const domLabel = dom ? `영역 ${dom.number}` : '핵심 영역';
      const isDouble = (note.wrongCount || 1) >= 2;
      const cleanAns = cleanCodeDisplay(note.correctAnswer);
      const cleanWrong = cleanCodeDisplay(note.myWrongAnswer);
      const cleanKey = cleanCodeDisplay(note.keyPoint);

      if (mode === 'brief') {
        addLine(
          'hostA',
          '초압축 핵심 정리',
          `${idx + 1}번, ${isDouble ? `주의! ${note.wrongCount}중 오답입니다. ` : ''}${cleanCodeDisplay(note.question)}`,
          note.id
        );
        addLine(
          'hostB',
          '초압축 핵심 정리',
          `정답은 ${cleanAns}입니다.${cleanWrong ? ` 헷갈렸던 ${cleanWrong}와 절대 혼동하지 마세요.` : ''}${cleanKey ? ` 포인트: ${cleanKey}` : ''}`,
          note.id
        );
      } else {
        const introTag = isDouble
          ? `🔥 최우선 ${note.wrongCount}중 오답입니다! ${domLabel} 문제예요.`
          : `${idx + 1}번째 핵심 취약 문항, ${domLabel}입니다.`;
        addLine(
          'hostA',
          isDouble ? '🔥 2중 오답 집중 해부' : '취약 오답 딥다이브',
          `${introTag} 질문은 "${cleanCodeDisplay(note.question)}" 인데요.${cleanWrong ? ` 여기서 '${cleanWrong}' 쪽으로 헷갈리기 정말 쉬웠죠?` : ' 어떤 게 정확한 정답일까요?'}`,
          note.id
        );

        let explainText = `정확한 정답은 '${cleanAns}'입니다.`;
        if (cleanWrong) {
          explainText += ` 앞서 선택했던 '${cleanWrong}'은 대표적인 함정 보기예요.`;
        }
        if (cleanKey) {
          explainText += ` 꼭 기억할 한 줄 포인트! ${cleanKey}`;
        }
        addLine(
          'hostB',
          isDouble ? '🔥 2중 오답 집중 해부' : '취약 오답 딥다이브',
          explainText,
          note.id
        );
      }
    });

    // --- CHAPTER 4: 초고속 30초 리콜 & 클로징 ---
    if (selectedNotes.length > 0) {
      const topRecap = selectedNotes
        .slice(0, 4)
        .map((n, i) => `${i + 1}번 ${cleanCodeDisplay(n.correctAnswer)}`)
        .join(', ');
      addLine(
        'hostA',
        '마무리 리콜 퀴즈',
        `마지막으로 오늘 꼭 머릿속에 박아둘 핵심 정답만 빠르게 복창해 볼까요? ${topRecap}!`
      );
    }

    addLine(
      'hostB',
      '마무리 리콜 퀴즈',
      `훌륭합니다! 다음 모의고사나 유데미 문제를 풀고 결과를 붙여넣으면, 새로운 취약점을 반영해 다음 에피소드를 자동으로 업데이트해 둘게요. ${exam.title} 합격 파이팅입니다!`
    );

    const totalChars = lines.reduce((sum, l) => sum + l.speechText.length, 0);
    const estSeconds = Math.max(30, Math.round((totalChars / 5.2) / (playerState.rate || 1.0)));

    const chapters = [];
    lines.forEach((l) => {
      if (!chapters.length || chapters[chapters.length - 1].title !== l.chapter) {
        chapters.push({ title: l.chapter, startIdx: l.index });
      }
    });

    return {
      examId: exam.id,
      examTitle: exam.title,
      mode,
      modeLabel,
      generatedAt: new Date().toISOString(),
      estSeconds,
      featuredCount: selectedNotes.length,
      analysis,
      chapters,
      lines
    };
  }

  function ensureFreshEpisode(exam, force) {
    const sig = computeDataSignature(exam);
    if (force || !playerState.episode || playerState.lastDataSignature !== sig) {
      const wasUpdated = Boolean(playerState.lastDataSignature && playerState.lastDataSignature !== sig);
      stop(true);
      playerState.episode = generateEpisode(exam, playerState.mode);
      playerState.lastDataSignature = sig;
      playerState.autoUpdatedAt = playerState.episode.generatedAt;
      emit();
      return { episode: playerState.episode, updated: wasUpdated };
    }
    return { episode: playerState.episode, updated: false };
  }

  // ==================== 3. DUAL-VOICE WEB SPEECH AUDIO ENGINE ====================
  function pickHostVoices() {
    loadVoices();
    const koVoices = availableVoices.filter((v) => /ko/i.test(v.lang));
    if (koVoices.length >= 2) {
      // Prefer Microsoft SunHi / Heami for Host A and InJoon for Host B if present
      const female = koVoices.find((v) => /sunhi|heami|yuna|sora|female/i.test(v.name)) || koVoices[0];
      const male = koVoices.find((v) => v !== female && /injoon|hyunsu|bongjin|minsu|male/i.test(v.name)) || koVoices.find((v) => v !== female) || koVoices[0];
      return { hostA: female, hostB: male };
    }
    const single = koVoices[0] || availableVoices[0] || null;
    return { hostA: single, hostB: single };
  }

  function speakLine(idx) {
    if (!('speechSynthesis' in window)) {
      global.CertUtils.showToast('이 브라우저에서는 음성 합성을 지원하지 않습니다. 대본을 복사해 사용해 주세요.', 'warning');
      return;
    }
    const ep = playerState.episode;
    if (!ep || idx < 0 || idx >= ep.lines.length) {
      stop(false);
      global.CertUtils.showToast('🎙️ 취약점 팟캐스트 재생을 완료했습니다!', 'success');
      return;
    }

    if (speakWatchdog) {
      clearTimeout(speakWatchdog);
      speakWatchdog = null;
    }

    window.speechSynthesis.cancel();
    playerState.currentLineIdx = idx;
    playerState.playing = true;
    playerState.paused = false;
    emit();

    const line = ep.lines[idx];
    const voices = pickHostVoices();
    const utter = new SpeechSynthesisUtterance(line.speechText);
    utter.lang = 'ko-KR';
    const voice = line.speaker === 'hostA' ? voices.hostA : voices.hostB;
    if (voice) utter.voice = voice;

    // Distinct pitch & subtle pace difference so 2 hosts sound clearly conversational even on single-voice OS
    utter.rate = Math.max(0.7, Math.min(1.8, playerState.rate * (line.speaker === 'hostA' ? 1.0 : 0.98)));
    utter.pitch = line.speaker === 'hostA' ? 1.07 : 0.91;

    utter.onend = () => {
      if (speakWatchdog) {
        clearTimeout(speakWatchdog);
        speakWatchdog = null;
      }
      if (playerState.playing && !playerState.paused && playerState.currentLineIdx === idx) {
        speakLine(idx + 1);
      }
    };

    utter.onerror = (ev) => {
      if (ev && ev.error === 'interrupted') return;
      if (ev && ev.error === 'canceled') return;
      console.warn('TTS error:', ev);
      playerState.playing = false;
      playerState.paused = false;
      emit();
    };

    window.speechSynthesis.speak(utter);
  }

  function playFrom(idx) {
    const exam = global.CertStore.getActiveExam();
    ensureFreshEpisode(exam, false);
    const startIdx = typeof idx === 'number' && idx >= 0 ? idx : playerState.currentLineIdx >= 0 ? playerState.currentLineIdx : 0;
    speakLine(startIdx);
  }

  function togglePlay() {
    if (!('speechSynthesis' in window)) {
      global.CertUtils.showToast('이 브라우저에서는 음성 재생을 지원하지 않습니다.', 'warning');
      return;
    }
    const exam = global.CertStore.getActiveExam();
    ensureFreshEpisode(exam, false);

    if (playerState.playing && !playerState.paused) {
      window.speechSynthesis.pause();
      playerState.paused = true;
      emit();
    } else if (playerState.playing && playerState.paused) {
      window.speechSynthesis.resume();
      playerState.paused = false;
      emit();
    } else {
      playFrom(playerState.currentLineIdx >= 0 ? playerState.currentLineIdx : 0);
    }
  }

  function stop(silent) {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    playerState.playing = false;
    playerState.paused = false;
    playerState.currentLineIdx = -1;
    if (!silent) emit();
  }

  function stepLine(delta) {
    if (!playerState.episode) return;
    const len = playerState.episode.lines.length;
    const cur = playerState.currentLineIdx >= 0 ? playerState.currentLineIdx : 0;
    const next = Math.max(0, Math.min(len - 1, cur + delta));
    speakLine(next);
  }

  function setRate(rate) {
    playerState.rate = Number(rate) || 1.0;
    const exam = global.CertStore.getActiveExam();
    if (playerState.episode) {
      const totalChars = playerState.episode.lines.reduce((s, l) => s + l.speechText.length, 0);
      playerState.episode.estSeconds = Math.max(30, Math.round((totalChars / 5.2) / playerState.rate));
    }
    if (playerState.playing && !playerState.paused && playerState.currentLineIdx >= 0) {
      speakLine(playerState.currentLineIdx);
    } else {
      emit();
    }
  }

  function setMode(mode) {
    if (!['focus', 'allReview', 'brief'].includes(mode)) return;
    playerState.mode = mode;
    const exam = global.CertStore.getActiveExam();
    ensureFreshEpisode(exam, true);
  }

  function buildPlainTranscriptText() {
    const ep = playerState.episode;
    if (!ep) return '';
    const header = [
      `=== ${ep.examTitle} · 취약점 분석 오답 팟캐스트 (${ep.modeLabel}) ===`,
      `생성 시각: ${new Date(ep.generatedAt).toLocaleString('ko-KR')}`,
      `다루는 핵심 오답: ${ep.featuredCount}문항`,
      ''
    ];
    let curChapter = '';
    const body = [];
    ep.lines.forEach((l) => {
      if (l.chapter !== curChapter) {
        curChapter = l.chapter;
        body.push(`\n[${curChapter}]`);
      }
      body.push(`${l.speakerName}: ${l.text}`);
    });
    return header.concat(body).join('\n');
  }

  function init() {
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  global.CertPodcast = {
    init,
    getState,
    subscribe,
    analyzeWeaknesses,
    ensureFreshEpisode,
    playFrom,
    togglePlay,
    stop,
    stepLine,
    setRate,
    setMode,
    buildPlainTranscriptText
  };
})(window);
