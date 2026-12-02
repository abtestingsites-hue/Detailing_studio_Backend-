import { parsePhoneNumberFromString, CountryCode, getCountryCallingCode } from 'libphonenumber-js';

export interface NormalizedPhoneResult {
  isValid: boolean;
  e164: string;
  whatsappRecipient: string;
  country: CountryCode;
  countryCallingCode: string;
  nationalNumber: string;
  formattedInternational: string;
  error?: string;
}

export function normalizePhoneNumber(
  rawInput: string,
  selectedCountry: CountryCode = 'IN'
): NormalizedPhoneResult {
  if (!rawInput || typeof rawInput !== 'string') {
    return {
      isValid: false,
      e164: '',
      whatsappRecipient: '',
      country: selectedCountry,
      countryCallingCode: getCountryCallingCode(selectedCountry),
      nationalNumber: '',
      formattedInternational: '',
      error: 'Please enter a phone number',
    };
  }

  let cleaned = rawInput.trim();
  const hasPlus = cleaned.startsWith('+');
  const digitsOnly = cleaned.replace(/\D/g, '');

  if (!digitsOnly) {
    return {
      isValid: false,
      e164: '',
      whatsappRecipient: '',
      country: selectedCountry,
      countryCallingCode: getCountryCallingCode(selectedCountry),
      nationalNumber: '',
      formattedInternational: '',
      error: 'Phone number must contain digits',
    };
  }

  let parseTarget = cleaned;
  if (!hasPlus) {
    if (selectedCountry === 'IN') {
      if (digitsOnly.length === 10) {
        parseTarget = `+91${digitsOnly}`;
      } else if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
        parseTarget = `+91${digitsOnly.substring(1)}`;
      } else if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
        parseTarget = `+${digitsOnly}`;
      }
    } else {
      const dialCode = getCountryCallingCode(selectedCountry);
      if (!digitsOnly.startsWith(dialCode)) {
        parseTarget = `+${dialCode}${digitsOnly}`;
      } else {
        parseTarget = `+${digitsOnly}`;
      }
    }
  }

  const parsed = parsePhoneNumberFromString(parseTarget, selectedCountry);

  if (!parsed) {
    return {
      isValid: false,
      e164: parseTarget.startsWith('+') ? parseTarget : `+${parseTarget}`,
      whatsappRecipient: digitsOnly,
      country: selectedCountry,
      countryCallingCode: getCountryCallingCode(selectedCountry),
      nationalNumber: digitsOnly,
      formattedInternational: parseTarget,
      error: 'Invalid phone number format',
    };
  }

  const isValid = parsed.isValid();
  const e164 = parsed.number;
  const whatsappRecipient = e164.replace('+', '');
  const country = (parsed.country || selectedCountry) as CountryCode;
  const callingCode = parsed.countryCallingCode || getCountryCallingCode(country);

  return {
    isValid,
    e164,
    whatsappRecipient,
    country,
    countryCallingCode: callingCode,
    nationalNumber: parsed.nationalNumber,
    formattedInternational: parsed.formatInternational(),
    error: !isValid ? 'Invalid phone number' : undefined,
  };
}

export function buildWhatsAppShareUrl(
  phone: string,
  message: string,
  defaultCountry: CountryCode = 'IN'
): { url: string; recipient: string; isValid: boolean; error?: string } {
  const norm = normalizePhoneNumber(phone, defaultCountry);

  if (!norm.isValid) {
    return {
      url: '',
      recipient: norm.whatsappRecipient,
      isValid: false,
      error: norm.error || 'Invalid recipient phone number',
    };
  }

  const encodedText = encodeURIComponent(message.trim());
  const url = `https://wa.me/${norm.whatsappRecipient}?text=${encodedText}`;

  return {
    url,
    recipient: norm.whatsappRecipient,
    isValid: true,
  };
}
