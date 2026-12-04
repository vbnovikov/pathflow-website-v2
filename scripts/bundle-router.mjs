import { readFile } from 'node:fs/promises';

const read = name => readFile(new URL(`../migration/${name}`, import.meta.url), 'utf8');
const [manifest, policy, worker] = await Promise.all([read('manifest.json'), read('route-policy.mjs'), read('worker.mjs')]);

// Upload a single ES module with the reviewed route table embedded. Node tests can still import the original modules.
console.log(`const manifest = ${JSON.stringify(JSON.parse(manifest))};`);
console.log(policy.replace(/^import .*\r?\n/, ''));
console.log(worker.replace(/^import .*\r?\n/, ''));
