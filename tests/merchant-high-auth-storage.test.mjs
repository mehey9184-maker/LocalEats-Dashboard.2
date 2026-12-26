import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('optional preferences and session cache failures cannot break app boot or sign-in',()=>{
 const app=read('src/App.tsx'), auth=read('src/lib/firebase.ts');
 assert.match(app,/optionalStorageGet\("darkMode"\)/);
 assert.match(app,/optionalStorageRemove\("le_orders"\)/);
 assert.doesNotMatch(auth,/localStorage\.setItem\("localeats_user_session"/);
 assert.doesNotMatch(auth,/localStorage\.removeItem\("localeats_user_session"/);
});
test('compatibility auth facade reads provider state rather than cached session identity',()=>{
 const s=read('src/lib/supabase.ts');
 const block=s.slice(s.indexOf('async getSession()'),s.indexOf('onAuthStateChange(callback'));
 assert.doesNotMatch(block,/localStorage|projectCachedMerchantSession/);
 assert.match(block,/auth\.authStateReady\(\)/);
});
test('account profile is read-only, no unsupported upload/save and new signup continues to verified shop gate',()=>{
 const profile=read('src/components/EditProfile.tsx'),app=read('src/App.tsx');
 assert.match(profile,/Profile updates are unavailable/);
 assert.match(profile,/Continue to dashboard/);
 assert.doesNotMatch(profile,/uploadImageToFirebaseStorage|onSave\(/);
 assert.doesNotMatch(app,/handleSaveProfile/);
 const signup=app.slice(app.indexOf('<SignUp\n'),app.indexOf('authenticated-dashboard'));
 assert.doesNotMatch(signup,/setIsEditingProfile\(true\)/);
});
