// Presentation only: use the existing server-created timestamp; never poll or mutate an order.
const time = new Intl.DateTimeFormat("en-ZA", {timeZone:"Africa/Johannesburg",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const date = new Intl.DateTimeFormat("en-ZA", {timeZone:"Africa/Johannesburg",day:"numeric",month:"short"});
const day = new Intl.DateTimeFormat("en-CA", {timeZone:"Africa/Johannesburg",year:"numeric",month:"2-digit",day:"2-digit"});
export function orderArrival(value:string|undefined,status:string,now:number){
 const received=value?Date.parse(value):NaN;
 if(!Number.isFinite(received)||!Number.isFinite(now)||received>now+60_000)return null;
 const sameDay=day.format(received)===day.format(now);
 const arrival=(sameDay?"":date.format(received)+", ")+time.format(received);
 if(status==="completed"||status==="cancelled")return {arrival,elapsed:null};
 const minutes=Math.max(0,Math.floor((now-received)/60_000));
 const elapsed=minutes===0?"Just arrived":minutes<60?minutes+" min ago":minutes<1440?Math.floor(minutes/60)+"h "+minutes%60+"m ago":Math.floor(minutes/1440)+"d "+Math.floor(minutes%1440/60)+"h ago";
 return {arrival,elapsed};
}
