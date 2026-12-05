import { Capacitor } from '@capacitor/core';

const LOCAL_HTTP_HOSTS = new Set(['localhost', '127.0.0.1']);

export const getConfiguredApiBaseUrl = (): string => {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim();
  if (!raw || raw === 'undefined' || raw === 'null') return '';

  const normalized =
    /^https?:\/\//i.test(raw)
      ? raw
      : /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(raw)
        ? `http://${raw}`
        : `https://${raw}`;

  try {
    const parsed = new URL(normalized);
    const isSecure =
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' && LOCAL_HTTP_HOSTS.has(parsed.hostname));
    if (!isSecure) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
};

export const isApiEndpointAvailable = (): boolean => {
  if (!Capacitor.isNativePlatform()) {
    return true;
  }
  return Boolean(getConfiguredApiBaseUrl());
};

export const buildApiUrl = (apiPath: string): string => {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const baseUrl = getConfiguredApiBaseUrl();
  return baseUrl ? `${baseUrl}${normalizedPath}` : normalizedPath;
};
