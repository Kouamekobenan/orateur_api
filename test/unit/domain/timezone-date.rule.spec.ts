import {
  formatDateInTimezone,
  isValidIanaTimezone,
} from '../../../src/domain/rules/timezone-date.rule.js';

describe('timezone-date.rule', () => {
  it('valide les fuseaux horaires IANA', () => {
    expect(isValidIanaTimezone('Europe/Paris')).toBe(true);
    expect(isValidIanaTimezone('America/Montreal')).toBe(true);
    expect(isValidIanaTimezone('Invalid/Timezone')).toBe(false);
    expect(isValidIanaTimezone('')).toBe(false);
  });

  it('formate la date locale selon le fuseau horaire', () => {
    // 2026-12-30T23:30:00Z = 2026-12-31 à Paris (UTC+1), 2026-12-30 à Montréal (UTC-5)
    const utcDate = new Date('2026-12-30T23:30:00.000Z');
    expect(formatDateInTimezone(utcDate, 'Europe/Paris')).toBe('2026-12-31');
    expect(formatDateInTimezone(utcDate, 'America/Montreal')).toBe('2026-12-30');
  });

  it('retombe sur Europe/Paris si le fuseau est invalide', () => {
    const utcDate = new Date('2026-12-30T23:30:00.000Z');
    expect(formatDateInTimezone(utcDate, 'Not/A_Zone')).toBe('2026-12-31');
  });
});
