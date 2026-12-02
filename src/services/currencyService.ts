import { PrismaClient, Prisma } from '@prisma/client';
import { prisma } from '../prisma';

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  defaultLocale: string;
}

export interface EffectiveSettings {
  currency: string;
  currencySymbol: string;
  country: string;
  timezone: string;
  locale: string;
  measurementSystem: 'METRIC' | 'IMPERIAL';
  source: 'BRANCH_OVERRIDE' | 'TENANT_DEFAULT' | 'PLATFORM_FALLBACK';
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencyConfig> = {
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2, defaultLocale: 'en-IN' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, defaultLocale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, defaultLocale: 'de-DE' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, defaultLocale: 'en-GB' },
  AED: { code: 'AED', symbol: 'AED', name: 'UAE Dirham', decimals: 2, defaultLocale: 'en-AE' },
  SAR: { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', decimals: 2, defaultLocale: 'en-SA' },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2, defaultLocale: 'en-AU' },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', decimals: 2, defaultLocale: 'en-CA' },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2, defaultLocale: 'en-SG' },
};

export const PLATFORM_DEFAULTS: EffectiveSettings = {
  currency: 'INR',
  currencySymbol: '₹',
  country: 'IN',
  timezone: 'Asia/Kolkata',
  locale: 'en-IN',
  measurementSystem: 'METRIC',
  source: 'PLATFORM_FALLBACK',
};

export class CurrencyService {
  /**
   * Validate if a currency code is an ISO 4217 code supported by AutoStudio 360
   */
  static isValidCurrency(code?: string | null): boolean {
    if (!code) return false;
    return Object.prototype.hasOwnProperty.call(SUPPORTED_CURRENCIES, code.toUpperCase().trim());
  }

  /**
   * Retrieve metadata for a currency code
   */
  static getCurrencyConfig(code?: string | null): CurrencyConfig {
    if (!code) return SUPPORTED_CURRENCIES.INR;
    const upper = code.toUpperCase().trim();
    return SUPPORTED_CURRENCIES[upper] || {
      code: upper,
      symbol: upper,
      name: upper,
      decimals: 2,
      defaultLocale: 'en-US',
    };
  }

  /**
   * Resolve effective settings following the strict hierarchy:
   * Platform defaults -> Tenant settings -> Branch overrides
   */
  static async resolveEffectiveSettings(
    tenantId: string,
    branchId?: string | null
  ): Promise<EffectiveSettings> {
    if (!tenantId) {
      return { ...PLATFORM_DEFAULTS };
    }

    // 1. Fetch Tenant Settings
    const tenantSettings = await prisma.tenantSettings.findUnique({
      where: { tenantId },
    });

    let effective: EffectiveSettings = {
      currency: tenantSettings?.currency || PLATFORM_DEFAULTS.currency,
      currencySymbol: tenantSettings?.currencySymbol || PLATFORM_DEFAULTS.currencySymbol,
      country: (tenantSettings as any)?.defaultCountry || PLATFORM_DEFAULTS.country,
      timezone: (tenantSettings as any)?.defaultTimezone || PLATFORM_DEFAULTS.timezone,
      locale: (tenantSettings as any)?.defaultLocale || PLATFORM_DEFAULTS.locale,
      measurementSystem: ((tenantSettings as any)?.measurementSystem as 'METRIC' | 'IMPERIAL') || PLATFORM_DEFAULTS.measurementSystem,
      source: tenantSettings ? 'TENANT_DEFAULT' : 'PLATFORM_FALLBACK',
    };

    // 2. Check for Branch Overrides if branchId provided
    if (branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: branchId, tenantId },
      });

      if (branch) {
        const b = branch as any;
        effective = {
          currency: b.currency || effective.currency,
          currencySymbol: b.currencySymbol || effective.currencySymbol,
          country: b.country || effective.country,
          timezone: b.timezone || effective.timezone,
          locale: b.locale || effective.locale,
          measurementSystem: (b.measurementSystem as 'METRIC' | 'IMPERIAL') || effective.measurementSystem,
          source: 'BRANCH_OVERRIDE',
        };
      }
    }

    return effective;
  }

  /**
   * Centralized currency formatting using Intl.NumberFormat
   * Strictly separates presentation from storage/calculation.
   */
  static formatCurrency(
    amount: number | string | Prisma.Decimal | null | undefined,
    currencyCode: string = 'INR',
    locale?: string
  ): string {
    if (amount === null || amount === undefined || isNaN(Number(amount))) {
      const config = this.getCurrencyConfig(currencyCode);
      return `${config.symbol}0.00`;
    }

    const num = typeof amount === 'number' ? amount : Number(amount.toString());
    const config = this.getCurrencyConfig(currencyCode);
    const targetLocale = locale || config.defaultLocale;

    try {
      return new Intl.NumberFormat(targetLocale, {
        style: 'currency',
        currency: config.code,
        minimumFractionDigits: config.decimals,
        maximumFractionDigits: config.decimals,
      }).format(num);
    } catch {
      // Fallback if specific locale/currency combination fails in V8 runtime
      const formattedNumber = num.toFixed(config.decimals);
      return `${config.symbol}${formattedNumber}`;
    }
  }

  /**
   * Timezone-aware date & time formatting
   */
  static formatDateTime(
    date: Date | string | number | null | undefined,
    timezone: string = 'Asia/Kolkata',
    locale: string = 'en-IN',
    options?: Intl.DateTimeFormatOptions
  ): string {
    if (!date) return 'N/A';
    const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
    if (isNaN(d.getTime())) return 'Invalid Date';

    const defaultOptions: Intl.DateTimeFormatOptions = {
      timeZone: timezone,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    };

    try {
      return new Intl.DateTimeFormat(locale, options || defaultOptions).format(d);
    } catch {
      return d.toLocaleString();
    }
  }

  /**
   * Measurement system formatting (Metric vs Imperial)
   */
  static formatMeasurement(
    value: number | string,
    unitType: 'DISTANCE' | 'THICKNESS' | 'PRESSURE' | 'VOLUME',
    system: 'METRIC' | 'IMPERIAL' = 'METRIC'
  ): string {
    const val = Number(value);
    if (isNaN(val)) return '0';

    switch (unitType) {
      case 'DISTANCE':
        return system === 'IMPERIAL'
          ? `${(val * 0.621371).toFixed(1)} mi`
          : `${val.toFixed(1)} km`;
      case 'THICKNESS': // Paint depth: Microns (µm) vs Mils (mil)
        return system === 'IMPERIAL'
          ? `${(val * 0.0393701).toFixed(2)} mil`
          : `${Math.round(val)} µm`;
      case 'PRESSURE':
        return system === 'IMPERIAL'
          ? `${(val * 14.5038).toFixed(1)} psi`
          : `${val.toFixed(2)} bar`;
      case 'VOLUME':
        return system === 'IMPERIAL'
          ? `${(val * 0.033814).toFixed(1)} fl oz`
          : `${val.toFixed(0)} ml`;
      default:
        return `${val}`;
    }
  }
}

