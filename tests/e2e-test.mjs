// Test du parcours complet de l'application, à travers le gateway.
// Usage : node tests/e2e-test.mjs [URL_REST] [URL_GRAPHQL]

const REST = (process.argv[2] || 'http://localhost:3001').replace(/\/$/, '');
const GRAPHQL = (process.argv[3] || 'http://localhost:4000').replace(/\/$/, '');

let passed = 0;
let failed = 0;

function check(name, ok, detail = '') {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '[OK]   ' : '[ECHEC]'} ${name}${detail ? ` : ${detail}` : ''}`);
}

async function call(url, { method = 'GET', json, form } = {}) {
  const res = await fetch(url, {
    method,
    headers: json ? { 'Content-Type': 'application/json' } : undefined,
    body: json ? JSON.stringify(json) : form,
    signal: AbortSignal.timeout(15000)
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Le compteur de likes est mis à jour par Kafka, donc avec un léger délai.
async function waitForLikes(videoId, expected, timeoutMs = 20000) {
  const start = Date.now();
  let likes = 0;
  while (Date.now() - start < timeoutMs) {
    const res = await call(`${REST}/api/videos/${videoId}`);
    likes = res.body.likes || 0;
    if (likes >= expected) break;
    await sleep(1000);
  }
  return likes;
}

async function main() {
  // Un identifiant unique permet de relancer le test sans conflit.
  const id = Date.now();
  const user = { username: `test${id}`, email: `test${id}@example.com`, password: `Mdp-${id}` };
  const title = `Video test ${id}`;

  console.log(`REST    : ${REST}\nGraphQL : ${GRAPHQL}\n`);

  const health = await call(`${REST}/health`);
  check('Santé du gateway', health.status === 200 && health.body.status === 'ok');

  const register = await call(`${REST}/api/register`, { method: 'POST', json: user });
  check('Inscription', register.body.success === true, register.body.message);

  const login = await call(`${REST}/api/login`, {
    method: 'POST',
    json: { email: user.email, password: user.password }
  });
  const isJwt = typeof login.body.token === 'string' && login.body.token.split('.').length === 3;
  check('Connexion et jeton JWT', login.body.success === true && isJwt);

  const wrong = await call(`${REST}/api/login`, {
    method: 'POST',
    json: { email: user.email, password: 'mauvais' }
  });
  check('Mauvais mot de passe refusé', wrong.body.success !== true && !wrong.body.token);

  const form = new FormData();
  form.append('title', title);
  form.append('description', 'Fichier factice pour le test');
  form.append('category', 'Test');
  form.append('creatorId', '1');
  form.append('video', new Blob([new Uint8Array(1024)], { type: 'video/mp4' }), 'test.mp4');
  const upload = await call(`${REST}/api/videos/upload`, { method: 'POST', form });
  const videoId = upload.body.videoId;
  check('Upload de la vidéo', upload.status === 201 && Boolean(videoId), `id ${videoId}`);
  if (!videoId) throw new Error('Upload impossible, la suite du test a besoin de la vidéo');

  const file = await fetch(`${REST}/uploads/${upload.body.filename}`);
  const size = (await file.arrayBuffer()).byteLength;
  check('Lecture du fichier envoyé', file.status === 200 && size === 1024, `${size} octets`);

  const list = await call(`${REST}/api/videos`);
  check('Liste REST', (list.body.videos || []).some((v) => v.id === videoId));

  const search = await call(`${REST}/api/search/${encodeURIComponent(title)}`);
  check('Recherche REST', (search.body.videos || []).some((v) => v.id === videoId));

  const comment = await call(`${REST}/api/comments`, {
    method: 'POST',
    json: { videoId: String(videoId), userId: login.body.userId, content: 'Super video' }
  });
  check('Ajout d\'un commentaire', comment.status === 201);

  const graphql = await call(GRAPHQL, {
    method: 'POST',
    json: { query: '{ getVideos { id title comments { userId content } } }' }
  });
  const video = (graphql.body.data?.getVideos || []).find((v) => v.id === videoId);
  check('GraphQL : vidéo et commentaire', video?.comments?.[0]?.content === 'Super video');

  const like = { videoId: String(videoId), userId: login.body.userId };
  const firstLike = await call(`${REST}/api/like`, { method: 'POST', json: like });
  check('Ajout d\'un like', firstLike.status === 200 && firstLike.body.totalLikes === 1);

  const secondLike = await call(`${REST}/api/like`, { method: 'POST', json: like });
  check('Double like refusé', secondLike.status === 409);

  const likes = await waitForLikes(videoId, 1);
  check('Compteur de likes mis à jour par Kafka', likes === 1, `likes = ${likes}`);
}

try {
  await main();
} catch (err) {
  check('Exécution du test', false, err.message);
}
console.log(`\nRésultat : ${passed} réussis, ${failed} échoués`);
process.exitCode = failed ? 1 : 0;
