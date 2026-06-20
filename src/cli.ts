import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { runBench } from './bench.js';
import { DEFAULT_SPEC } from './types.js';

function main(): void {
  const argv = process.argv.slice(2);
  const targetPoints = argv[0] ? Number(argv[0]) : DEFAULT_SPEC.nSeries * DEFAULT_SPEC.length;
  const outDir = argv[1] ?? 'results';

  const length = DEFAULT_SPEC.length;
  const nSeries = Math.max(1, Math.round(targetPoints / length));
  const spec = { ...DEFAULT_SPEC, nSeries };

  const summary = runBench(spec);

  const pad = (s: string, n: number): string => s.padEnd(n);
  console.log(
    `${pad('detector', 22)}${pad('precision', 12)}${pad('recall', 10)}${pad('f1', 10)}${pad('FP rate', 12)}${pad('alerts', 10)}`,
  );
  for (const r of summary.results) {
    console.log(
      pad(r.detector, 22) +
        pad(r.precision.toFixed(3), 12) +
        pad(r.recall.toFixed(3), 10) +
        pad(r.f1.toFixed(3), 10) +
        pad(r.falsePositiveRate.toFixed(4), 12) +
        pad(r.alerts.toLocaleString('en-US'), 10),
    );
  }
  console.log(
    `\npoints=${summary.points.toLocaleString('en-US')} anomalyRate=${summary.anomalyRate.toFixed(4)}`,
  );

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(`wrote ${outDir}/summary.json`);
}

main();
