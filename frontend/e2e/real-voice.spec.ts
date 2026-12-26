import { expect, test } from './support/csp';

/**
 * The real voice (ADR-0021): downloads Supertonic 2 F3 int8 from Hugging Face (about 92 MB) and
 * says «Hola.» with ONNX Runtime Web. Tagged @voz-real and left out of CI: it needs the network
 * and a few minutes. Run it by hand against the Vite dev server, which serves the sources:
 *
 *   pnpm dev
 *   E2E_BASE_URL=http://localhost:5173 VOZ_REAL=1 pnpm exec playwright test real-voice --project=desktop-chromium
 */
test('the real voice downloads and says «Hola.» @voz-real', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await page.goto('/');

  const result = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { SupertonicEngine } = await load(
      '/src/core/audio/adapters/supertonic/supertonicEngine.ts',
    );
    const { createOrtRuntime } = await load(
      '/src/core/audio/adapters/supertonic/supertonicRuntime.ts',
    );
    const { availableThreads } = await load('/src/core/audio/adapters/supertonic/threads.ts');
    const { ModelStore } = await load('/src/core/audio/adapters/models/modelStore.ts');
    const { SUPERTONIC_F3_INT8 } = await load('/src/core/audio/models/catalog.ts');
    const { toStorageRate } = await load('/src/core/audio/pcm/pcm.ts');
    const { decodeWav, encodeWav } = await load('/src/core/audio/pcm/wav.ts');

    const threads = availableThreads();
    const engine = new SupertonicEngine({
      voice: SUPERTONIC_F3_INT8,
      models: new ModelStore(),
      createRuntime: createOrtRuntime,
      threads,
    });
    await engine.init();
    const audio = await engine.synthesize(engine.prepare('Hola.'));
    const stored = toStorageRate(audio.samples, audio.sampleRate) as Float32Array;
    const wav = decodeWav(encodeWav(stored, 22_050)) as { samples: Float32Array };
    await engine.dispose();
    return {
      threads,
      sampleRate: audio.sampleRate as number,
      seconds: (audio.samples as Float32Array).length / audio.sampleRate,
      storedSeconds: wav.samples.length / 22_050,
      peak: Math.max(...Array.from(stored, Math.abs)),
    };
  });

  expect(result.threads).toBeGreaterThan(1);
  expect(result.sampleRate).toBe(44_100);
  expect(result.seconds).toBeGreaterThan(0.2);
  expect(result.seconds).toBeLessThan(3);
  expect(result.storedSeconds).toBeCloseTo(result.seconds, 2);
  expect(result.peak).toBeGreaterThan(0.01);
});
