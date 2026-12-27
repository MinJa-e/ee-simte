// 이이심테 사이트 빌드·분할·SEO·검증 자동화 스크립트
// 실행: node scripts/sync_site.js <cacheVersion>
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const version = process.argv[2] || '35';
const appJsSource = fs.readFileSync('public/js/app.js', 'utf8');
new vm.Script(appJsSource);
const stripMatch = appJsSource.match(/var stripRe = (\/.*\/);/);
if (!stripMatch) { console.error('stripRe not found in public/js/app.js'); process.exit(1); }
const stripRe = eval(stripMatch[1]);

const tests = JSON.parse(fs.readFileSync('data/tests.json', 'utf8'));
const ids = Object.keys(tests);
const errors = [];

fs.mkdirSync('public/js/tests', { recursive: true });
const catalog = {};

for (const id of ids) {
  const t = tests[id];
  const filePath = path.join('public', t.file || (id + '.html'));
  if (!fs.existsSync(filePath)) { errors.push('Missing HTML: ' + filePath); continue; }
  if (t.questions.length !== 8) errors.push(id + ': expected 8 questions, got ' + t.questions.length);
  if (t.typeOrder.length !== 4) errors.push(id + ': expected 4 types');
  for (const k of t.typeOrder) {
    const tp = t.types[k];
    if (!tp || tp.desc.length < 190 || !tp.itemHint) errors.push(id + '.' + k + ': invalid');
    if (typeof tp.bestMatch !== 'string' || !tp.bestMatch.trim()) errors.push(id + '.' + k + ': bestMatch must be string');
    if (!Array.isArray(tp.keywords) || tp.keywords.some(w => String(w).startsWith('#'))) errors.push(id + '.' + k + ': keywords must not start with #');
    if (tp && tp.itemHint) {
      const chips = tp.itemHint.replace(stripRe, '').split(/\s*[·,]\s*/).map(s => s.trim()).filter(Boolean);
      const chipsOk = chips.length >= 2 && chips.length <= 4 && chips.every(c => c.length >= 2 && c.length <= 28 && !/(돕는|완성하는|위한|주는|유용한|전하는|다독이는|날리는|나누는|지키는|채우는|만드는|높이는|살리는|키우는|줄이는)/.test(c));
      if (!chipsOk) errors.push(id + '.' + k + ': invalid Coupang chips -> ' + chips.join(' | '));
    }
  }
  t.questions.forEach((q, i) => {
    if (q.options.length !== 4) errors.push(id + ' Q' + (i + 1));
    q.options.forEach(o => { if (!t.types[o.y]) errors.push(id + ' Q' + (i + 1) + ' invalid ' + o.y); });
  });

  catalog[id] = {
    id: t.id,
    file: t.file || (id + '.html'),
    title: t.title,
    shortDesc: t.shortDesc || t.subtitle,
    emoji: t.emoji
  };

  const testJs = 'window.EESIMTE_TESTS=window.EESIMTE_TESTS||{};window.EESIMTE_TESTS[' + JSON.stringify(id) + ']=' + JSON.stringify(t) + ';\n';
  fs.writeFileSync(path.join('public/js/tests', id + '.js'), testJs, 'utf8');

  let html = fs.readFileSync(filePath, 'utf8');
  const typeNames = t.typeOrder.map(k => t.types[k].name).join(', ');
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    name: t.title,
    description: t.intro,
    inLanguage: 'ko',
    url: 'https://minja-e.github.io/ee-simte/' + (t.file || (id + '.html')),
    publisher: { '@type': 'Organization', name: '이이심테' }
  });
  const ldTag = '<script type="application/ld+json">' + jsonLd + '</script>';
  if (html.includes('application/ld+json')) {
    html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, ldTag);
  } else {
    html = html.replace('</head>', ldTag + '\n</head>');
  }

  const guideHtml =
    '  <section class="test-guide">\n' +
    '    <h2>' + t.title + ' 안내</h2>\n' +
    '    <p>' + t.intro + '</p>\n' +
    '    <p>이 테스트에서는 8가지 일상 상황 질문을 통해 <strong>' + typeNames + '</strong> 중 나와 가장 가까운 유형을 확인할 수 있습니다. 모든 응답은 브라우저에서만 처리되며 저장되지 않습니다.</p>\n' +
    '  </section>';

  if (html.includes('<section class="test-guide">')) {
    html = html.replace(/  <section class="test-guide">[\s\S]*?<\/section>/, guideHtml);
  } else {
    html = html.replace('  <div id="test-root"></div>', '  <div id="test-root"></div>\n' + guideHtml);
  }

  if (html.includes('js/data.js')) {
    html = html.replace(
      /<script src="js\/data\.js(\?v=\d+)?"><\/script>/,
      '<script src="js/catalog.js?v=' + version + '"></script>\n<script src="js/tests/' + id + '.js?v=' + version + '"></script>'
    );
  }
  fs.writeFileSync(filePath, html, 'utf8');
}

fs.writeFileSync('public/js/catalog.js', 'window.EESIMTE_CATALOG=' + JSON.stringify(catalog) + ';\n', 'utf8');

// Verify split loading for every test
for (const id of ids) {
  const tCtx = { window: { __TEST_ID__: id } };
  vm.createContext(tCtx);
  vm.runInContext(fs.readFileSync('public/js/catalog.js', 'utf8'), tCtx);
  vm.runInContext(fs.readFileSync(path.join('public/js/tests', id + '.js'), 'utf8'), tCtx);
  if (!tCtx.window.EESIMTE_TESTS[id] || !tCtx.window.EESIMTE_CATALOG[id]) {
    errors.push('Split load failed: ' + id);
  }
}

// Sync index.html ItemList JSON-LD
let indexHtml = fs.readFileSync('public/index.html', 'utf8');
const itemListLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: '이이심테 무료 심리테스트 모음',
  numberOfItems: ids.length,
  itemListElement: ids.map((id, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: tests[id].title,
    url: 'https://minja-e.github.io/ee-simte/' + (tests[id].file || (id + '.html'))
  }))
});
const itemListTag = '<script type="application/ld+json" id="itemlist-ld">' + itemListLd + '</script>';
if (indexHtml.includes('id="itemlist-ld"')) {
  indexHtml = indexHtml.replace(/<script type="application\/ld\+json" id="itemlist-ld">[\s\S]*?<\/script>/, itemListTag);
} else {
  indexHtml = indexHtml.replace('</head>', itemListTag + '\n</head>');
}
fs.writeFileSync('public/index.html', indexHtml, 'utf8');

// Bump cache-busting and check favicon
for (const file of fs.readdirSync('public').filter(f => f.endsWith('.html'))) {
  const p = path.join('public', file);
  let html = fs.readFileSync(p, 'utf8');
  html = html
    .replace(/css\/style\.css(\?v=\d+)?/g, 'css/style.css?v=' + version)
    .replace(/js\/catalog\.js(\?v=\d+)?/g, 'js/catalog.js?v=' + version)
    .replace(/js\/tests\/([a-z0-9_]+)\.js(\?v=\d+)?/g, 'js/tests/$1.js?v=' + version)
    .replace(/js\/app\.js(\?v=\d+)?/g, 'js/app.js?v=' + version);
  fs.writeFileSync(p, html, 'utf8');
  if (!html.includes('favicon.svg')) errors.push(file + ': missing favicon');
}

const sitemap = fs.readFileSync('public/sitemap.xml', 'utf8');
for (const id of ids) {
  const f = tests[id].file || (id + '.html');
  if (!indexHtml.includes('href="' + f + '"')) errors.push('index.html missing ' + f);
  if (!sitemap.includes(f)) errors.push('sitemap.xml missing ' + f);
}

// Validate inline script in index.html
const inlineScripts = indexHtml.match(/<script>([\s\S]*?)<\/script>/g) || [];
inlineScripts.forEach((blk, idx) => {
  const code = blk.replace(/^<script>|<\/script>$/g, '');
  try {
    new vm.Script(code);
  } catch (e) {
    errors.push('index.html inline script #' + (idx + 1) + ': ' + e.message);
  }
});

if (errors.length) {
  console.error('SYNC_ERRORS:', errors);
  process.exit(1);
}
console.log('SYNC_OK:', ids.length, 'tests | version: v' + version);
