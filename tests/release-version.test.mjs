import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { createRequire } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const version = JSON.parse(read('package.json')).version;
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

test('release record contains the current package version and customer-facing notes', () => {
  assert.match(version, semver);
  const releases = JSON.parse(read('release-history.json')).releases;
  assert.equal(releases[0].version, version);
  assert.ok(releases.every(entry => semver.test(entry.version) && Array.isArray(entry.notes) && entry.notes.length > 0 && entry.notes.every(note => typeof note === 'string' && note.trim())));
  assert.equal(new Set(releases.map(entry => entry.version)).size, releases.length);
});

test('shared installed-version component renders package version without a network request', () => {
  const bundle = buildSync({
    entryPoints: ['src/components/AppVersion.tsx'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    jsx: 'automatic',
    external: ['react', 'react/jsx-runtime'],
  });
  const module = { exports: {} };
  Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  const markup = renderToStaticMarkup(createElement(module.exports.AppVersion));
  assert.match(markup, /App version/);
  assert.ok(markup.includes(version));
  assert.doesNotMatch(bundle.outputFiles[0].text, /fetch\(|XMLHttpRequest|setInterval/);
});

test('Merchant Settings shows the installed version and npm metadata remains aligned', () => {
  const app = read('src/App.tsx');
  assert.match(app, /activeTab === "settings"[\s\S]*?<AppVersion\s*\/>/);
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
});
