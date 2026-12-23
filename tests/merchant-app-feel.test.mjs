import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('one press effect, off for disabled buttons and reduced motion', () => {
  const css = read('src/index.css');
  assert.match(css, /button:not\(:disabled\).*:active \{\s*scale: 0\.98;/);
  assert.match(css, /button:not\(:disabled\):active \{ scale: 1 !important; \}/);
  assert.doesNotMatch(read('src/components/MerchantMobileNavigation.tsx'), /whileTap/);
});
test('scroll memory and handle-only drag are wired', () => {
  const app = read('src/App.tsx');
  assert.match(app, /useScreenScrollMemory\(activeTab\)/);
  assert.match(app, /dragListener=\{false\}/);
  assert.match(read('src/main.tsx'), /reducedMotion="user"/);
});

test("scroll position is captured before route change and transient layout changes cannot overwrite it", () => {
 const app = read("src/App.tsx"), hook = read("src/hooks/useScreenScrollMemory.ts");
 assert.match(app, /rememberBeforeNavigation\(tab\);\s*navigateTab\(tab\)/);
 assert.match(hook, /if \(!restoring.current\) positions.current.set/);
 assert.match(hook, /behavior: "instant"/);
 assert.match(hook, /performance.now\(\) - started >= 500/);
});
