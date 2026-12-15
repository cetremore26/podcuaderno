/** A short browser name for the results table, e.g. "Safari 26.2 (iOS 26.2)" or "Chrome 143 (Windows)". */
export function summarizeUserAgent(userAgent: string): string {
  const os = operatingSystem(userAgent);
  const browser = browserName(userAgent);
  return os ? `${browser} (${os})` : browser;
}

function operatingSystem(ua: string): string {
  const ios = /(?:iPhone|iPad|iPod).*? OS (\d+)_(\d+)(?:_(\d+))?/.exec(ua);
  if (ios) return `iOS ${ios[1]}.${ios[2]}${ios[3] ? `.${ios[3]}` : ''}`;
  const android = /Android (\d+(?:\.\d+)?)/.exec(ua);
  if (android) return `Android ${android[1]}`;
  if (/Windows NT/.test(ua)) return 'Windows';
  if (/Mac OS X/.test(ua)) return 'macOS';
  if (/Linux/.test(ua)) return 'Linux';
  return '';
}

function browserName(ua: string): string {
  const rules: [RegExp, string][] = [
    [/EdgA?\/(\d+)/, 'Edge'],
    [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
    [/CriOS\/(\d+)/, 'Chrome iOS'],
    [/FxiOS\/(\d+)/, 'Firefox iOS'],
    [/Firefox\/(\d+)/, 'Firefox'],
    [/HeadlessChrome\/(\d+)/, 'Chrome headless'],
    [/Chrome\/(\d+)/, 'Chrome'],
    [/Version\/(\d+(?:\.\d+)?).*Safari/, 'Safari'],
  ];
  for (const [pattern, name] of rules) {
    const match = pattern.exec(ua);
    if (match) return `${name} ${match[1]}`;
  }
  return 'Desconocido';
}
