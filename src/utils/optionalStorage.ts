/** Optional browser preferences only. A denied cache cannot establish identity,
 * merchant approval, order state, or durability of critical transactions. */
export function optionalStorageGet(key:string):string|null{
 try{return localStorage.getItem(key);}catch{return null;}
}
export function optionalStorageSet(key:string,value:string):boolean{
 try{localStorage.setItem(key,value);return true;}catch{return false;}
}
export function optionalStorageRemove(key:string):boolean{
 try{localStorage.removeItem(key);return true;}catch{return false;}
}
