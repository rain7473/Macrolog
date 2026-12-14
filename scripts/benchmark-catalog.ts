import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { connect } from '../tests/sqlite';
import { food, profile, targets } from '../tests/fixtures';

// SQLite in memory, synthetic data only. Compare the old scanner path to its indexed lookup.
const { repo, sql } = connect();
try {
  repo.onboard(profile, targets);
  const size = 2000;
  for (let index = 0; index < size; index++) {
    repo.saveFood({ ...food, barcode: String(index).padStart(13, '0') });
  }
  const code = '0000000000999';
  const scan = () => repo.foods().find(item => item.barcode === code);
  const lookup = () => repo.foodByBarcode(code);
  assert.ok(lookup());
  assert.equal(scan()?.id, lookup()?.id);
  function median(operation: () => unknown) {
    const samples = Array.from({ length: 15 }, () => {
      const start = performance.now();
      operation();
      return performance.now() - start;
    });
    return samples.sort((a, b) => a - b)[7]!.toFixed(3);
  }
  console.log(`Mediana de 15 consultas con ${size} alimentos en SQLite (Node)`);
  console.log(`Catálogo completo ${median(scan)} ms · Consulta por código ${median(lookup)} ms`);
} finally {
  sql.close();
}
