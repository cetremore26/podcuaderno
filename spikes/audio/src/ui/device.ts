const KEY = 'spike-audio.device';

/** The free-text device name the person types, e.g. "iPhone 15 Pro, iOS 26.2". */
export function deviceName(): string {
  return localStorage.getItem(KEY) ?? '';
}

export function setDeviceName(name: string): void {
  localStorage.setItem(KEY, name.trim());
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
