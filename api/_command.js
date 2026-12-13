/* Private Command Core. No order execution, no synthetic financial data. */
import crypto from 'node:crypto';
export const COMMAND_SCHEMA = `
 create table if not exists jv_leases (name text primary key, token text not null, expires timestamptz not null);
 alter table jv_leases enable row level security;
 alter table jv_missions enable row level security;
 alter table jv_runs enable row level security;
 alter table jv_opps enable row level security;
 do $$ begin
 if exists(select 1 from pg_roles where rolname='anon') then execute 'revoke all on jv_leases,jv_missions,jv_runs,jv_opps from anon'; end if;
 if exists(select 1 from pg_roles where rolname='authenticated') then execute 'revoke all on jv_leases,jv_missions,jv_runs,jv_opps from authenticated'; end if;
 end $$;`;
export async function withLease(q,name,fn){
 const token=crypto.randomUUID();
 const rows=await q(`insert into jv_leases(name,token,expires) values($1,$2,now()+interval '10 minutes') on conflict(name) do update set token=excluded.token,expires=excluded.expires where jv_leases.expires<=now() returning token`,[name,token]);
 if(!rows.length)return {busy:true};
 try{return await fn();}finally{await q('delete from jv_leases where name=$1 and token=$2',[name,token]);}
}
export function setupAllowed(expected,actual){return typeof expected==='string'&&expected.length>=32&&typeof actual==='string'&&crypto.timingSafeEqual(crypto.createHash('sha256').update(expected).digest(),crypto.createHash('sha256').update(actual).digest());}
export function watchConfig(b={}){
 const int=(n,d,min,max)=>Number.isInteger(n)?Math.min(max,Math.max(min,n)):d;
 return {enabled:b.enabled===true,delay:int(b.delay,10,5,120),interval:int(b.interval,15,15,120),fromHour:int(b.fromHour,6,0,23),toHour:int(b.toHour,22,0,23)};
}
export function watchDue(config,last,now=new Date()){
 const c=watchConfig(config), hour=+new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Zurich',hour:'2-digit',hourCycle:'h23'}).format(now);
 const inWindow=c.fromHour===c.toHour|| (c.fromHour<c.toHour?hour>=c.fromHour&&hour<c.toHour:hour>=c.fromHour||hour<c.toHour);
 return c.enabled&&inWindow&&(!last||(+now-Date.parse(last))>=c.interval*60000);
}
export function trafficResult(route,config,previous={},now=new Date()){
 const delay=route?.verkehr?.stau_minuten;
 const live=route?.verkehr_status==='live'&&Number.isFinite(delay)&&delay>=0;
 const state={checked:now.toISOString(),status:live?'live':'unavailable',delay:live?delay:null,minutes:live&&Number.isFinite(route.verkehr.minuten_mit_verkehr)?route.verkehr.minuten_mit_verkehr:null,lastAlert:previous.lastAlert||null};
 const alert=live&&delay>=watchConfig(config).delay&&(!state.lastAlert||+now-Date.parse(state.lastAlert)>=60*60000);
 return {state,alert};
}
export async function saxoSnapshot(env,E=process.env,fetcher=fetch){
 if(!['sim','live'].includes(env))throw Error('Umgebung ungültig');
 const token=E[env==='live'?'SAXO_LIVE_ACCESS_TOKEN':'SAXO_SIM_ACCESS_TOKEN'];
 const base='https://gateway.saxobank.com/'+(env==='sim'?'sim/':'')+'openapi/port/v1/';
 const result={environment:env,source:'Saxo OpenAPI · lesender Abruf',checked:new Date().toISOString(),status:'connection_required',balance:null,positions:null};
 if(!token)return result;
 async function read(path){try{const r=await fetcher(base+path,{method:'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(12000),redirect:'error'});if(!r.ok)return {status:r.status===401?'authorization_expired':r.status===403?'permission_denied':'error'};return {status:'ok',data:await r.json()};}catch{return {status:'error'};}}
 const [b,p]=await Promise.all([read('balances/me'),read('netpositions/me?FieldGroups=NetPositionBase,NetPositionView,DisplayAndFormat&$top=100')]);
 const num=n=>Number.isFinite(n)?n:null;
 if(b.status==='ok'&&b.data&&Number.isFinite(b.data.TotalValue))result.balance={currency:typeof b.data.Currency==='string'?b.data.Currency:null,total:num(b.data.TotalValue),cash:num(b.data.CashBalance)};
 if(p.status==='ok'&&Array.isArray(p.data?.Data))result.positions=p.data.Data.slice(0,100).map(x=>({name:String(x.DisplayAndFormat?.Description||x.DisplayAndFormat?.Symbol||'Position').slice(0,120),symbol:String(x.DisplayAndFormat?.Symbol||'').slice(0,40),amount:num(x.NetPositionBase?.Amount),value:num(x.NetPositionView?.MarketValue),pnl:num(x.NetPositionView?.ProfitLossOnTrade)}));
 result.more=!!p.data?.__next||!!p.data?.Next;
 result.status=result.balance&&result.positions?'ok':result.balance||result.positions?'partial':b.status==='ok'&&p.status==='ok'?'error':b.status!=='ok'?b.status:p.status;
 return result;
}
