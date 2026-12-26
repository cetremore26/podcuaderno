import { test as base, expect } from '@playwright/test';

interface CspViolation {
  readonly directive: string;
  readonly blocked: string;
  readonly source: string;
}

/**
 * Playwright `test` that fails when the page breaks the Content Security Policy (ADR-0021, T4). Every spec imports
 * `test` and `expect` from here, so all the flows run under the CSP that nginx serves.
 */
export const test = base.extend<{ cspViolations: CspViolation[] }>({
  cspViolations: [
    async ({ context }, use) => {
      const violations: CspViolation[] = [];
      await context.exposeBinding('__reportCspViolation', (_source, violation: CspViolation) => {
        violations.push(violation);
      });
      // The E2E code is compiled without the DOM types, so the browser globals are described here.
      await context.addInitScript(() => {
        const page = globalThis as unknown as {
          addEventListener: (
            type: 'securitypolicyviolation',
            listener: (event: {
              effectiveDirective: string;
              blockedURI: string;
              sourceFile: string;
              lineNumber: number;
            }) => void,
          ) => void;
          __reportCspViolation: (violation: CspViolation) => void;
        };
        page.addEventListener('securitypolicyviolation', (event) => {
          page.__reportCspViolation({
            directive: event.effectiveDirective,
            blocked: event.blockedURI,
            source: `${event.sourceFile}:${event.lineNumber}`,
          });
        });
      });
      await use(violations);
      expect(violations, 'Content Security Policy violations').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
