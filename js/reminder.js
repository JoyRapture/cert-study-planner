// js/reminder.js
// Daily 07:00 & 19:00 Study Alarm Engine (Web Notifications + Audio Chime + Multi-Device ICS Calendar Export)

(function (global) {
  'use strict';

  const REMINDER_KEY = 'certprep_reminder_config_v1';
  const FIRED_KEY = 'certprep_reminder_fired_v1';

  let checkInterval = null;
  const listeners = new Set();

  function loadConfig() {
    try {
      const raw = localStorage.getItem(REMINDER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          enabled: parsed.enabled !== false,
          times: Array.isArray(parsed.times) && parsed.times.length > 0 ? parsed.times : ['07:00', '19:00'],
          skipOffDays: parsed.skipOffDays !== false,
          soundEnabled: parsed.soundEnabled !== false
        };
      }
    } catch (e) {
      console.warn('Failed to load reminder config:', e);
    }
    return {
      enabled: true,
      times: ['07:00', '19:00'],
      skipOffDays: true,
      soundEnabled: true
    };
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(REMINDER_KEY, JSON.stringify(cfg));
    } catch (e) {
      console.error('Failed to save reminder config:', e);
    }
    notifyListeners();
  }

  function getConfig() {
    return loadConfig();
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function notifyListeners() {
    const cfg = loadConfig();
    listeners.forEach((fn) => {
      try {
        fn(cfg);
      } catch (e) {
        console.error('Reminder listener error:', e);
      }
    });
  }

  function getPermissionState() {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission; // 'default' | 'granted' | 'denied'
  }

  async function requestPermission() {
    if (typeof Notification === 'undefined') {
      global.CertUtils.showToast('이 브라우저에서는 시스템 알림을 지원하지 않습니다.', 'warning');
      return 'unsupported';
    }
    const perm = await Notification.requestPermission();
    notifyListeners();
    if (perm === 'granted') {
      global.CertUtils.showToast('🔔 알림 권한이 허용되었습니다! 매일 정각에 알려드릴게요.', 'success');
    } else if (perm === 'denied') {
      global.CertUtils.showToast('브라우저 설정에서 알림 권한이 차단되어 있습니다.', 'warning');
    }
    return perm;
  }

  function buildReminderContent(exam, timeLabel) {
    const todayStr = global.CertUtils.getTodayDateStr();
    const cd = global.CertUtils.getCountdownParts(exam.targetDateTime);
    const stats = global.CertStore.computeExamStats(exam);
    const todayPlan = exam.schedule.find((d) => d.date === todayStr);

    const isMorning = parseInt((timeLabel || '07:00').split(':')[0], 10) < 12;
    const greeting = isMorning ? '☀️ 오전 워밍업 알람' : '🌙 저녁 집중 공부 알람';
    const title = `[${exam.badge || exam.title} ${cd.dDayLabel}] ${greeting}`;

    let body = '';
    if (todayPlan && todayPlan.isOffDay) {
      body = `오늘은 공식 휴무일(${todayPlan.offReason || '휴식'})입니다. 푹 쉬고 내일 다시 달려요!`;
    } else if (todayPlan && todayPlan.tasks.length > 0) {
      const remaining = todayPlan.tasks.filter((t) => !t.done);
      if (remaining.length === 0) {
        body = `오늘의 미션 ${todayPlan.tasks.length}건을 모두 완료했어요! 플래시카드로 가볍게 복습해 볼까요?`;
      } else {
        const preview = remaining.map((t) => `• ${t.text}`).slice(0, 2).join('\n');
        body = `남은 미션 ${remaining.length}건 · 2중 오답 ${stats.doubleWrongCount}건\n${preview}`;
      }
    } else {
      body = `전체 진도율 ${stats.taskProgressPct}% · 2중 오답 ${stats.doubleWrongCount}건 · 오늘도 목표를 향해 한 걸음!`;
    }

    return { title, body, isOffDay: Boolean(todayPlan && todayPlan.isOffDay) };
  }

  async function fireNotification(timeLabel, isTest) {
    const cfg = loadConfig();
    const exam = global.CertStore.getActiveExam();
    if (!exam) return;

    const content = buildReminderContent(exam, timeLabel);
    if (!isTest && cfg.skipOffDays && content.isOffDay) {
      return;
    }

    if (cfg.soundEnabled) {
      global.CertUtils.playChime();
    }

    global.CertUtils.showToast(`${content.title} — ${content.body.replace(/\n/g, ' ')}`, 'success');

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && reg.showNotification) {
            await reg.showNotification(content.title, {
              body: content.body,
              icon: './icons/icon-192.png',
              badge: './icons/favicon-64.png',
              tag: `certprep-alarm-${timeLabel || 'test'}`,
              renotify: true
            });
            return;
          }
        }
        new Notification(content.title, {
          body: content.body,
          icon: './icons/icon-192.png'
        });
      } catch (e) {
        console.warn('Native notification display failed:', e);
      }
    }
  }

  function hasFiredToday(dateStr, timeStr) {
    try {
      const raw = localStorage.getItem(FIRED_KEY);
      const map = raw ? JSON.parse(raw) : {};
      return Boolean(map[`${dateStr}_${timeStr}`]);
    } catch (e) {
      return false;
    }
  }

  function markFiredToday(dateStr, timeStr) {
    try {
      const raw = localStorage.getItem(FIRED_KEY);
      const map = raw ? JSON.parse(raw) : {};
      // Clean old keys older than today
      Object.keys(map).forEach((k) => {
        if (!k.startsWith(dateStr)) delete map[k];
      });
      map[`${dateStr}_${timeStr}`] = true;
      localStorage.setItem(FIRED_KEY, JSON.stringify(map));
    } catch (e) {
      // ignore
    }
  }

  function checkScheduledAlarms() {
    const cfg = loadConfig();
    if (!cfg.enabled || !cfg.times.length) return;

    const now = new Date();
    const dateStr = global.CertUtils.getTodayDateStr();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const currentHm = `${hh}:${mm}`;

    if (cfg.times.includes(currentHm) && !hasFiredToday(dateStr, currentHm)) {
      markFiredToday(dateStr, currentHm);
      fireNotification(currentHm, false);
    }
  }

  // Generate universal .ics Calendar file with 07:00 & 19:00 VALARM alerts for Phone (iOS/Android) + PC (Outlook/Google Calendar)
  function escapeIcsText(str) {
    return String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function generateIcsContent(exam) {
    const cfg = loadConfig();
    const times = cfg.times.length > 0 ? cfg.times : ['07:00', '19:00'];
    const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CertPrep Studio//Daily Study Alarm//KO',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${escapeIcsText(exam.title)} 학습 알람`,
      'X-WR-TIMEZONE:Asia/Seoul',
      'BEGIN:VTIMEZONE',
      'TZID:Asia/Seoul',
      'BEGIN:STANDARD',
      'DTSTART:19700101T000000',
      'TZOFFSETFROM:+0900',
      'TZOFFSETTO:+0900',
      'TZNAME:KST',
      'END:STANDARD',
      'END:VTIMEZONE'
    ];

    const days = exam.schedule && exam.schedule.length > 0 ? exam.schedule : [];

    days.forEach((day) => {
      if (cfg.skipOffDays && day.isOffDay) return;
      const ymd = day.date.replace(/-/g, '');
      const taskSummary =
        day.tasks && day.tasks.length > 0
          ? day.tasks.map((t, i) => `${i + 1}. ${t.text}`).join('\n')
          : day.isOffDay
          ? `휴무일: ${day.offReason || '휴식'}`
          : '오늘의 학습 목표를 점검하세요.';

      times.forEach((timeStr) => {
        const parts = timeStr.split(':');
        const hh = String(parseInt(parts[0], 10) || 7).padStart(2, '0');
        const mm = String(parseInt(parts[1], 10) || 0).padStart(2, '0');
        const endDateObj = new Date(2000, 0, 1, parseInt(hh, 10), parseInt(mm, 10) + 15);
        const endHh = String(endDateObj.getHours()).padStart(2, '0');
        const endMm = String(endDateObj.getMinutes()).padStart(2, '0');

        const isMorning = parseInt(hh, 10) < 12;
        const slotTitle = isMorning
          ? `[${exam.badge || exam.title}] ☀️ 오전 플래시카드·미션 점검`
          : `[${exam.badge || exam.title}] 🌙 저녁 집중 공부 (${day.hoursLabel || '2h'})`;

        const uid = `certprep-${exam.id}-${ymd}-${hh}${mm}@certprep.local`;
        lines.push(
          'BEGIN:VEVENT',
          `UID:${uid}`,
          `DTSTAMP:${nowStamp}`,
          `DTSTART;TZID=Asia/Seoul:${ymd}T${hh}${mm}00`,
          `DTEND;TZID=Asia/Seoul:${ymd}T${endHh}${endMm}00`,
          `SUMMARY:${escapeIcsText(slotTitle)}`,
          `DESCRIPTION:${escapeIcsText(`오늘의 미션:\n${taskSummary}`)}`,
          'BEGIN:VALARM',
          'TRIGGER:PT0M',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsText(slotTitle)}`,
          'END:VALARM',
          'END:VEVENT'
        );
      });
    });

    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  function downloadIcsFile(exam) {
    const content = generateIcsContent(exam);
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (exam.badge || 'cert').toLowerCase();
    a.href = url;
    a.download = `certprep-${slug}-daily-alarm-07-19.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function updateConfig(partial) {
    const cur = loadConfig();
    const next = Object.assign({}, cur, partial);
    saveConfig(next);
    return next;
  }

  function addTime(timeStr) {
    const clean = (timeStr || '').trim();
    if (!/^\d{2}:\d{2}$/.test(clean)) return;
    const cfg = loadConfig();
    if (!cfg.times.includes(clean)) {
      cfg.times.push(clean);
      cfg.times.sort();
      saveConfig(cfg);
    }
  }

  function removeTime(timeStr) {
    const cfg = loadConfig();
    cfg.times = cfg.times.filter((t) => t !== timeStr);
    saveConfig(cfg);
  }

  function init() {
    if (checkInterval) clearInterval(checkInterval);
    checkScheduledAlarms();
    checkInterval = setInterval(checkScheduledAlarms, 20000);
  }

  global.CertReminder = {
    init,
    getConfig,
    updateConfig,
    addTime,
    removeTime,
    subscribe,
    getPermissionState,
    requestPermission,
    fireNotification,
    downloadIcsFile
  };
})(window);
