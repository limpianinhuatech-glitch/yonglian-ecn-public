/* GitHub Pages read-only exhibition. No backend credentials or business writes. */
(() => {
 const nativeFetch=window.fetch.bind(window);
 const base=new URL('./',location.href);
 const load=nativeFetch(new URL('preview-data.json',base)).then(r=>{if(!r.ok)throw Error('展示数据未加载');return r.json();});
 let identity=sessionStorage.getItem('yl-public-preview-role')||'sales';
 const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json;charset=utf-8'}});
 const readonly='当前为GitHub公开展示版：业务写入、文件识别及局域网AI需连接实际后端；本次未提交或保存。';
 window.fetch=async function(input,options={}){
  const url=new URL(typeof input==='string'?input:input.url,location.href);
  if(!url.pathname.startsWith('/api/'))return nativeFetch(input,options);
  const data=await load,path=url.pathname,method=(options.method||'GET').toUpperCase();
  if(method==='POST'){
   if(path==='/api/login'){
    const body=JSON.parse(options.body||'{}');if(!data.roles[body.user_id])return response({error:'请选择示例部门账号'},400);
    identity=body.user_id;sessionStorage.setItem('yl-public-preview-role',identity);
    return response({user:data.roles[identity].dashboard.user});
   }
   if(path==='/api/logout'){sessionStorage.removeItem('yl-public-preview-role');return response({ok:true});}
   if(path==='/api/notifications/read')return response({ok:true});
   return response({error:readonly},409);
  }
  const role=data.roles[identity]||data.roles.sales;
  if(path==='/api/meta')return response(data.meta);
  if(path==='/api/dashboard')return response(role.dashboard);
  if(path==='/api/reports/versions')return response(role.versions);
  if(path==='/api/admin/audit')return response(role.audit||{events:[],tasks:[],total:0,users:[]});
  if(path==='/api/agent/bootstrap')return response(role.agent);
  if(path==='/api/agent/history')return response({items:[]});
  if(path==='/api/agent/knowledge')return response(role.knowledge);
  if(path==='/api/ai/status')return response(data.ai);
  if(path==='/api/intake')return response({items:[data.intakeSummary]});
  if(path==='/api/intake/1')return response(data.intake);
  let match=path.match(/^\/api\/changes\/(\d+)(?:\/(.*))?$/);
  if(match){
   const detail=role.details[match[1]];
   if(!detail)return response({error:'该示例不在此角色展示范围'},403);
   if(!match[2])return response(detail);
   if(match[2]==='ai-consultations')return response({status:data.ai,consultations:[]});
  }
  match=path.match(/^\/api\/intake\/1\/export$/);
  if(match){const format=url.searchParams.get('format')||'xlsx',scope=url.searchParams.get('scope')||'internal';return nativeFetch(new URL('downloads/'+scope+'.'+format,base));}
  return response({error:'该资料仅在完整后端中提供；公开展示未包含企业原件。'},404);
 };
 function decorate(){
  if(!document.body)return;
  let bar=document.getElementById('public-preview-bar');
  if(!bar){
   bar=document.createElement('div');bar.id='public-preview-bar';
   bar.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99999;background:#f4f8ff;border-bottom:1px solid #d5e3f5;padding:7px 14px;font:13px sans-serif;color:#294569;text-align:center';
   bar.textContent='公开展示版 · 合成演示数据 · 部门身份切换仅供展示 · 审批写入、共享同步和AI需后端';
   document.body.append(bar);
   const style=document.createElement('style');style.textContent='body{padding-top:34px}.sidebar{top:34px;height:calc(100vh - 34px)}';document.head.append(style);
  }
  document.querySelectorAll('a[href^="/api/"]').forEach(a=>{
   const path=a.getAttribute('href').split('?')[0];
   if(path==='/api/intake/template')a.href=new URL('downloads/template.xlsx',base).href;
   else if(path==='/api/intake/1/file')a.href=new URL('downloads/source.xlsx',base).href;
   else {a.removeAttribute('href');a.title='公开展示不包含企业原件；完整后端中可下载';}
  });
  document.querySelectorAll('a[href="/login"]').forEach(a=>a.href='?portal=employee');
  document.querySelectorAll('a[href="/admin"]').forEach(a=>a.href='?portal=admin');
  document.querySelectorAll('[aria-label="collaboration-status"]').forEach(n=>{if(n.textContent!=='展示快照')n.textContent='展示快照';});
 }
 document.addEventListener('DOMContentLoaded',()=>{
  decorate();
  const observer=new MutationObserver(()=>{observer.disconnect();decorate();observer.observe(document.body,{childList:true,subtree:true});});
  observer.observe(document.body,{childList:true,subtree:true});
 });
})();
