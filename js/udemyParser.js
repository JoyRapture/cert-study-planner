// js/udemyParser.js
// Udemy Practice Test History Parser, Domain Auto-Classifier, Duplicate (2중 오답) Detector & Score Analyzer

(function (global) {
  'use strict';

  // Keyword rules for ServiceNow CAD 6 Domains (also falls back to fuzzy domain-name matching for any other cert!)
  const CAD_DOMAIN_KEYWORDS = [
    {
      matchName: 'designing and creating',
      keywords: [
        'application scope', 'guided application creator', 'sys_metadata', 'application file',
        'base table', 'core table', 'extends', 'task table', 'cmdb', 'data model', 'schema map',
        'scoped application', 'global scope', 'private scope', 'studio', 'create an application',
        'protects applications', 'identifying and restricting access to application files',
        'app engine studio', 'table builder', 'application intake', 'zurich', 'now assist'
      ]
    },
    {
      matchName: 'user interface',
      keywords: [
        'form designer', 'form layout', 'list layout', 'client script', 'ui policy', 'ui action',
        'g_form', 'g_user', '$m.do', 'mobile', 'ux', 'emulating mobile', 'record producer',
        'service catalog', 'business rule', 'async business rule', 'gs.getuserid', 'gs.getproperty',
        'system property', 'application property', 'log_point', 'debug', 'script include',
        'glideajax', 'gliderecord', 'glidesession', 'getcurrentdomainid', 'view rule', 'module',
        'application menu', 'child table', 'field label', 'ui builder', 'workspace', 'next experience',
        'catalog client script', 'catalog ui policy', 'variable set'
      ]
    },
    {
      matchName: 'security and restricting',
      keywords: [
        'acl', 'access control', 'allow configuration', 'application access', 'cross-scope',
        'can read', 'can write', 'can create', 'can delete', 'gs.hasrole', 'security',
        'sn_g_app_creator', 'role is required', 'elevated privilege', 'restricting access',
        'wildcard', 'table.none', 'table.*'
      ]
    },
    {
      matchName: 'automation',
      keywords: [
        'event', 'eventqueue', 'event registry', 'inbound action', 'inbound email',
        'email notification', 'script action', 'flow designer', 'workflow', 'scheduled script',
        'scheduled job', 'subflow', 'trigger', 'notification', 'sla', 'approval', 'current and email'
      ]
    },
    {
      matchName: 'external data',
      keywords: [
        'rest', 'soap', 'import set', 'transform map', 'coalesce', 'xmldocument2', 'json api',
        'response body', 'web service', 'outbound', 'mid server', 'data source', 'integration',
        'staging table', 'http method', 'endpoint'
      ]
    },
    {
      matchName: 'managing applications',
      keywords: [
        'source control', 'git', 'repository', 'branch', 'stash', 'commit', 'application repository',
        'update set', 'publish', 'source_control', 'atf', 'automated test', 'team development',
        'delegated development', 'install application', 'store'
      ]
    }
  ];

  // Status markers that appear on their own line right before a choice option in Udemy review copy-paste
  const CHOICE_MARKERS = {
    '답변이 옳습니다': { correct: true, selected: true },
    '선택이 옳습니다': { correct: true, selected: true },
    '정답': { correct: true, selected: false },
    '선택 수정': { correct: true, selected: false }, // Udemy KR translation of "Correct selection" (missed by user)
    '답변이 틀립니다': { correct: false, selected: true },
    '선택이 틀립니다': { correct: false, selected: true },
    'your answer is correct': { correct: true, selected: true },
    'your selection is correct': { correct: true, selected: true },
    'correct answer': { correct: true, selected: false },
    'correct selection': { correct: true, selected: false },
    'your answer is incorrect': { correct: false, selected: true },
    'your selection is incorrect': { correct: false, selected: true }
  };

  function normalizeMarker(line) {
    return (line || '').trim().toLowerCase().replace(/[:.!]+$/g, '').trim();
  }

  function extractKeyPoint(explanation, correctAnswers) {
    if (!explanation) {
      return correctAnswers.length > 0 ? `핵심 정답: ${correctAnswers.join(', ')}` : '';
    }

    const lines = explanation
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^Source:/i.test(l) && !/^https?:\/\//i.test(l));

    // Priority 1: "How to remember" / "Mnemonic" section (goldmine in Udemy explanations!)
    const memIdx = lines.findIndex((l) => /^(how to remember|mnemonic)/i.test(l));
    if (memIdx >= 0) {
      const memLine = lines[memIdx].replace(/^(how to remember|mnemonic)[:?\s]*/i, '').trim();
      const collected = [];
      if (memLine) collected.push(memLine);
      for (let i = memIdx + 1; i < lines.length && collected.length < 2; i++) {
        if (/^(incorrect answers?|correct answers?|example|output|source)/i.test(lines[i])) break;
        collected.push(lines[i]);
      }
      const joined = collected.join(' ').trim();
      if (joined.length >= 12) {
        return joined.length > 220 ? joined.slice(0, 217) + '...' : joined;
      }
    }

    // Priority 2: "Correct answer(s)" section summary
    const corrIdx = lines.findIndex((l) => /^(the\s+)?correct answers?[:\s]*/i.test(l));
    if (corrIdx >= 0) {
      const inline = lines[corrIdx].replace(/^(the\s+)?correct answers?[:\s]*/i, '').trim();
      const parts = [];
      if (inline && inline.length > 12) parts.push(inline);
      for (let i = corrIdx + 1; i < lines.length && parts.length < 2; i++) {
        if (/^(incorrect answers?|how to remember|mnemonic|example|output|source)/i.test(lines[i])) break;
        parts.push(lines[i]);
      }
      const joined = parts.join(' ').trim();
      if (joined.length >= 10) {
        return joined.length > 220 ? joined.slice(0, 217) + '...' : joined;
      }
    }

    // Priority 3: First meaningful explanation sentence
    const firstUseful = lines.find((l) => l.length > 15 && !/^explanation:?$/i.test(l));
    if (firstUseful) {
      return firstUseful.length > 220 ? firstUseful.slice(0, 217) + '...' : firstUseful;
    }

    return correctAnswers.length > 0 ? `핵심 정답: ${correctAnswers.join(', ')}` : '';
  }

  function classifyDomain(exam, question, correctAnswers, explanation) {
    if (!exam || !Array.isArray(exam.domains) || exam.domains.length === 0) return '';

    const text = [question, (correctAnswers || []).join(' '), (explanation || '').slice(0, 450)]
      .join(' ')
      .toLowerCase();

    let bestDomainId = exam.domains[0].id;
    let bestScore = -1;

    exam.domains.forEach((dom) => {
      let score = 0;
      const domNameLower = (dom.name || '').toLowerCase();

      // 1) Check built-in CAD keyword sets if domain name matches
      const cadRule = CAD_DOMAIN_KEYWORDS.find((r) => domNameLower.includes(r.matchName));
      if (cadRule) {
        cadRule.keywords.forEach((kw) => {
          if (text.includes(kw)) {
            // Longer, more specific phrases get higher weight
            score += kw.length >= 10 ? 4 : 2;
            // Extra weight if it appears directly in question or answer
            if ((question + ' ' + correctAnswers.join(' ')).toLowerCase().includes(kw)) {
              score += 3;
            }
          }
        });
      }

      // 2) Generic token overlap with domain name (works for ANY certification: AWS, PMP, CIS, etc.)
      const tokens = domNameLower.split(/[^a-z0-9가-힣]+/).filter((t) => t.length >= 3 && !['and', 'the', 'for', 'with'].includes(t));
      tokens.forEach((tok) => {
        if (text.includes(tok)) score += 1.5;
      });

      if (score > bestScore) {
        bestScore = score;
        bestDomainId = dom.id;
      }
    });

    return bestDomainId;
  }

  function extractSignatureTokens(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/`/g, '')
      .split(/[^a-z0-9_$.가-힣]+/)
      .filter((t) => t.length >= 3 && !['the', 'which', 'what', 'that', 'this', 'from', 'with', 'used', 'for', 'are', 'can', 'following', 'servicenow', 'use', 'method', 'api'].includes(t));
  }

  function findMatchingWrongNote(exam, question, correctAnswers) {
    if (!exam || !Array.isArray(exam.wrongNotes) || exam.wrongNotes.length === 0) return null;

    const qLower = (question || '').toLowerCase();
    const ansJoined = (correctAnswers || []).join(' ').toLowerCase();
    const qTokens = new Set(extractSignatureTokens(question));

    // Extract highly distinctive identifiers (e.g., sn_g_app_creator.app_creator, gs.getUserID, $m.do, XMLDocument2, glide.debug.log_point)
    const codeIdentifiers = (ansJoined + ' ' + qLower).match(/[a-z0-9_$]+\.[a-z0-9_]+|xmldocument2|sys_metadata|glide[a-z0-9]+|eventqueue/gi) || [];
    const uniqueCodes = Array.from(new Set(codeIdentifiers.map((c) => c.toLowerCase())));

    let bestNote = null;
    let bestScore = 0;

    exam.wrongNotes.forEach((note) => {
      const noteQ = (note.question || '').toLowerCase();
      const noteAns = (note.correctAnswer || '').toLowerCase().replace(/`/g, '');
      const noteAll = noteQ + ' ' + noteAns + ' ' + (note.keyPoint || '').toLowerCase().replace(/`/g, '');

      let score = 0;

      // Exact question match
      if (noteQ.trim() === qLower.trim()) {
        score += 100;
      }

      // Strong match on distinctive API/role/property identifier inside correctAnswer
      uniqueCodes.forEach((code) => {
        if (noteAns.includes(code)) score += 35;
        else if (noteQ.includes(code)) score += 20;
      });

      // Exact match on all short correct answers (e.g., "Classic" + "Mobile", "current" + "email")
      if (correctAnswers.length >= 1) {
        const cleanAnswers = correctAnswers
          .map((a) => a.toLowerCase().replace(/^use the\s+/i, '').trim())
          .filter((a) => a.length >= 4);
        let matchedAnsCount = 0;
        cleanAnswers.forEach((a) => {
          if (noteAns.includes(a)) matchedAnsCount++;
        });
        if (cleanAnswers.length > 0 && matchedAnsCount === cleanAnswers.length) {
          score += cleanAnswers.length >= 2 ? 32 : 20;
        }
        // Special check for "current and email" style paired answers
        const subParts = ansJoined.split(/\band\b|,/).map((s) => s.trim()).filter((s) => s.length >= 4);
        if (subParts.length >= 2 && subParts.every((p) => noteAns.includes(p))) {
          score += 34;
        }
      }

      // Question token overlap (Jaccard-ish)
      const noteQTokens = extractSignatureTokens(noteQ);
      if (noteQTokens.length > 0 && qTokens.size > 0) {
        const overlap = noteQTokens.filter((t) => qTokens.has(t)).length;
        const ratio = overlap / Math.min(noteQTokens.length, qTokens.size);
        if (ratio >= 0.6 && overlap >= 2) score += 25;
        else if (overlap >= 2) score += overlap * 5;
      }

      // Guard against false positive when answer clearly differs
      if (score >= 30 && score > bestScore) {
        bestScore = score;
        bestNote = note;
      }
    });

    return bestNote;
  }

  function formatCodeLikeAnswer(ans) {
    const trimmed = (ans || '').trim();
    if (!trimmed) return '';
    // Wrap single identifier/API/role tokens in backticks for crisp display
    if (/^[a-zA-Z0-9_$.()-]+$/.test(trimmed) && (/[._$()]/.test(trimmed) || trimmed.length <= 24)) {
      return `\`${trimmed}\``;
    }
    return trimmed;
  }

  function parseUdemyText(rawText, exam) {
    const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
    if (!text) return { items: [], summary: null };

    // Match question headers in Korean Udemy ("질문 1정답...", "질문 4오답...", "질문 12 건너뜀...")
    // OR English Udemy ("Question 1Correct...", "Question 4Incorrect...", "Question 5Skipped...")
    const headerRegex = /(?:^|\n)\s*(?:질문|Question)\s*(\d+)\s*(정답|오답|건너뜀|생략됨|미답변|Correct|Incorrect|Skipped)\s*/gi;
    const matches = [];
    let m;
    while ((m = headerRegex.exec(text)) !== null) {
      matches.push({
        index: m.index,
        contentStart: m.index + m[0].length,
        number: parseInt(m[1], 10),
        statusRaw: m[2].trim()
      });
    }

    if (matches.length === 0) {
      return { items: [], summary: null };
    }

    const items = matches.map((mh, idx) => {
      const blockEnd = idx + 1 < matches.length ? matches[idx + 1].index : text.length;
      const block = text.slice(mh.contentStart, blockEnd).trim();

      const statusLower = mh.statusRaw.toLowerCase();
      const isCorrect = statusLower === '정답' || statusLower === 'correct';
      const isSkipped = ['건너뜀', '생략됨', '미답변', 'skipped'].includes(statusLower);

      // Split into Q+Choices part and Explanation part
      const expSplit = block.split(/(?:^|\n)\s*(?:전반적인 설명|Overall explanation|Explanation(?=\s*\n))/i);
      const bodyPart = (expSplit[0] || '').trim();
      const explanationPart = expSplit.length > 1 ? expSplit.slice(1).join('\n').trim() : '';

      const bodyLines = bodyPart
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      const questionText = bodyLines[0] || '';
      const choiceLines = bodyLines.slice(1);

      const correctAnswers = [];
      const wrongSelected = [];
      const missedCorrect = [];
      let pendingMarker = null;

      for (let i = 0; i < choiceLines.length; i++) {
        const line = choiceLines[i];
        const norm = normalizeMarker(line);
        if (CHOICE_MARKERS[norm]) {
          pendingMarker = CHOICE_MARKERS[norm];
          continue;
        }
        if (pendingMarker) {
          if (pendingMarker.correct) {
            correctAnswers.push(line);
            if (!pendingMarker.selected) {
              missedCorrect.push(line);
            }
          } else if (pendingMarker.selected) {
            wrongSelected.push(line);
          }
          pendingMarker = null;
        }
      }

      const domainId = classifyDomain(exam, questionText, correctAnswers, explanationPart);
      const keyPoint = extractKeyPoint(explanationPart, correctAnswers);
      const matchedNote = !isCorrect ? findMatchingWrongNote(exam, questionText, correctAnswers) : null;

      // Format clean answer & wrong-answer strings
      const formattedCorrect = correctAnswers.map(formatCodeLikeAnswer).join(', ');
      let formattedWrong = wrongSelected.map(formatCodeLikeAnswer).join(', ');
      if (missedCorrect.length > 0 && correctAnswers.length > 1) {
        const missedStr = `놓친 정답: ${missedCorrect.map(formatCodeLikeAnswer).join(', ')}`;
        formattedWrong = formattedWrong ? `${formattedWrong} (${missedStr})` : missedStr;
      }

      return {
        uid: `up-${mh.number}-${idx}`,
        number: mh.number,
        statusRaw: mh.statusRaw,
        isCorrect,
        isSkipped,
        question: questionText,
        correctAnswers,
        wrongSelected,
        missedCorrect,
        formattedCorrect: formattedCorrect || '(해설 참조)',
        formattedWrong,
        explanation: explanationPart,
        keyPoint,
        domainId,
        matchedNoteId: matchedNote ? matchedNote.id : null,
        matchedNoteTitle: matchedNote ? matchedNote.question : '',
        matchedNoteWrongCount: matchedNote ? matchedNote.wrongCount || 1 : 0,
        // Editable flags for import preview
        includeInImport: !isCorrect,
        mergeWithExisting: Boolean(matchedNote)
      };
    });

    // Compute comprehensive analytics summary
    const total = items.length;
    const correctCount = items.filter((it) => it.isCorrect).length;
    const wrongCount = total - correctCount;
    const accuracyPct = total > 0 ? Math.round((correctCount / total) * 1000) / 10 : 0;
    const repeatWrongCount = items.filter((it) => !it.isCorrect && it.matchedNoteId).length;
    const newWrongCount = items.filter((it) => !it.isCorrect && !it.matchedNoteId).length;

    const domainBreakdown = (exam && exam.domains ? exam.domains : []).map((d, idx) => {
      const domItems = items.filter((it) => it.domainId === d.id);
      const domCorrect = domItems.filter((it) => it.isCorrect).length;
      const domWrong = domItems.length - domCorrect;
      const domPct = domItems.length > 0 ? Math.round((domCorrect / domItems.length) * 100) : null;
      return {
        domainId: d.id,
        number: d.number || idx + 1,
        name: d.name,
        total: domItems.length,
        correct: domCorrect,
        wrong: domWrong,
        pct: domPct
      };
    });

    const weakDomains = domainBreakdown
      .filter((d) => d.wrong > 0)
      .sort((a, b) => b.wrong - a.wrong || (a.pct || 0) - (b.pct || 0));

    return {
      items,
      summary: {
        total,
        correctCount,
        wrongCount,
        accuracyPct,
        repeatWrongCount,
        newWrongCount,
        domainBreakdown,
        weakDomains
      }
    };
  }

  global.CertUdemyParser = {
    parseUdemyText,
    classifyDomain
  };
})(window);
