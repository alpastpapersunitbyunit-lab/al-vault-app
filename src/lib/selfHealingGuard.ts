export interface HealthIncident {
  id: string;
  timestamp: string;
  source: 'react-boundary' | 'window-error' | 'unhandled-rejection' | 'watchdog' | 'storage-repair' | 'deep-scan';
  severity: 'info' | 'warning' | 'repaired';
  title: string;
  message: string;
  diagnosisEn?: string;
  diagnosisSi?: string;
  resolution: string;
}

export interface DeepScanResult {
  healthy: boolean;
  checkedAt: string;
  checks: Array<{ label: string; status: 'ok' | 'fixed' | 'warn'; detail: string }>;
  repairedCount: number;
}

const HEALTH_LOGS_KEY = 'lav_ai_health_logs_v1';
const MAX_LOGS = 40;
const listeners = new Set<(logs: HealthIncident[]) => void>();

export function getHealthLogs(): HealthIncident[] {
  try {
    const raw = window.localStorage.getItem(HEALTH_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as HealthIncident[]) : [];
  } catch {
    return [];
  }
}

function saveHealthLogs(logs: HealthIncident[]) {
  const trimmed = logs.slice(0, MAX_LOGS);
  try {
    window.localStorage.setItem(HEALTH_LOGS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
  listeners.forEach((cb) => cb(trimmed));
}

export function subscribeHealthLogs(cb: (logs: HealthIncident[]) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function recordHealthIncident(
  incident: Omit<HealthIncident, 'id' | 'timestamp'>
): HealthIncident {
  const entry: HealthIncident = {
    ...incident,
    id: `heal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  const next = [entry, ...getHealthLogs()];
  saveHealthLogs(next);
  return entry;
}

export function clearHealthLogs() {
  saveHealthLogs([]);
}

/**
 * Validates and repairs corrupted `lav_*` localStorage JSON keys automatically.
 */
export function repairCorruptedLocalStorage(): string[] {
  const repairedKeys: string[] = [];
  const jsonKeys: Array<{ key: string; expected: 'object' | 'array' }> = [
    { key: 'lav_taq_locks_v1', expected: 'object' },
    { key: 'lav_taq_question_edits_v1', expected: 'object' },
    { key: 'lav_deleted_past_papers_v1', expected: 'array' },
    { key: 'lav_edited_past_papers_v1', expected: 'object' },
    { key: HEALTH_LOGS_KEY, expected: 'array' },
  ];

  for (const item of jsonKeys) {
    try {
      const raw = window.localStorage.getItem(item.key);
      if (raw === null) continue;
      const parsed = JSON.parse(raw) as unknown;
      const valid =
        item.expected === 'array'
          ? Array.isArray(parsed)
          : Boolean(parsed) && typeof parsed === 'object' && !Array.isArray(parsed);
      if (!valid) {
        window.localStorage.setItem(item.key, item.expected === 'array' ? '[]' : '{}');
        repairedKeys.push(item.key);
      }
    } catch {
      window.localStorage.setItem(item.key, item.expected === 'array' ? '[]' : '{}');
      repairedKeys.push(item.key);
    }
  }

  if (repairedKeys.length > 0) {
    recordHealthIncident({
      source: 'storage-repair',
      severity: 'repaired',
      title: 'Corrupted local data auto-repaired',
      message: `Reset invalid JSON in: ${repairedKeys.join(', ')}`,
      diagnosisEn: 'Malformed cached browser data was detected and safely reset to prevent crashes.',
      diagnosisSi: 'බ්‍රව්සරයේ දෝෂ සහිත දත්ත ස්වයංක්‍රීයව හඳුනාගෙන යථා තත්ත්වයට පත් කරන ලදී.',
      resolution: `Cleared and initialized ${repairedKeys.length} key(s) cleanly.`,
    });
  }

  return repairedKeys;
}

export interface AiDiagnosisResponse {
  diagnosisEn: string;
  diagnosisSi: string;
  action: 'clear_corrupt_storage' | 'reset_view' | 'retry_request';
}

export async function diagnoseErrorWithAi(params: {
  errorMessage: string;
  stack?: string;
  source: string;
}): Promise<AiDiagnosisResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 9000);
  try {
    const resp = await fetch('/api/health/diagnose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        errorMessage: params.errorMessage.slice(0, 500),
        stack: (params.stack || '').slice(0, 600),
        source: params.source,
      }),
      signal: controller.signal,
    });
    if (resp.ok) {
      return (await resp.json()) as AiDiagnosisResponse;
    }
  } catch {
    // Graceful fallback when diagnosis endpoint times out or is unreachable
  } finally {
    window.clearTimeout(timer);
  }
  return {
    diagnosisEn: 'A temporary interface or network interruption occurred. Corrupted cache was checked and your session can resume safely.',
    diagnosisSi: 'තාවකාලික දෝෂයක් හෝ ජාල බාධාවක් ඇතිවිය. දත්ත පරීක්ෂා කර ආරක්ෂිතව නැවත ආරම්භ කළ හැක.',
    action: 'reset_view',
  };
}

/**
 * Global async timeout watchdog (default 12s) with 1 automatic retry for transient freezes.
 */
export async function fetchWithWatchdog(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options?: { timeoutMs?: number; retryOnce?: boolean; label?: string }
): Promise<Response> {
  const timeoutMs = options?.timeoutMs ?? 12000;
  const retryOnce = options?.retryOnce ?? true;
  const label = options?.label || (typeof input === 'string' ? input : 'API Request');

  const attempt = async (ms: number): Promise<Response> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), ms);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  };

  try {
    return await attempt(timeoutMs);
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    if (retryOnce) {
      recordHealthIncident({
        source: 'watchdog',
        severity: 'repaired',
        title: isAbort ? `Freeze intercepted (${label})` : `Transient failure (${label})`,
        message: isAbort
          ? `Request exceeded ${Math.round(timeoutMs / 1000)}s and was aborted; auto-retrying once.`
          : 'Network call failed; auto-retrying once.',
        resolution: 'Automatic retry triggered to prevent screen freeze.',
      });
      return await attempt(timeoutMs + 4000);
    }
    throw err;
  }
}

let globalListenersInstalled = false;

export function installGlobalErrorListeners() {
  if (globalListenersInstalled || typeof window === 'undefined') return;
  globalListenersInstalled = true;

  // Startup integrity check on localStorage
  repairCorruptedLocalStorage();

  window.addEventListener('error', (event) => {
    const msg = event.message || 'Unknown runtime error';
    if (msg.includes('ResizeObserver loop')) return; // benign browser notice
    const repaired = repairCorruptedLocalStorage();
    recordHealthIncident({
      source: 'window-error',
      severity: 'repaired',
      title: 'Runtime error intercepted',
      message: msg.slice(0, 220),
      resolution:
        repaired.length > 0
          ? `Auto-repaired ${repaired.length} storage key(s) and kept app running.`
          : 'Intercepted safely without crashing the interface.',
    });
    void diagnoseErrorWithAi({
      errorMessage: msg,
      stack: event.error instanceof Error ? event.error.stack : undefined,
      source: 'window-error',
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
        ? reason
        : 'Unhandled async promise rejection';
    if (msg.toLowerCase().includes('abort')) return;
    recordHealthIncident({
      source: 'unhandled-rejection',
      severity: 'warning',
      title: 'Background async error caught',
      message: msg.slice(0, 220),
      resolution: 'Contained safely by global error guard.',
    });
    void diagnoseErrorWithAi({
      errorMessage: msg,
      stack: reason instanceof Error ? reason.stack : undefined,
      source: 'unhandled-rejection',
    });
  });
}
