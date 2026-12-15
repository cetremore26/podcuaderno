import { describe, expect, it } from 'vitest';
import { summarizeUserAgent } from './userAgent';

describe('summarizeUserAgent', () => {
  it('names Safari on iPhone with the iOS version', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1';
    expect(summarizeUserAgent(ua)).toBe('Safari 26.2 (iOS 26.2)');
  });

  it('names Chrome on Android and Edge on Windows', () => {
    expect(
      summarizeUserAgent(
        'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
      ),
    ).toBe('Chrome 143 (Android 14)');
    expect(
      summarizeUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
      ),
    ).toBe('Edge 143 (Windows)');
  });

  it('falls back to an unknown browser', () => {
    expect(summarizeUserAgent('curl/8')).toBe('Desconocido');
  });
});
