// js/cloudSync.js
// GitHub Private Gist Cloud Sync Engine (PC <-> Work PC <-> Mobile PWA)
// Keeps GitHub Personal Access Token strictly separate from exported exam JSON data.

(function (global) {
  'use strict';

  const SYNC_CONFIG_KEY = 'certprep_sync_config_v1';
  const GIST_FILENAME = 'certprep-studio-data.json';
  const GIST_DESCRIPTION = 'CertPrep Studio — 자격증 스터디 플래너 자동 동기화 데이터 (Private)';
  const API_BASE = 'https://api.github.com';

  const statusListeners = new Set();
  let debounceTimer = null;
  let isSyncing = false;
  let isApplyingRemote = false;

  const runtimeStatus = {
    state: 'disconnected', // 'disconnected' | 'syncing' | 'synced' | 'offline' | 'error'
    message: '미연결',
    lastError: ''
  };

  function loadConfig() {
    try {
      const raw = localStorage.getItem(SYNC_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          enabled: Boolean(parsed.enabled),
          token: parsed.token || '',
          gistId: parsed.gistId || '',
          username: parsed.username || '',
          autoSync: parsed.autoSync !== false,
          lastSyncedAt: parsed.lastSyncedAt || ''
        };
      }
    } catch (e) {
      console.warn('Failed to read sync config:', e);
    }
    return {
      enabled: false,
      token: '',
      gistId: '',
      username: '',
      autoSync: true,
      lastSyncedAt: ''
    };
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(cfg));
    } catch (e) {
      console.error('Failed to save sync config:', e);
    }
  }

  function getConfig() {
    return loadConfig();
  }

  function getStatus() {
    return { ...runtimeStatus, config: loadConfig() };
  }

  function setStatus(state, message, lastError) {
    runtimeStatus.state = state;
    runtimeStatus.message = message || '';
    runtimeStatus.lastError = lastError || '';
    statusListeners.forEach((fn) => {
      try {
        fn(getStatus());
      } catch (e) {
        console.error('Sync status listener error:', e);
      }
    });
  }

  function subscribe(fn) {
    statusListeners.add(fn);
    return () => statusListeners.delete(fn);
  }

  function isConfigured() {
    const cfg = loadConfig();
    return Boolean(cfg.enabled && cfg.token && cfg.gistId);
  }

  async function githubFetch(path, token, options) {
    const opts = options || {};
    const headers = Object.assign(
      {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28'
      },
      opts.headers || {}
    );
    if (opts.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
    }

    const res = await fetch(`${API_BASE}${path}`, {
      method: opts.method || 'GET',
      headers,
      body: opts.body
    });

    if (!res.ok) {
      let errDetail = `HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson && errJson.message) errDetail = `${errJson.message} (${res.status})`;
      } catch (e) {
        // ignore parse error
      }
      if (res.status === 401) {
        throw new Error('GitHub 토큰이 유효하지 않거나 만료되었습니다. 토큰을 다시 확인해 주세요.');
      }
      if (res.status === 403) {
        throw new Error('GitHub 권한(gist)이 부족하거나 요청 한도에 도달했습니다.');
      }
      if (res.status === 404) {
        throw new Error('연결된 Gist를 찾을 수 없습니다. (삭제되었거나 권한 없음)');
      }
      throw new Error(errDetail);
    }

    return res.json();
  }

  async function fetchCurrentUser(token) {
    const user = await githubFetch('/user', token);
    return user && user.login ? user.login : '';
  }

  async function findExistingCertPrepGist(token) {
    const gists = await githubFetch('/gists?per_page=100', token);
    if (!Array.isArray(gists)) return null;
    const found = gists.find((g) => g && g.files && g.files[GIST_FILENAME]);
    return found ? found.id : null;
  }

  async function createPrivateGist(token, appState) {
    const payload = {
      description: GIST_DESCRIPTION,
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(appState, null, 2)
        }
      }
    };
    const created = await githubFetch('/gists', token, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return created.id;
  }

  async function readRemoteState(token, gistId) {
    const gist = await githubFetch(`/gists/${encodeURIComponent(gistId)}`, token);
    const fileObj = gist && gist.files && gist.files[GIST_FILENAME];
    if (!fileObj) return null;

    let rawContent = fileObj.content || '';
    if (fileObj.truncated && fileObj.raw_url) {
      const rawRes = await fetch(fileObj.raw_url);
      if (rawRes.ok) rawContent = await rawRes.text();
    }
    if (!rawContent.trim()) return null;

    const parsed = JSON.parse(rawContent);
    if (parsed && Array.isArray(parsed.exams) && parsed.exams.length > 0) {
      return parsed;
    }
    return null;
  }

  async function writeRemoteState(token, gistId, appState) {
    const payload = {
      description: GIST_DESCRIPTION,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(appState, null, 2)
        }
      }
    };
    await githubFetch(`/gists/${encodeURIComponent(gistId)}`, token, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  // Connect & auto-discover or auto-create Private Gist
  async function connect(tokenInput, optionalGistId) {
    const token = (tokenInput || '').trim();
    const manualGistId = (optionalGistId || '').trim();
    if (!token) throw new Error('GitHub Personal Access Token을 입력해 주세요.');

    setStatus('syncing', 'GitHub 연결 확인 중...');
    try {
      const username = await fetchCurrentUser(token);
      let gistId = manualGistId;
      let isNewGist = false;

      if (!gistId) {
        gistId = await findExistingCertPrepGist(token);
      }

      const localState = global.CertStore.getState();

      if (!gistId) {
        // First time ever: create Private Gist with current local data
        gistId = await createPrivateGist(token, localState);
        isNewGist = true;
      }

      const nowIso = new Date().toISOString();
      const cfg = {
        enabled: true,
        token,
        gistId,
        username,
        autoSync: true,
        lastSyncedAt: nowIso
      };
      saveConfig(cfg);

      if (isNewGist) {
        setStatus('synced', '동기화 완료');
        return {
          ok: true,
          action: 'created',
          username,
          gistId,
          message: `@${username} 계정에 새 비공개 Gist를 생성하고 현재 데이터를 업로드했습니다.`
        };
      }

      // Existing Gist found: smart sync!
      const syncRes = await syncNow({ silent: true });
      return {
        ok: true,
        action: syncRes.direction || 'synced',
        username,
        gistId,
        message: `@${username} 계정의 기존 클라우드 데이터와 연결되었습니다! (${syncRes.summary})`
      };
    } catch (err) {
      setStatus('error', '연결 실패', err.message);
      throw err;
    }
  }

  function disconnect() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    saveConfig({
      enabled: false,
      token: '',
      gistId: '',
      username: '',
      autoSync: true,
      lastSyncedAt: ''
    });
    setStatus('disconnected', '미연결', '');
  }

  function toggleAutoSync(enabled) {
    const cfg = loadConfig();
    cfg.autoSync = Boolean(enabled);
    saveConfig(cfg);
    setStatus(runtimeStatus.state, runtimeStatus.message, runtimeStatus.lastError);
  }

  // Smart two-way sync based on updatedAt timestamps
  async function syncNow(opts) {
    const options = opts || {};
    const cfg = loadConfig();
    if (!cfg.enabled || !cfg.token || !cfg.gistId) {
      setStatus('disconnected', '미연결');
      return { ok: false, summary: '동기화가 설정되지 않았습니다.' };
    }

    if (!navigator.onLine) {
      setStatus('offline', '오프라인 (온라인 시 자동 동기화)');
      return { ok: false, summary: '현재 오프라인 상태입니다.' };
    }

    if (isSyncing) return { ok: true, summary: '이미 동기화 중입니다.' };
    isSyncing = true;
    setStatus('syncing', '동기화 중...');

    try {
      const remoteState = await readRemoteState(cfg.token, cfg.gistId);
      const localState = global.CertStore.getState();

      const localTs = Date.parse(localState.updatedAt || '') || 0;
      const remoteTs = remoteState ? Date.parse(remoteState.updatedAt || '') || 0 : 0;

      let direction = 'noop';
      let summary = '이미 최신 상태입니다.';

      if (!remoteState || localTs > remoteTs) {
        // Push local -> remote
        if (!localState.updatedAt) {
          localState.updatedAt = new Date().toISOString();
        }
        await writeRemoteState(cfg.token, cfg.gistId, localState);
        direction = 'pushed';
        summary = '내 기기의 최신 변경 사항을 클라우드에 저장했습니다.';
      } else if (remoteTs > localTs) {
        // Pull remote -> local
        isApplyingRemote = true;
        try {
          global.CertStore.applyRemoteState(remoteState);
        } finally {
          isApplyingRemote = false;
        }
        direction = 'pulled';
        summary = '클라우드의 최신 데이터를 불러왔습니다.';
      }

      cfg.lastSyncedAt = new Date().toISOString();
      saveConfig(cfg);
      setStatus('synced', '동기화 완료');

      if (!options.silent && direction !== 'noop') {
        global.CertUtils.showToast(`☁️ ${summary}`, 'success');
      }
      return { ok: true, direction, summary };
    } catch (err) {
      setStatus('error', '동기화 오류', err.message);
      if (!options.silent) {
        global.CertUtils.showToast(`동기화 오류: ${err.message}`, 'error');
      }
      return { ok: false, summary: err.message };
    } finally {
      isSyncing = false;
    }
  }

  async function forcePush() {
    const cfg = loadConfig();
    if (!cfg.enabled || !cfg.token || !cfg.gistId) {
      throw new Error('먼저 GitHub 동기화를 연결해 주세요.');
    }
    setStatus('syncing', '클라우드에 업로드 중...');
    try {
      const localState = global.CertStore.getState();
      localState.updatedAt = new Date().toISOString();
      await writeRemoteState(cfg.token, cfg.gistId, localState);
      cfg.lastSyncedAt = localState.updatedAt;
      saveConfig(cfg);
      setStatus('synced', '업로드 완료');
      global.CertUtils.showToast('☁️ 현재 기기 데이터로 클라우드를 업데이트했습니다.', 'success');
    } catch (err) {
      setStatus('error', '업로드 실패', err.message);
      throw err;
    }
  }

  async function forcePull() {
    const cfg = loadConfig();
    if (!cfg.enabled || !cfg.token || !cfg.gistId) {
      throw new Error('먼저 GitHub 동기화를 연결해 주세요.');
    }
    setStatus('syncing', '클라우드에서 불러오는 중...');
    try {
      const remoteState = await readRemoteState(cfg.token, cfg.gistId);
      if (!remoteState) {
        throw new Error('클라우드에 저장된 데이터가 없습니다.');
      }
      isApplyingRemote = true;
      try {
        global.CertStore.applyRemoteState(remoteState);
      } finally {
        isApplyingRemote = false;
      }
      cfg.lastSyncedAt = new Date().toISOString();
      saveConfig(cfg);
      setStatus('synced', '불러오기 완료');
      global.CertUtils.showToast('☁️ 클라우드 최신 데이터로 이 기기를 업데이트했습니다.', 'success');
    } catch (err) {
      setStatus('error', '불러오기 실패', err.message);
      throw err;
    }
  }

  // Triggered automatically whenever CertStore mutates locally
  function scheduleAutoPush() {
    if (isApplyingRemote) return;
    const cfg = loadConfig();
    if (!cfg.enabled || !cfg.autoSync || !cfg.token || !cfg.gistId) return;

    if (!navigator.onLine) {
      setStatus('offline', '오프라인 변경 대기');
      return;
    }

    if (debounceTimer) clearTimeout(debounceTimer);
    setStatus('syncing', '저장 예약 중...');
    debounceTimer = setTimeout(async () => {
      debounceTimer = null;
      if (isSyncing) return;
      isSyncing = true;
      setStatus('syncing', '자동 업로드 중...');
      try {
        const localState = global.CertStore.getState();
        await writeRemoteState(cfg.token, cfg.gistId, localState);
        const latestCfg = loadConfig();
        latestCfg.lastSyncedAt = new Date().toISOString();
        saveConfig(latestCfg);
        setStatus('synced', '동기화 완료');
      } catch (err) {
        setStatus('error', '자동 저장 실패', err.message);
      } finally {
        isSyncing = false;
      }
    }, 1600);
  }

  function init() {
    const cfg = loadConfig();
    if (cfg.enabled && cfg.token && cfg.gistId) {
      if (navigator.onLine) {
        setStatus('synced', '연결됨');
        // Pull latest changes shortly after startup
        setTimeout(() => {
          syncNow({ silent: false });
        }, 400);
      } else {
        setStatus('offline', '오프라인 모드');
      }
    } else {
      setStatus('disconnected', '미연결');
    }

    // Auto-sync when returning to app/tab (e.g., switching from phone to work PC)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const latest = loadConfig();
        if (latest.enabled && latest.autoSync && navigator.onLine) {
          syncNow({ silent: true });
        }
      }
    });

    window.addEventListener('online', () => {
      const latest = loadConfig();
      if (latest.enabled && latest.autoSync) {
        syncNow({ silent: false });
      }
    });

    window.addEventListener('offline', () => {
      const latest = loadConfig();
      if (latest.enabled) {
        setStatus('offline', '오프라인 모드');
      }
    });
  }

  global.CertCloudSync = {
    GIST_FILENAME,
    init,
    getConfig,
    getStatus,
    isConfigured,
    subscribe,
    connect,
    disconnect,
    toggleAutoSync,
    syncNow,
    forcePush,
    forcePull,
    scheduleAutoPush
  };
})(window);
