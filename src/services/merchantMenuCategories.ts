// Suggestions assist merchants; only the chosen/saved value enters menu data.
export const COMMON_MENU_CATEGORIES = ["Kota","Braai","Burgers","Chicken","Pizza","Wraps","Sandwiches","Breakfast","Main Course","Chips","Sides","Snacks","Salads","Desserts","Drinks","Sauces & extras","Traditional meals","Fish & seafood","Bakery","Combos","Platters"] as const;
export const CUSTOM_MENU_CATEGORY = "custom";
export const menuCategoryValue=(category:string)=>"category:"+category;
export function menuCategoryOptions(existing:readonly (string|undefined|null)[],current:string) {
 const known:string[]=[], seen=new Set<string>();
 const currentName=current.trim();
 const currentIsExisting=existing.some(x=>typeof x==="string"&&x.trim().toLowerCase()===currentName.toLowerCase());
 const common=COMMON_MENU_CATEGORIES.some(x=>x.toLowerCase()===currentName.toLowerCase());
 for(const item of [...(currentIsExisting||!common?[current]:[]),...existing]) {
  const name=typeof item==="string"?item.trim():"";
  if(!name||(name.toLowerCase()==="all"&&name!==current.trim())||seen.has(name.toLowerCase()))continue;
  seen.add(name.toLowerCase());known.push(name);
 }
 return {existing:known,suggestions:COMMON_MENU_CATEGORIES.filter(name=>!seen.has(name.toLowerCase()))};
}
