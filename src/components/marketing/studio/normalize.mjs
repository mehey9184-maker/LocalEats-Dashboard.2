export function normalizeMenu(shopId,menu){
 if(shopId==null||!String(shopId).trim())return [];
 return (Array.isArray(menu)?menu:[]).filter(r=>r&&String(r.shop_id)===String(shopId)&&r.is_available===true&&typeof r.name==='string'&&r.name.trim()&&r.price!==null&&r.price!==''&&Number.isFinite(Number(r.price))&&Number(r.price)>=0&&r.id!=null).map(r=>({id:String(r.id),name:r.name.trim(),price:Number(r.price),category:String(r.category||'Menu'),description:String(r.description||''),imageUrl:typeof r.image_url==='string'&&(/^(?:https:\/\/|\/(?!\/))/.test(r.image_url))?r.image_url:''}));
}
