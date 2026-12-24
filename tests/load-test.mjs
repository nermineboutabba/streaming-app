// Charge HTTP courte sur le gateway pour déclencher le HPA.
// Usage : node tests/load-test.mjs [URL_REST] [DUREE_SECONDES] [CONNEXIONS]
// À lancer uniquement sur notre propre environnement.

import http from 'node:http';

const url = `${(process.argv[2] || 'http://localhost:3001').replace(/\/$/, '')}/api/videos`;
const duration = Number(process.argv[3] || 180);
const connections = Number(process.argv[4] || 20);

if (!(duration > 0 && duration <= 600) || !(connections > 0 && connections <= 100)) {
  console.error('Limites : 600 secondes et 100 connexions au maximum.');
  process.exit(1);
}

let ok = 0;
let errors = 0;
const latencies = [];
const end = Date.now() + duration * 1000;

function request() {
  return new Promise((resolve) => {
    const start = performance.now();
    const done = (success) => {
      if (success) {
        ok++;
        latencies.push(performance.now() - start);
      } else {
        errors++;
      }
      resolve(success);
    };
    // Une nouvelle connexion par requête : le trafic se répartit
    // ainsi sur les nouveaux pods créés par le HPA.
    const req = http.get(url, { agent: false, timeout: 10000 }, (res) => {
      res.resume();
      res.on('end', () => done(res.statusCode === 200));
      res.on('error', () => done(false));
    });
    req.on('timeout', () => req.destroy(new Error('délai dépassé')));
    req.on('error', () => done(false));
  });
}

async function worker() {
  while (Date.now() < end) {
    const success = await request();
    // Courte pause après une erreur pour ne pas insister inutilement.
    if (!success) await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

console.log(`Charge sur ${url} : ${connections} connexions pendant ${duration} s`);
const timer = setInterval(() => console.log(`  ${ok} réussies, ${errors} erreurs`), 15000);
await Promise.all(Array.from({ length: connections }, worker));
clearInterval(timer);

latencies.sort((a, b) => a - b);
const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
console.log(`\nTotal    : ${ok} réussies, ${errors} erreurs`);
console.log(`Débit    : ${(ok / duration).toFixed(1)} requêtes/s`);
console.log(`Latence  : p95 = ${p95.toFixed(0)} ms`);
process.exitCode = ok === 0 ? 1 : 0;
