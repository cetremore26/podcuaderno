import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import './strictCspZod';

describe('strictCspZod', () => {
  it('keeps Zod from compiling parsers with new Function, which the CSP blocks', () => {
    expect(z.config().jitless).toBe(true);
    expect(z.object({ title: z.string() }).parse({ title: 'Tema' })).toEqual({ title: 'Tema' });
  });
});
