import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8");
test("auth password controls retain 44px keyboard-accessible targets on both forms",()=>{
 for(const name of ["SignIn","SignUp"]){const s=read("src/components/"+name+".tsx");assert.match(s,/aria-label="Show password"/);assert.match(s,/aria-pressed=\{showPassword\}/);assert.match(s,/h-11 w-11/);}
});
test("existing account recovery is provider-code driven and adjacent to email",()=>{
 const s=read("src/components/SignUp.tsx");assert.match(s,/setExistingAccount\(true\)/);assert.match(s,/existingAccount\s*&&/);assert.doesNotMatch(s,/error\.includes\("already exists"\)/);
});
test("auth pages do not retrieve external decorative images",()=>{
 for(const name of ["SignIn","SignUp"])assert.doesNotMatch(read("src/components/"+name+".tsx"),/picsum\.photos|url\(https?:/);
});
test("notification panel is a named native modal with explicit close and cancel handling",()=>{
 const s=read("src/components/NotificationCenterSidePanel.tsx");assert.match(s,/<dialog/);assert.match(s,/\.showModal\(\)/);assert.match(s,/aria-label="Close notifications"/);assert.match(s,/onCancel=/);assert.match(s,/opener\?\.focus\(\)/);
});
test("error recovery preserves all session state and auth; diagnostic does not expose raw messages",()=>{
 const s=read("src/components/ErrorBoundary.tsx");assert.doesNotMatch(s,/sessionStorage\.clear|localStorage\.removeItem\("localeats_auth_session"|this\.state\.error\.(message|stack)/);assert.match(s,/Support details/);assert.match(s,/Reload app/i);
});
test("legacy queue monitor counts rather than copies records and refreshes only visible with bounded fallback",()=>{
 const s=read("src/components/ConnectivityMonitor.tsx");assert.match(s,/getQueuedMutationCount/);assert.doesNotMatch(s,/getQueuedMutations|setInterval\(updatePendingCount, 5000\)/);assert.match(s,/60_000/);assert.match(s,/visibilitychange/);assert.match(s,/offline_queue_updated/);assert.match(s,/Review unavailable/);assert.match(read("src/utils/offlineSyncQueue.ts"),/\.count\(\)/);
});
