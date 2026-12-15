const DEVICE_ID_KEY = 'lav_device_id_v1';

export function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    const id = `dev-${rand}`;
    window.localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return `dev-ephemeral-${navigator.userAgent.length}-${screen.width}x${screen.height}`;
  }
}

export function getDeviceLabel(): string {
  const ua = navigator.userAgent || '';
  let os = 'Unknown OS';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return `${browser} on ${os} (${screen.width}x${screen.height})`;
}

export interface VpnCheckResult {
  blocked: boolean;
  reason?: string;
  ip?: string;
  country?: string;
  countryCode?: string;
}

export async function checkVpnOrProxy(): Promise<VpnCheckResult> {
  // Primary: ipwho.is
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const resp = await fetch('https://ipwho.is/', { signal: controller.signal });
    window.clearTimeout(timer);
    if (resp.ok) {
      const data = (await resp.json()) as {
        success?: boolean;
        ip?: string;
        country?: string;
        country_code?: string;
        security?: { vpn?: boolean; proxy?: boolean; tor?: boolean; hosting?: boolean };
        connection?: { org?: string; isp?: string };
      };
      if (data.success !== false) {
        const isVpn = Boolean(data.security?.vpn || data.security?.proxy || data.security?.tor);
        const cc = (data.country_code || '').toUpperCase();
        if (isVpn) {
          return {
            blocked: true,
            reason: 'Active VPN / Proxy / Tor connection detected',
            ip: data.ip,
            country: data.country,
            countryCode: cc,
          };
        }
        if (cc && cc !== 'LK') {
          return {
            blocked: true,
            reason: `Non-Sri Lankan IP detected (${data.country || cc})`,
            ip: data.ip,
            country: data.country,
            countryCode: cc,
          };
        }
        return { blocked: false, ip: data.ip, country: data.country, countryCode: cc };
      }
    }
  } catch {
    // Fall through to secondary provider
  }

  // Fallback: ipapi.co
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const resp = await fetch('https://ipapi.co/json/', { signal: controller.signal });
    window.clearTimeout(timer);
    if (resp.ok) {
      const data = (await resp.json()) as {
        ip?: string;
        country_name?: string;
        country_code?: string;
        org?: string;
      };
      const cc = (data.country_code || '').toUpperCase();
      if (cc && cc !== 'LK') {
        return {
          blocked: true,
          reason: `Non-Sri Lankan IP detected (${data.country_name || cc})`,
          ip: data.ip,
          country: data.country_name,
          countryCode: cc,
        };
      }
      return { blocked: false, ip: data.ip, country: data.country_name, countryCode: cc };
    }
  } catch {
    // Fail open if both external IP APIs are unreachable (e.g. offline/adblocker)
  }

  return { blocked: false };
}
