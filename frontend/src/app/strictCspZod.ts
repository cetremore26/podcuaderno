import { z } from 'zod';

// The CSP has no 'unsafe-eval' (ADR-0021, T1). Without this, Zod probes `new Function` once to speed up object
// parsing, and the browser reports that probe as a CSP violation even though Zod catches the error.
z.config({ jitless: true });
