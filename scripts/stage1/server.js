'use strict';

// A disposable, memory-only asset package. Never serve the checkout as a directory.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const address = '127.0.0.1:5028';
const root = path.resolve(__dirname, '../../prototype');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const local = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const modules = ['relevance','values','modals','options','isr','lifecycle','esc-order','discussion-message'];
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function between(text, first, last, insert = '') {
  const start = text.indexOf(first);
  const end = text.indexOf(last, start + first.length);
  if (start < 0 || end < 0) throw Error('Review changed source boundaries: ' + first);
  return text.slice(0, start) + insert + text.slice(end);
}

function dashboardCode() {
  let js = read('js/main.js');
  js = between(js, '// Initialize Firebase', 'const sectionTitles =');
  if (!js.trimStart().startsWith('const sectionTitles =')) throw Error('Unexpected bootstrap');
  js = between(js, 'function initLoginPage()', 'function initValuesVectorModal()', 'function initLoginPage() {}\n');
  js = between(js, 'const functionsBaseUrl =', 'function updateCreateAvailability()', "const functionsBaseUrl = '';\n");
  js = between(js, '// Self-healing check for missing last message metadata', 'const previewColor =');
  // Use only the local reader. Remove service addresses even from dormant handlers.
  return js.replace(/https?:\/\/(?!www\.w3\.org\/)[^'"\s\x60]+/g, '#')
    .replace(/\bfetch\(/g, 'stage.block(')
    .replace(/\bfirebase\./g, 'stage.reader.')
    .replace(/\bsessionStorage\./g, 'stage.session.')
    .replace(/\blocalStorage\./g, 'stage.preferences.')
    .replaceAll('typeof firebase', 'typeof stage.reader')
    .replace("safeSetStorage('userId', '');", "stage.leave(); return;");
}

function assets() {
  const files = new Map();
  const script = src => '<script src="/' + src + '"></script>';
  const gate = 'if (!window.stage || !document.body.hasAttribute("data-fixture-ready")) throw Error("Stage 1 unavailable");\n';
  const head = css => '<!doctype html><html lang="en" hidden><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>ISR · Sandbox fixture</title>' +
    '<link rel="icon" href="data:,"><link rel="stylesheet" href="/' + css + '">' +
    '</head><body data-mode="sandbox-fixture" data-project="demo-isr-sandbox">' + script('fixture.js');
  const original = read('index.html');
  const first = original.indexOf('<div class="navbar">');
  const last = original.indexOf('<!-- Firebase SDK Compat -->');
  if (first < 0 || last <= first) throw Error('Review original dashboard boundaries');
  let body = original.slice(first,last);
  body = between(body, '<!-- Login Modal Overlay -->', '<!-- Geo-Map Modal Overlay -->');
  body = between(body, '<div id="section-profile"', '<div id="section-settings"',
    '<div id="section-profile" class="section-hidden"></div>');
  body = body.replace(/<div id="geo-map-search-credit".*?<\/div>/, '');
  files.set('/dashboard', head('styles.css') + body + modules.map(m => script(m+'.js')).join('') +
    script('main.js') + '</body></html>');
  const picker = read('sandbox/index.html');
  files.set('/', head('sandbox.css') + picker.slice(picker.indexOf('<main'), picker.indexOf('<script'))
    .replace('Sign in with Google', 'Simulate Google sign-in')
    .replace(/<p class="privacy-note">.*?<\/p>/, '')
    .replace('Connecting to the sandbox emulator...', 'Offline preview')
    .replace('</h1>', '</h1><p>Stage 1 · Read-only sample profiles. No accounts or data are changed.</p>') +
    script('sandbox-mode.js') + script('picker.js') + '</body></html>');
  files.set('/fixture.js', local('fixture.js'));
  files.set('/sandbox-mode.js', gate + read('sandbox/sandbox-mode.js').replaceAll('127.0.0.1:5018', address));
  let pickerCode = between(read('sandbox/sandbox.js'), '  let auth;', "  $('bilim-map').addEventListener",
    '  const {auth, call} = stage;\n');
  files.set('/picker.js', gate + pickerCode.replace('auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())',
    'auth.signInWithPopup()'));
  files.set('/main.js', gate + dashboardCode());
  for (const name of modules) files.set('/'+name+'.js', gate + read('js/'+name+'.js')
    .replaceAll('typeof firebase', 'typeof stage.reader').replace(/\bfirebase\./g, 'stage.reader.').replace(/\bsessionStorage\./g, 'stage.session.'));
  files.set('/styles.css', read('styles.css'));
  files.set('/sandbox.css', read('sandbox/sandbox.css'));
  files.set('/isr-logo.png', fs.readFileSync(path.join(root, 'isr-logo.png')));
  files.set('/image/bilim.jpg', fs.readFileSync(path.join(root, 'sandbox/image/bilim.jpg')));
  for (const [file, data] of files) {
    if (typeof data !== 'string') continue;
    if (/project-a3d|firebase-config|cloudfunctions\.net|https?:\/\/(?!www\.w3\.org\/|127\.0\.0\.1:5028)/.test(data))
      throw Error('External dependency in ' + file);
    if (file.endsWith('.js') && /\b(fetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|initializeApp|useEmulator)/.test(data))
      throw Error('Service initialization in ' + file);
    if (file.endsWith('.js')) new (require('node:vm').Script)(data, {filename:file});
  }
  return files;
}

function server() {
  const files = assets();
  return http.createServer((req, res) => {
    const type = {'.css':'text/css','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg'};
    const allowed = req.method === 'GET' && req.headers.host === address && files.has(req.url)
      && (!req.headers.origin || req.headers.origin === 'http://' + address);
    res.writeHead(allowed ? 200 : 404, {'Content-Security-Policy':policy, 'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Type': type[path.extname(req.url)] || 'text/html; charset=utf-8'});
    res.end(allowed ? files.get(req.url) : 'Stage 1 unavailable');
  });
}
if (require.main === module) server().listen(5028,'127.0.0.1', () => console.log('http://'+address+'/'));
module.exports = {server, assets, modules, root};
