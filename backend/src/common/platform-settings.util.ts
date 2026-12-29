export interface RegistrationLevelsConfig {
  level1: number;
  level2: number;
  level3: number;
  level4: number;
  level5: number;
  level6: number;
  level7: number;
}

export interface InrLevelIncomeConfig {
  level1: number;
  level2: number;
  level3: number;
}

export interface PlatformSettingsConfig {
  _id: string;
  blueTickEligiblePoints: number;
  blueTickEligibleCustomerCount: number;
  monthlyCustomerPoints: number;
  pointsToInrRate: number;
  registrationCoinsEnabled: boolean;
  registrationLevels: RegistrationLevelsConfig;
  inrLevelIncomeEnabled: boolean;
  inrLevelIncome: InrLevelIncomeConfig;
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

export function mergePlatformSettings(raw: any): PlatformSettingsConfig {
  const d = DEFAULT_PLATFORM_SETTINGS;
  const lv = raw?.registrationLevels || {};
  const inrLv = raw?.inrLevelIncome || {};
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
    registrationLevels: {
      level1: toNonNegativeNumber(lv.level1 ?? raw?.level1, d.registrationLevels.level1),
      level2: toNonNegativeNumber(lv.level2 ?? raw?.level2, d.registrationLevels.level2),
      level3: toNonNegativeNumber(lv.level3 ?? raw?.level3, d.registrationLevels.level3),
      level4: toNonNegativeNumber(lv.level4 ?? raw?.level4, d.registrationLevels.level4),
      level5: toNonNegativeNumber(lv.level5 ?? raw?.level5, d.registrationLevels.level5),
      level6: toNonNegativeNumber(lv.level6 ?? raw?.level6, d.registrationLevels.level6),
      level7: toNonNegativeNumber(lv.level7 ?? raw?.level7, d.registrationLevels.level7),
    },
    inrLevelIncomeEnabled: toBoolean(raw?.inrLevelIncomeEnabled, d.inrLevelIncomeEnabled),
    inrLevelIncome: {
      level1: toNonNegativeNumber(inrLv.level1 ?? raw?.inrLevel1, d.inrLevelIncome.level1),
      level2: toNonNegativeNumber(inrLv.level2 ?? raw?.inrLevel2, d.inrLevelIncome.level2),
      level3: toNonNegativeNumber(inrLv.level3 ?? raw?.inrLevel3, d.inrLevelIncome.level3),
    },
    updatedAt: raw?.updatedAt ? new Date(raw.updatedAt) : undefined,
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
