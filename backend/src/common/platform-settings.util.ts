export type DynamicLevelsConfig = Record<string, number>;

export interface PlatformSettingsConfig {
  _id: string;
  blueTickEligiblePoints: number;
  blueTickEligibleCustomerCount: number;
  monthlyCustomerPoints: number;
  pointsToInrRate: number;
  registrationCoinsEnabled: boolean;
  registrationLevels: DynamicLevelsConfig;
  inrLevelIncomeEnabled: boolean;
  inrLevelIncome: DynamicLevelsConfig;
  teamLevelIncomeEnabled: boolean;
  teamVegIncomePercent: number;
  teamOtherIncomePercent: number;
  withdrawalRulesEnabled: boolean;
  minWithdrawalAmount: number;
  withdrawalFeeType: 'PERCENTAGE' | 'FLAT';
  withdrawalFeeValue: number;
  tdsPercent: number;
  shoppingDiscountEnabled: boolean;
  shoppingCoinsMaxUsagePercent: number;
  shoppingCoinsEarnPercent: number;
  womupMoneyMaxUsagePercent: number;
  womupMoneyEarnPercent: number;
  appThemeColor: 'PINK' | 'ORANGE';
  vendorRegistrationEnabled: boolean;
  vendorProfileEditEnabled: boolean;
  darkStoreRegistrationEnabled: boolean;
  darkStoreProfileEditEnabled: boolean;
  updatedAt?: Date;
}

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettingsConfig = {
  _id: 'global',
  blueTickEligiblePoints: 2000,
  blueTickEligibleCustomerCount: 5,
  monthlyCustomerPoints: 2000,
  pointsToInrRate: 1,
  registrationCoinsEnabled: true,
  registrationLevels: {
    level1: 400,
    level2: 300,
    level3: 300,
    level4: 0,
    level5: 0,
    level6: 0,
    level7: 0,
  },
  inrLevelIncomeEnabled: true,
  inrLevelIncome: {
    level1: 20,
    level2: 10,
    level3: 5,
  },
  teamLevelIncomeEnabled: true,
  teamVegIncomePercent: 3,
  teamOtherIncomePercent: 0.4,
  withdrawalRulesEnabled: true,
  minWithdrawalAmount: 1000,
  withdrawalFeeType: 'PERCENTAGE',
  withdrawalFeeValue: 0,
  tdsPercent: 20,
  shoppingDiscountEnabled: true,
  shoppingCoinsMaxUsagePercent: 20,
  shoppingCoinsEarnPercent: 1,
  womupMoneyMaxUsagePercent: 100,
  womupMoneyEarnPercent: 0,
  appThemeColor: 'PINK',
  vendorRegistrationEnabled: true,
  vendorProfileEditEnabled: true,
  darkStoreRegistrationEnabled: true,
  darkStoreProfileEditEnabled: true,
};

const CACHE_TTL_MS = 30_000;
let cachedSettings: PlatformSettingsConfig | null = null;
let cacheExpiresAt = 0;

function toNonNegativeNumber(val: any, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function toBoolean(val: any, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (val === 'true' || val === 1 || val === '1') return true;
  if (val === 'false' || val === 0 || val === '0') return false;
  return fallback;
}

function parseLevelNumber(key: string): number {
  const match = /^level(\d+)$/i.exec(String(key || '').trim());
  return match ? parseInt(match[1], 10) : Number.MAX_SAFE_INTEGER;
}

function sanitizeLevelsMap(rawMap: any, fallbackMap: DynamicLevelsConfig): DynamicLevelsConfig {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
    return { ...fallbackMap };
  }
  const entries = Object.entries(rawMap)
    .filter(([k]) => /^level\d+$/i.test(k.trim()))
    .sort(([a], [b]) => parseLevelNumber(a) - parseLevelNumber(b));

  if (entries.length === 0) {
    return { ...fallbackMap };
  }

  const out: DynamicLevelsConfig = {};
  for (const [k, v] of entries) {
    const normalizedKey = `level${parseLevelNumber(k)}`;
    out[normalizedKey] = toNonNegativeNumber(v, fallbackMap[normalizedKey] ?? 0);
  }
  return out;
}

export function extractSortedLevels(
  levelsMap: DynamicLevelsConfig | undefined,
): Array<{ level: number; key: string; value: number }> {
  if (!levelsMap || typeof levelsMap !== 'object') return [];
  return Object.entries(levelsMap)
    .filter(([k]) => /^level\d+$/i.test(k.trim()))
    .map(([k, v]) => ({
      level: parseLevelNumber(k),
      key: `level${parseLevelNumber(k)}`,
      value: toNonNegativeNumber(v, 0),
    }))
    .sort((a, b) => a.level - b.level);
}

export function mergePlatformSettings(raw: any): PlatformSettingsConfig {
  const d = DEFAULT_PLATFORM_SETTINGS;

  // Support legacy top-level level1..level7 or inrLevel1..inrLevel3 if nested object absent
  let rawReg = raw?.registrationLevels;
  if (!rawReg && raw && Object.keys(raw).some((k) => /^level\d+$/i.test(k))) {
    rawReg = {};
    for (const [k, v] of Object.entries(raw)) {
      if (/^level\d+$/i.test(k)) rawReg[k] = v;
    }
  }

  let rawInr = raw?.inrLevelIncome;
  if (!rawInr && raw && Object.keys(raw).some((k) => /^inrLevel\d+$/i.test(k))) {
    rawInr = {};
    for (const [k, v] of Object.entries(raw)) {
      const m = /^inrLevel(\d+)$/i.exec(k);
      if (m) rawInr[`level${m[1]}`] = v;
    }
  }

  return {
    _id: 'global',
    blueTickEligiblePoints: toNonNegativeNumber(raw?.blueTickEligiblePoints, d.blueTickEligiblePoints),
    blueTickEligibleCustomerCount: Math.max(
      1,
      Math.round(toNonNegativeNumber(raw?.blueTickEligibleCustomerCount, d.blueTickEligibleCustomerCount)),
    ),
    monthlyCustomerPoints: toNonNegativeNumber(raw?.monthlyCustomerPoints, d.monthlyCustomerPoints),
    pointsToInrRate: Math.max(0.01, toNonNegativeNumber(raw?.pointsToInrRate, d.pointsToInrRate)),
    registrationCoinsEnabled: toBoolean(raw?.registrationCoinsEnabled, d.registrationCoinsEnabled),
    registrationLevels: sanitizeLevelsMap(rawReg, d.registrationLevels),
    inrLevelIncomeEnabled: toBoolean(raw?.inrLevelIncomeEnabled, d.inrLevelIncomeEnabled),
    inrLevelIncome: sanitizeLevelsMap(rawInr, d.inrLevelIncome),
    teamLevelIncomeEnabled: toBoolean(raw?.teamLevelIncomeEnabled, d.teamLevelIncomeEnabled),
    teamVegIncomePercent: toNonNegativeNumber(raw?.teamVegIncomePercent, d.teamVegIncomePercent),
    teamOtherIncomePercent: toNonNegativeNumber(raw?.teamOtherIncomePercent, d.teamOtherIncomePercent),
    withdrawalRulesEnabled: toBoolean(raw?.withdrawalRulesEnabled, d.withdrawalRulesEnabled),
    minWithdrawalAmount: Math.max(1, toNonNegativeNumber(raw?.minWithdrawalAmount, d.minWithdrawalAmount)),
    withdrawalFeeType:
      String(raw?.withdrawalFeeType || '').toUpperCase() === 'FLAT' ? 'FLAT' : 'PERCENTAGE',
    withdrawalFeeValue: toNonNegativeNumber(raw?.withdrawalFeeValue, d.withdrawalFeeValue),
    tdsPercent: toNonNegativeNumber(raw?.tdsPercent, d.tdsPercent),
    shoppingDiscountEnabled: toBoolean(raw?.shoppingDiscountEnabled, d.shoppingDiscountEnabled),
    shoppingCoinsMaxUsagePercent: Math.min(
      100,
      toNonNegativeNumber(raw?.shoppingCoinsMaxUsagePercent, d.shoppingCoinsMaxUsagePercent),
    ),
    shoppingCoinsEarnPercent: Math.min(
      100,
      toNonNegativeNumber(raw?.shoppingCoinsEarnPercent, d.shoppingCoinsEarnPercent),
    ),
    womupMoneyMaxUsagePercent: Math.min(
      100,
      toNonNegativeNumber(raw?.womupMoneyMaxUsagePercent, d.womupMoneyMaxUsagePercent),
    ),
    womupMoneyEarnPercent: Math.min(
      100,
      toNonNegativeNumber(raw?.womupMoneyEarnPercent, d.womupMoneyEarnPercent),
    ),
    appThemeColor:
      String(raw?.appThemeColor || '').toUpperCase() === 'ORANGE' ? 'ORANGE' : 'PINK',
    vendorRegistrationEnabled: toBoolean(raw?.vendorRegistrationEnabled, d.vendorRegistrationEnabled),
    vendorProfileEditEnabled: toBoolean(raw?.vendorProfileEditEnabled, d.vendorProfileEditEnabled),
    darkStoreRegistrationEnabled: toBoolean(raw?.darkStoreRegistrationEnabled, d.darkStoreRegistrationEnabled),
    darkStoreProfileEditEnabled: toBoolean(raw?.darkStoreProfileEditEnabled, d.darkStoreProfileEditEnabled),
    updatedAt: raw?.updatedAt ? new Date(raw.updatedAt) : undefined,
  };
}

export function getTeamIncomeRates(settings: PlatformSettingsConfig): {
  enabled: boolean;
  vegPercent: number;
  otherPercent: number;
  vegRate: number;
  otherRate: number;
} {
  const enabled = settings.teamLevelIncomeEnabled !== false;
  const vegPercent = settings.teamVegIncomePercent ?? 3;
  const otherPercent = settings.teamOtherIncomePercent ?? 0.4;
  return {
    enabled,
    vegPercent,
    otherPercent,
    vegRate: enabled ? vegPercent / 100 : 0,
    otherRate: enabled ? otherPercent / 100 : 0,
  };
}

export function invalidatePlatformSettingsCache(): void {
  cachedSettings = null;
  cacheExpiresAt = 0;
}

function resolveMongoDb(dbOrConn: any): any {
  if (!dbOrConn) return null;
  if (typeof dbOrConn.collection === 'function') return dbOrConn;
  if (dbOrConn.db && typeof dbOrConn.db.collection === 'function') return dbOrConn.db;
  return null;
}

export async function getPlatformSettings(
  dbOrConn: any,
  forceRefresh = false,
): Promise<PlatformSettingsConfig> {
  const now = Date.now();
  if (!forceRefresh && cachedSettings && now < cacheExpiresAt) {
    return cachedSettings;
  }

  const db = resolveMongoDb(dbOrConn);
  if (!db) {
    return mergePlatformSettings(null);
  }

  try {
    const doc = await db.collection('platform_settings').findOne({ _id: 'global' as any });
    const merged = mergePlatformSettings(doc);
    cachedSettings = merged;
    cacheExpiresAt = now + CACHE_TTL_MS;
    return merged;
  } catch {
    return cachedSettings || mergePlatformSettings(null);
  }
}
