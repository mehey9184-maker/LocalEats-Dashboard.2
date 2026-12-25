import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const onboarding=readFileSync('src/components/CreateShopOnboarding.tsx','utf8');
const map=readFileSync('src/components/LeafletMap.tsx','utf8');
test('H07 GPS coordinates must pass a quality check before a suggested pin is offered',()=>{
 assert.match(onboarding,/inspectShopGps\(position\)/);
 assert.match(onboarding,/maximumAge:\s*0/);
 assert.doesNotMatch(onboarding,/confirmLocationAndAddress\(coords.latitude, coords.longitude\)/);
});
test('H07 candidate pin is explicitly confirmed and an unselected viewport draws no marker',()=>{
 assert.match(onboarding,/Confirm this pin/);
 assert.match(onboarding,/showMarker=\{Boolean\(candidatePin\)\|\|hasConfirmedLocation\}/);
 assert.match(map,/showMarker\s*&&\s*<Marker/);
 assert.doesNotMatch(onboarding,/onLocationSelect=\{\(nextLatitude, nextLongitude\) => \{ void confirmLocationAndAddress/);
});
test('H07 geocoding must not overwrite explicit merchant address or survive stale pin selection',()=>{
 assert.match(onboarding,/addressWasEditedRef\.current/);
 assert.match(onboarding,/controller\.abort\(\)/);
 assert.match(onboarding,/requestId !== locationRequestRef.current/);
});
test('genuine fresh precise GPS allowed only as suggestion, poor quality viewport only',async()=>{
 const {inspectShopGps,shopPoint,SHOP_GPS_MAX_AGE_MS,SHOP_GPS_MAX_METRES}=await import('../src/utils/shopLocationQuality.ts');
 const now=1000000;
 const base={coords:{latitude:-26.01,longitude:28.18,accuracy:SHOP_GPS_MAX_METRES},timestamp:now};
 assert.deepEqual(inspectShopGps(base,now),{kind:'precise',point:{lat:-26.01,lng:28.18}});
 assert.deepEqual(inspectShopGps({...base,coords:{...base.coords,accuracy:500}},now),{kind:'approximate',point:{lat:-26.01,lng:28.18}});
 for(const invalid of [
  {...base,timestamp:now-SHOP_GPS_MAX_AGE_MS},{...base,timestamp:now+1},{...base,timestamp:undefined},
  {...base,coords:{...base.coords,accuracy:undefined}},{...base,coords:{...base.coords,accuracy:0}},
  {...base,coords:{...base.coords,latitude:NaN}},{...base,coords:{...base.coords,longitude:200}},
 ])assert.equal(inspectShopGps(invalid,now).kind,'unavailable');
 assert.deepEqual(shopPoint(0,0),{lat:0,lng:0});
 assert.equal(shopPoint(0,'28'),null);
});
