import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';

export const BACKUP_SCHEMA_APP = 'mumin-rehberi';
export const BACKUP_SCHEMA_VERSION = 1;
const MAX_BACKUP_BYTES = 1024 * 1024; // 1 MB

const EXACT_USER_DATA_KEYS = new Set([
  'kaza_counts',
  'user_stats',
  'daily_tasks',
  'tasks_date',
  'custom_tesbihat_sequence',
  'prayer_alarms',
  'prayer_alarm_offsets',
  'holiday_reminders_v2',
  'theme_mode',
  'vibration_enabled',
  'daily_engagement_notifications_enabled',
]);

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const isPlainObject = (val: unknown): val is Record<string, unknown> =>
  Boolean(val) && typeof val === 'object' && !Array.isArray(val);

const isAllowedUserDataKey = (key: string): boolean => {
  if (!key || key.length > 80 || FORBIDDEN_KEYS.has(key)) return false;
  if (EXACT_USER_DATA_KEYS.has(key)) return true;
  if (key.startsWith('zikir_') || key.startsWith('daily_zikir_') || key.startsWith('completed_prayers_')) {
    return /^[a-zA-Z0-9_ .:-]+$/.test(key);
  }
  return false;
};

const isFiniteNumInRange = (val: unknown, min: number, max: number): val is number =>
  typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;

const validateEntryValue = (key: string, value: unknown): value is string => {
  if (typeof value !== 'string' || value.length > 200000) return false;

  try {
    if (key === 'theme_mode') {
      return value === 'light' || value === 'dark' || value === 'system' || value === 'dynamic';
    }
    if (key === 'vibration_enabled' || key === 'daily_engagement_notifications_enabled') {
      return value === 'true' || value === 'false';
    }
    if (key === 'tasks_date') {
      return value.trim().length > 0 && value.length <= 64;
    }
    if (key === 'zikir_count' || key === 'zikir_target' || key.startsWith('daily_zikir_')) {
      const n = Number(value);
      return Number.isInteger(n) && n >= 0 && n <= 10000000;
    }
    if (key === 'zikir_name') {
      return value.trim().length > 0 && value.length <= 120;
    }
    if (key.startsWith('zikir_')) {
      return value.length <= 500;
    }

    const parsed = JSON.parse(value);

    if (key === 'kaza_counts') {
      if (!isPlainObject(parsed)) return false;
      return Object.entries(parsed).every(
        ([k, v]) => typeof k === 'string' && k.length <= 32 && isFiniteNumInRange(v, 0, 100000)
      );
    }

    if (key === 'user_stats') {
      if (!isPlainObject(parsed)) return false;
      const requiredNums = ['totalZikir', 'totalPrayers', 'streak', 'xp', 'level'];
      for (const field of requiredNums) {
        if (!isFiniteNumInRange(parsed[field], 0, 100000000)) return false;
      }
      const optionalNums = ['quizCorrect', 'kazaPaid', 'pagesRead', 'totalDaysActive'];
      for (const field of optionalNums) {
        if (parsed[field] !== undefined && !isFiniteNumInRange(parsed[field], 0, 100000000)) {
          return false;
        }
      }
      if (parsed.lastLogin !== undefined && typeof parsed.lastLogin !== 'string') return false;
      return true;
    }

    if (key === 'daily_tasks') {
      if (!Array.isArray(parsed) || parsed.length > 20) return false;
      const validTypes = new Set(['zikir', 'prayer', 'quiz', 'read', 'kaza']);
      return parsed.every(
        (t) =>
          isPlainObject(t) &&
          typeof t.id === 'number' &&
          Number.isFinite(t.id) &&
          typeof t.text === 'string' &&
          t.text.length <= 200 &&
          isFiniteNumInRange(t.target, 1, 100000) &&
          isFiniteNumInRange(t.current, 0, 100000) &&
          typeof t.type === 'string' &&
          validTypes.has(t.type) &&
          isFiniteNumInRange(t.xpReward, 0, 10000) &&
          typeof t.completed === 'boolean'
      );
    }

    if (key === 'custom_tesbihat_sequence') {
      if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 50) return false;
      return parsed.every(
        (step) =>
          isPlainObject(step) &&
          typeof step.name === 'string' &&
          step.name.trim().length > 0 &&
          step.name.length <= 120 &&
          isFiniteNumInRange(step.target, 1, 10000)
      );
    }

    if (key === 'prayer_alarms') {
      if (!isPlainObject(parsed)) return false;
      return Object.entries(parsed).every(
        ([k, v]) => typeof k === 'string' && k.length <= 32 && typeof v === 'boolean'
      );
    }

    if (key === 'prayer_alarm_offsets') {
      if (!isPlainObject(parsed)) return false;
      return Object.entries(parsed).every(
        ([k, v]) => typeof k === 'string' && k.length <= 32 && isFiniteNumInRange(v, -180, 180)
      );
    }

    if (key === 'holiday_reminders_v2') {
      if (!isPlainObject(parsed)) return false;
      return Object.entries(parsed).every(
        ([k, v]) =>
          typeof k === 'string' &&
          k.length <= 120 &&
          Array.isArray(v) &&
          v.length <= 10 &&
          v.every((d) => isFiniteNumInRange(d, 0, 30))
      );
    }

    if (key.startsWith('completed_prayers_')) {
      if (!Array.isArray(parsed) || parsed.length > 10) return false;
      return parsed.every((p) => typeof p === 'string' && p.trim().length > 0 && p.length <= 40);
    }

    return false;
  } catch {
    return false;
  }
};

export interface BackupPayload {
  app: typeof BACKUP_SCHEMA_APP;
  version: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  data: Record<string, string>;
}

export const collectUserDataBackup = (): BackupPayload => {
  const data: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !isAllowedUserDataKey(key)) continue;
      const val = localStorage.getItem(key);
      if (val !== null && validateEntryValue(key, val)) {
        data[key] = val;
      }
    }
  }
  return {
    app: BACKUP_SCHEMA_APP,
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
};

export const exportUserDataBackup = async (): Promise<{ method: 'share' | 'download'; count: number }> => {
  const payload = collectUserDataBackup();
  const count = Object.keys(payload.data).length;
  const jsonString = JSON.stringify(payload, null, 2);
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `mumin-rehberi-yedek-${datePart}.json`;

  if (Capacitor.isNativePlatform()) {
    await Share.share({
      title: 'Mümin Rehberi Veri Yedeği',
      text: jsonString,
      dialogTitle: 'Yedeği Kaydet veya Paylaş',
    });
    return { method: 'share', count };
  }

  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { method: 'download', count };
};

export const restoreUserDataFromJson = (
  rawText: string
): { ok: true; restoredCount: number; data: Record<string, string> } | { ok: false; error: string } => {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Yedek dosyası boş.' };
  }
  if (rawText.length > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'Yedek dosyası çok büyük (en fazla 1 MB).' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Geçersiz JSON dosyası.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Yedek dosya formatı geçersiz.' };
  }
  if (parsed.app !== BACKUP_SCHEMA_APP || parsed.version !== BACKUP_SCHEMA_VERSION) {
    return { ok: false, error: 'Bu dosya Mümin Rehberi yedeği değil veya sürümü uyumsuz.' };
  }
  if (!isPlainObject(parsed.data)) {
    return { ok: false, error: 'Yedek içeriği (data) geçersiz.' };
  }

  const entries = Object.entries(parsed.data);
  if (entries.length === 0) {
    return { ok: false, error: 'Yedek dosyasında geri yüklenecek veri bulunamadı.' };
  }

  const validatedEntries: Array<[string, string]> = [];
  for (const [key, value] of entries) {
    if (!isAllowedUserDataKey(key)) {
      return { ok: false, error: `Desteklenmeyen veya geçersiz veri anahtarı: ${key}` };
    }
    if (!validateEntryValue(key, value)) {
      return { ok: false, error: `Yedek verisi doğrulanamadı (${key}).` };
    }
    validatedEntries.push([key, value]);
  }

  const appliedData: Record<string, string> = {};
  for (const [key, value] of validatedEntries) {
    localStorage.setItem(key, value);
    appliedData[key] = value;
  }

  return { ok: true, restoredCount: validatedEntries.length, data: appliedData };
};
