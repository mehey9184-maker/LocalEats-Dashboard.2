import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app = readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const start = app.indexOf('<nav aria-label="Merchant settings sections"');
const nav = app.slice(start,app.indexOf('</nav>',start));
const preferences = app.slice(app.indexOf('settingsCategory === "preferences" && ('), app.indexOf('settingsCategory === "appearance" && ('));
test('directory groups actual settings and preserves support actions',()=>{
  for (const label of ['Shop','App preferences','Account','Help & support','Privacy']) assert.ok(nav.includes('heading: "'+label+'"'),label);
  for(const id of ['storefront','operations','preferences','appearance','language','account','payments','guide','help','diagnostics-link','privacy','signout']) assert.ok(nav.includes('id: "'+id+'"'),id);
  assert.match(nav,/setSettingsCategory\(category.id\);setMobileSettingsDetail\(true\)/);
  assert.match(nav,/handleSignOut/);
  assert.match(nav,/setShowHelp\(true\)/);
  assert.match(nav,/setShowLegal\(true\)/);
  assert.match(nav,/setIsDiagnosticOpen\(true\)/);
});
test('notifications prioritize verified device state and retain explicit consent',()=>{
  assert.ok(preferences.indexOf('Push Notifications')>=0);
  assert.ok(preferences.indexOf('Push Notifications')<preferences.indexOf('Sound Alerts'));
  assert.match(preferences,/Notification.permission === "denied"/);
  assert.match(preferences,/requestPushPermissions\(user\?\.id, 'merchant'\)/);
  assert.match(preferences,/disablePushNotifications\(\)/);
  assert.match(preferences,/scheduleMerchantPushTest/);
  assert.match(preferences,/testDeviceNotificationLocally/);
  assert.match(preferences,/aria-expanded=\{melodyOptionsOpen\}/);
  assert.match(preferences,/setSoundStyle\(theme.id\)/);
  assert.match(preferences,/setSoundVolume\(v\)/);
});
test('appearance and language are separate detail panels without enabling new controls',()=>{
  assert.match(app,/settingsCategory === "appearance" && \(/);
  assert.match(app,/settingsCategory === "language" && \(/);
  const appearance = app.slice(app.indexOf('settingsCategory === "appearance" && ('),app.indexOf('settingsCategory === "language" && ('));
  assert.match(appearance,/setDarkMode\(!darkMode\)/);
  const language = app.slice(app.indexOf('settingsCategory === "language" && ('),app.indexOf('{activeTab === "storefront" && (',app.indexOf('settingsCategory === "language" && (')));
  assert.match(language,/<LanguageSwitcher\s*\/>/);
  assert.doesNotMatch(nav,/id: "(delivery|hardware|billing|future-staff|future-riders)"/);
});
