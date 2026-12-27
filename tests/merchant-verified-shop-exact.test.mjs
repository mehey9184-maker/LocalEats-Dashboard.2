import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerVerifiedShopId,clearVerifiedShopOwnership,isShopOwnedByUser,getOwnedShopIds} from '../src/utils/verifiedShop.ts';

test('verified shop identity uses exact IDs, never a numeric alias or cached owner field',async()=>{
 clearVerifiedShopOwnership();
 const merchant={id:'actor'};
 const other={id:'other'};
 registerVerifiedShopId(merchant.id,'01');
 assert.equal(isShopOwnedByUser({id:'01'},merchant),true);
 assert.equal(isShopOwnedByUser({id:1,owner_id:merchant.id},merchant),false);
 assert.equal(isShopOwnedByUser({id:'01',owner_id:other.id},other),false);
 assert.deepEqual(await getOwnedShopIds(merchant,[{id:1,owner_id:merchant.id}]),['01']);
 registerVerifiedShopId(other.id,1);
 assert.equal(isShopOwnedByUser({id:'01'},merchant),false);
 assert.equal(isShopOwnedByUser({id:'1'},other),true);
 clearVerifiedShopOwnership();
 assert.equal(isShopOwnedByUser({id:1},other),false);
});
