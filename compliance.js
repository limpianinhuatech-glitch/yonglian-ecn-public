'use strict';

const originalNewModal=newModal;
newModal=function(edit=false,reorder=false){
  originalNewModal(edit,reorder);
  const c=S.detail?.change, dept=S.data.user.department,form=document.querySelector('#modal form');
  const kind=edit?c.kind:'';
  const material=`<label class="checkbox-row"><input name="material_impact" type="checkbox" ${kind==='物料'||c?.material_impact?'checked':''}>涉及材料变更，采购与财务必须会签</label>`;
  const source=edit?'':selectField('source_type','需求来源',dept==='sales'?[['customer','客户需求'],['internal','内部需求']]:[['internal','内部需求']],dept==='sales'?'customer':'internal')+
    (dept==='sales'?'':selectField('coordinator_id','销售协调人',S.data.users.filter(u=>u.department==='sales').map(u=>[u.id,u.name]),'sales'));
  form.querySelector('.form-grid').insertAdjacentHTML('afterbegin',source+'<div class="field full">'+material+'</div>');
};
function currentRecords(key){return (S.detail[key]||[]).filter(r=>r.revision===S.detail.change.revision);}
function engineeringPlanList(){
  const plans=currentRecords('engineering_plans'), can=S.data.user.department==='engineering'&&myTask('assessment');
  return `<section class="compliance-section"><header><div><h3>会签阶段 · 拟修订文件</h3><p>先完成技术方案和验证依据，会签批准后登记正式受控版本。</p></div>${can?'<button class="primary" data-compliance="plan">登记拟修订方案</button>':''}</header>
  ${plans.map(p=>`<article class="planned-file"><strong>${e(p.name)} <span>${e(p.old_version)} → ${e(p.new_version)}</span></strong><p>验证依据 · ${e(p.validation)}</p><a href="/api/attachments/${p.attachment_id}">查看工程评估附件</a><small>${e(userName(p.user_id))} · ${dt(p.created_at)}</small></article>`).join('')||'<p class="muted-note">本修订尚未登记拟修订方案。</p>'}</section>`;
}
const baseAssessment=assessmentTab;
assessmentTab=function(){
  const cost=currentRecords('cost_reviews')[0],can=S.data.user.department==='finance'&&myTask('assessment');
  return engineeringPlanList()+`<section class="compliance-section"><header><div><h3>材料与成本影响</h3><p>${S.detail.change.kind==='物料'||S.detail.change.material_impact?'本单涉及材料变更，财务核算为必经环节。':'财务按实际费用变化记录核算依据。'}</p></div>${can?'<button data-compliance="cost">填写成本核算</button>':''}</header>
  ${cost?`<div class="cost-equation">(${e(cost.new_price)} − ${e(cost.old_price)}) × ${e(cost.quantity)} + ${e(cost.rework)} + ${e(cost.scrap)} = <b>${e(cost.total)} CNY</b></div><p>费用承担 · ${e(cost.bearer)}<br>核价依据 · ${e(cost.evidence)}</p>`:'<p class="muted-note">尚无本修订成本核算记录。</p>'}</section>`+baseAssessment();
};
const baseFiles=filesTab;
filesTab=function(){return engineeringPlanList()+baseFiles();};
const baseStock=stockTab;
stockTab=function(){
  const raw=S.detail.stock.filter(s=>s.stock_type==='原材料'&&s.owner_department==='procurement');
  const can=S.data.user.department==='warehouse'&&myTask('assessment');
  return `<section class="compliance-section"><header><div><h3>原材料 · 采购核实与物料实物复核</h3><p>物料部记录实物数量与库位，采购核实原料、价格和处置意见。</p></div></header>${raw.map(s=>{const r=currentRecords('physical_checks').find(p=>p.stock_id===s.id);return `<div class="physical-row"><div><strong>${e(s.item)}</strong><p>${r?e(r.quantity)+' '+e(r.unit)+' · '+e(r.evidence):'物料实物数量尚待复核'}</p></div>${can&&s.quantity===null?`<button data-compliance="physical" data-record="${s.id}">复核实物</button>`:''}</div>`}).join('')||'<p class="muted-note">当前单据未分配采购原材料核实项。</p>'}</section>`+baseStock();
};
const baseExecution=executionTab;
executionTab=function(){
  const recovered=currentRecords('order_recovery')[0],can=S.data.user.department==='planning'&&myTask('execution')?.status==='acknowledged';
  return `<section class="compliance-section"><header><div><h3>旧生产工单回收</h3><p>计划部核对旧工单、现场版本和新工单后，再确认实际切换。</p></div>${can?'<button data-compliance="recover">登记回收结果</button>':''}</header>${recovered?`<dl class="meta-grid"><div><dt>旧工单</dt><dd>${e(recovered.old_order)}</dd></div><div><dt>新工单</dt><dd>${e(recovered.new_order)}</dd></div><div><dt>处理状态</dt><dd>${e(recovered.result)}</dd></div></dl><p>凭据 · ${e(recovered.evidence)}</p>`:'<p class="muted-note">尚未登记回收、作废或尚未下发依据。</p>'}</section>`+baseExecution()+archivePanel();
};
function archivePanel(){
  const r=currentRecords('archive_records')[0],can=S.data.user.department==='quality'&&myTask('verification');
  const p=r?parse(r.policy):S.data.retention;
  return `<section class="compliance-section"><header><div><h3>档案与保存期限</h3><p>${p?.state==='confirmed'?'按已确认的记录保存策略执行。':'企业保存年限待确认，系统持续保留记录。'}</p></div>${can?'<button data-compliance="archive">登记归档信息</button>':''}</header>${r?`<p>档案编号 · ${e(r.reference)}<br>保管人 · ${e(r.custodian)}<br>保存期限 · ${r.retain_until?e(r.retain_until):'待企业确认'}</p>`:'<p class="muted-note">品质结案前须登记档案编号和保管人。</p>'}</section>`;
}
const baseOverview=overviewTab;
overviewTab=function(){
  const c=S.detail.change;
  return `<div class="request-source"><span>${c.source_type==='internal'?'内部需求':'客户需求'}</span> 发起人 ${e(userName(c.requester_id))}　·　销售协调 ${e(userName(c.coordinator_id))}</div>`+baseOverview()+archivePanel();
};
const baseSettings=settingsPage;
settingsPage=function(){
  const p=S.data.retention||{state:'pending'};
  return baseSettings()+`<section class="panel"><div class="panel-head"><h2>记录保存策略</h2><span class="badge ${p.state==='confirmed'?'green':'amber'}">${p.state==='confirmed'?'已确认':'待企业确认'}</span></div><div class="panel-body"><form data-form="compliance-retention"><div class="form-grid">
  ${selectField('state','企业确认状态',[['pending','待提供制度及保存年限清单'],['confirmed','企业已确认保存依据']],p.state)}
  ${field('years','保存年数',p.years||'','number','min="1" max="100"')}
  ${field('procedure','记录管理程序编号与版本',p.procedure||'')}
  ${field('schedule','记录保存年限清单编号与版本',p.schedule||'')}
  ${field('basis','制度依据与确认说明',p.basis||'','textarea')}</div><div class="form-error" role="alert"></div><div class="form-actions"><button class="primary" type="submit">保存策略</button></div></form><p class="muted-note">未确认年限时不计算销毁日期。已结案档案保留结案时的策略快照。</p></div></section>`;
};
function complianceModal(type,id){
  let body='',title='';
  if(type==='plan'){
    title='工程拟修订方案';body=field('name','拟修订的规格书 / BOM / 工艺文件名称')+field('old_version','旧版本','A')+field('new_version','拟修订版本','B')+field('validation','技术验证项目、标准及依据','','textarea')+'<div class="field full"><label for="plan-file">评估附件</label><input id="plan-file" name="file" type="file" accept=".pdf,.txt,.png,.jpg,.docx,.xlsx" required></div>';
  }
  if(type==='cost'){
    title='变更成本核算';body='<div class="field full"><p>差额 = (新单价 − 旧单价) × 数量 + 返工费用 + 报废损失，金额单位 CNY。</p></div>'+[['quantity','受影响数量'],['old_price','旧单价'],['new_price','新单价'],['rework','返工费用'],['scrap','报废损失']].map(([key,label])=>field(key,label,'0','number','min="0" step="any"')).join('')+field('bearer','费用承担方')+field('evidence','核价来源、单位及计算依据','','textarea');
  }
  if(type==='physical'){
    const r=S.detail.stock.find(s=>s.id===Number(id));title='物料实物复核';body='<input type="hidden" name="stock_id" value="'+r.id+'">'+field('quantity','实物数量',r.source_quantity??'','number','min="0" step="any"')+field('unit','计量单位',r.unit)+field('evidence','库位、批次及清点凭据','','textarea');
  }
  if(type==='recover'){
    title='旧生产工单处理';body=field('old_order','旧工单号（尚未下发时写明原因）')+field('new_order','新工单号 / 首个切换批次')+selectField('result','处理结果',['已回收','已作废','尚未下发'],'已回收')+field('evidence','回收、作废或未下发的凭据','','textarea');
  }
  if(type==='archive'){
    title='品质归档登记';body=field('reference','档案编号 / 归档位置',S.detail.change.number+'-R'+S.detail.change.revision)+field('custodian','档案保管人',S.data.user.name);
  }
  modal(title,'<div class="form-grid">'+body+'</div>','compliance-'+type,'保存并留痕');
}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-compliance]');if(b)complianceModal(b.dataset.compliance,b.dataset.record);
});
document.addEventListener('submit',async ev=>{
  const form=ev.target.closest('[data-form]');if(!form?.dataset.form.startsWith('compliance-'))return;
  ev.preventDefault();ev.stopImmediatePropagation();if(S.submitting)return;S.submitting=true;
  const button=ev.submitter,err=form.querySelector('.form-error');button.disabled=true;
  try{
    const type=form.dataset.form.slice(11),f=new FormData(form),data=Object.fromEntries(f);
    if(type==='plan'){
      const file=f.get('file');if(!file?.size||file.size>8*1024*1024)throw Error('请选择不超过8MB的评估附件');
      const a=await api('/api/changes/'+S.detail.change.id+'/upload',{name:file.name,category:'assessment',route:'drawing',content:await fileBase64(file)});
      delete data.file;data.attachment_id=a.id;
    }
    if(type==='cost')for(const key of ['quantity','old_price','new_price','rework','scrap'])data[key]=Number(data[key]);
    if(type==='physical'){data.quantity=Number(data.quantity);data.stock_id=Number(data.stock_id);}
    if(type==='retention'){data.years=Number(data.years);await api('/api/retention',data);}
    else await api('/api/changes/'+S.detail.change.id+'/'+type,data);
    if($('#modal').open)$('#modal').close();await refresh();toast('已保存并记录处理依据');
  }catch(error){err.textContent=error.message;}finally{S.submitting=false;button.disabled=false;}
},true);


const originalDashboard=dashboardPage;
dashboardPage=function(){
  const all=S.data.changes,tasks=S.data.tasks,active=all.filter(c=>!['closed','draft'].includes(c.status));
  const now=new Date(),months=Array.from({length:6},(_,i)=>{const date=new Date(now.getFullYear(),now.getMonth()-5+i,1);return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');});
  const counts=months.map(month=>all.filter(c=>c.created_at.startsWith(month)).length),max=Math.max(1,...counts);
  const stages=[['部门会签',['assessing'],'#607af4'],['核准与制文',['management','approved','ecn_review','ready'],'#46b8e8'],['执行与验证',['executing','verification'],'#f3ae4b'],['退回整改',['returned'],'#e27a80'],['已结案',['closed'],'#5bbcaf']];
  const values=stages.map(([,codes])=>all.filter(c=>codes.includes(c.status)).length),sum=values.reduce((a,b)=>a+b,0);
  let offset=0;const gradient=stages.map(([,codes,color],i)=>{const begin=offset;offset+=sum?values[i]/sum*100:0;return color+' '+begin+'% '+offset+'%';}).join(',');
  const due=all.filter(c=>c.status!=='closed'&&deliveryDays(c)<=3);
  return `<div class="enterprise-heading"><div><p>${e(S.meta.departments[S.data.user.department].name)} · ${e(new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'}))}</p><h1>${e(desks[S.data.user.department][0])}</h1><span>跟进变更进度，落实每一项执行责任</span></div><div>${newButton()}<button data-view="changes">查询变更</button></div></div>
  <div class="enterprise-kpis">${[['active','在办变更',active.length,'file','全流程跟踪'],['mine','我的待办',new Set(tasks.map(t=>t.change_id)).size,'task',tasks.length+' 项待办任务'],['near','临期变更',due.length,'clock','三日内到期及逾期'],['returned','退回整改',all.filter(c=>c.status==='returned').length,'trace','修改后重新会签']].map(([key,label,value,i,note])=>`<button data-scope="${key}" class="enterprise-kpi" aria-pressed="${S.deskScope===key}"><div><span>${label}</span><strong>${value}<small>单</small></strong><p>${note}</p></div><span class="kpi-icon ${key}">${icon(i)}</span></button>`).join('')}</div>
  <div class="enterprise-analytics"><section class="panel"><div class="panel-head"><div><h2>变更申请趋势</h2><small>近六个月 · 按创建日期统计</small></div><span class="analytics-total">${counts.reduce((a,b)=>a+b,0)}<small> 次申请</small></span></div><div class="month-chart" role="img" aria-label="${e(months.map((m,i)=>m+' '+counts[i]+'次').join('；'))}">${months.map((month,i)=>`<div class="month-column"><strong>${counts[i]}</strong><div class="month-bar"><i style="height:${counts[i]/max*100}%" title="${month} · ${counts[i]}次"></i></div><span>${month.slice(5)}月</span></div>`).join('')}</div><div class="chart-caption">数据来自本工作空间，包含演示单据</div></section>
  <section class="panel"><div class="panel-head"><div><h2>流程运行分布</h2><small>按当前状态统计</small></div></div><div class="distribution-wrap"><div class="state-donut" role="img" aria-label="${e(stages.map(([n],i)=>n+values[i]+'单').join('，'))}" style="background:conic-gradient(${sum?gradient:'#e9edf6 0% 100%'})"><div><strong>${sum}</strong><span>跟踪中单据</span></div></div><div class="state-legend">${stages.map(([label,,color],i)=>`<div><i style="background:${color}"></i><span>${label}</span><b>${values[i]}</b></div>`).join('')}</div></div></section>
  <section class="panel priority-panel"><div class="panel-head"><h2>优先办理</h2><span class="badge amber">${tasks.length} 项</span></div><div class="panel-body">${taskCards(tasks,2)}</div></section></div>
  <div class="enterprise-bottom"><section class="panel"><div class="panel-head"><div><h2>变更跟踪台账</h2><small>按交期排序 · 包含演示数据</small></div><button class="link small" data-view="changes">查看全部 →</button></div><div class="register-tools"><div class="segmented">${[['all','全部'],['mine','我的待办'],['near','临期'],['returned','退回']].map(([key,label])=>`<button data-scope="${key}" aria-pressed="${(S.deskScope||'all')===key}">${label}</button>`).join('')}</div></div>${changeTable(deskRows())}<div class="panel-footer"><span>共 ${deskRows().length} 单</span><span>办理人、文件版本与签核全程留痕</span></div></section><section class="panel"><div class="panel-head"><h2>最新协同动态</h2></div><div class="enterprise-events">${S.data.events.slice(0,5).map(v=>`<article><i></i><div><strong>${e(v.action)}</strong><p>${e(v.actor_name||'系统')} · ${e(dt(v.created_at))}</p>${v.change_id?`<button class="link small" data-open="${v.change_id}">${e(v.number)}</button>`:''}</div></article>`).join('')||'<p class="muted-note">暂无记录。</p>'}</div></section></div>`;
};
const previousRender=render;
render=function(){
  previousRender();
  if(!S.data)return;


  if(!S.detail&&S.view==='settings'){
    document.querySelectorAll('[name="template-物料"][value="finance"],[name="template-物料"][value="procurement"]').forEach(el=>{el.checked=true;el.disabled=true;});
    const form=document.querySelector('[data-form="compliance-retention"]');
    const update=()=>['years','procedure','schedule'].forEach(k=>form.elements[k].required=form.elements.state.value==='confirmed');
    update();form.elements.state.addEventListener('change',update);
  }
  if(S.detail){
    document.querySelector('.document-export').insertAdjacentHTML('beforeend','<a href="/api/changes/'+S.detail.change.id+'/ecn-form" target="_blank" rel="noopener">内部 ECR / ECN 表单</a>');
    if(!S.detail.compliance_required)document.querySelector('.document-header').insertAdjacentHTML('beforeend','<p class="legacy-note">历史修订沿用提交时流程；重新提交后应用新版制度检查。</p>');
  }
};
document.documentElement.dataset.theme='light';

const originalUploadModal=uploadModal;
uploadModal=function(document=false){
  originalUploadModal(document);
  if(document){
    const p=currentRecords('engineering_plans')[0];
    if(p)for(const k of ['name','old_version','new_version'])documentQuery(k).value=p[k];
  }
};
function documentQuery(name){return document.querySelector('#modal [name="'+name+'"]');}

'use strict';

const departmentPresentation=departmentsPage;
departmentsPage=function(){
  const template=document.createElement('template');
  template.innerHTML=departmentPresentation();
  const cards=template.content.querySelectorAll('.department-grid>.panel');
  const departmentIcons={sales:'users',engineering:'settings',procurement:'file',planning:'clock',production:'grid',quality:'shield',warehouse:'grid',finance:'trace',management:'shield',admin:'users'};
  Object.entries(S.meta.departments).forEach(([id,d],index)=>{
    const card=cards[index];if(!card)return;
    const permission=card.querySelector('.muted-note')?.textContent||'';
    const type=['management','admin'].includes(id)?'管理部门':'业务部门';
    card.className='department-profile';
    card.innerHTML=`<header><span class="dept-icon dept-${id}">${icon(departmentIcons[id])}</span><div><h2>${e(d.name)}</h2>${id===S.data.user.department?'<small>当前登录部门</small>':''}</div><span class="dept-kind">${type}</span></header>
    <section class="dept-mission"><h3>部门职责</h3><p>${e(d.mission)}</p></section>
    <section class="dept-permissions"><h3>本部门操作权限</h3><p>${e(permission)}</p><div class="permission-tags">${[...new Set(permission.match(/创建|修改|评估|审核|签核|执行|验证|结案|转交|配置|只读|追溯/g)||[])].map(word=>'<span>'+e(word)+'</span>').join('')}</div></section>
    <section class="dept-fields"><h3>评估必填内容</h3>${d.fields.length?'<ul>'+d.fields.map(name=>'<li><span>✓</span>'+e(name)+'</li>').join('')+'</ul>':'<p>该角色通过现有决策或审计页面履责。</p>'}</section>`;
  });
  const heading=template.content.querySelector('.page-heading');if(heading)heading.classList.add('departments-heading');
  return template.innerHTML;
};

let managementReview=null;
let managementReviewId=null;
async function loadManagementReview(){
  if(!['management','admin'].includes(S.data?.user.department)){managementReview=null;return;}
  const candidates=S.data.changes;
  if(!candidates.some(c=>c.id===Number(managementReviewId))){
    managementReviewId=candidates.find(c=>['management','ecn_review','assessing','returned','executing'].includes(c.status))?.id||candidates[0]?.id;
  }
  const selected=managementReviewId;
  const result=selected?await api('/api/changes/'+selected):null;
  if(selected===managementReviewId)managementReview=result;
}
function managementApprovalPanel(){
  if(!managementReview)return `<section class="panel"><div class="panel-head"><h2>部门审批与流转</h2></div><div class="panel-body"><p class="muted-note">${S.data.changes.length?'正在同步可查阅的变更单…':'暂无变更单，提交申请后可在此跟进审批。'}</p></div></section>`;
  const d=managementReview,c=d.change,revision=c.revision;
  const assessments=d.assessments.filter(a=>a.revision===revision);
  const records=d.events.slice(0,5);
  return `<section class="panel management-review"><div class="panel-head"><div><h2>部门审批与流转</h2><small>意见、办理人与任务状态来自当前修订</small></div><select id="management-case" aria-label="选择审批总览单据">${options(S.data.changes.map(x=>[x.id,x.number+' · '+x.title]),c.id)}</select></div>
  <div class="review-summary"><span>${e(c.number)} · R${revision}</span>${badge(c)}<button class="link" data-open="${c.id}" data-section="assessment">查看全部会签及办理 →</button></div>
  <div class="table-scroll"><table><thead><tr><th>部门</th><th>审核状态</th><th>办理人</th><th>审批意见</th><th>处理时间</th></tr></thead><tbody>
  ${parse(c.required_departments).map(dept=>{
    const vote=assessments.find(a=>a.department===dept),task=d.tasks.find(t=>t.revision===revision&&t.phase==='assessment'&&t.department===dept);
    const label=vote?{agree:'同意',reject:'否决',confirmed:'核实确认'}[vote.decision]:task?.status==='cancelled'?'本轮已停止':task?'待办理':'待前序部门';
    return `<tr><td>${e(deptName(dept))}</td><td><span class="badge ${vote?firmColor(vote.decision):''}">${label}</span></td><td>${e(userName(vote?.user_id||task?.assignee)||'待分配')}</td><td class="review-opinion">${e(vote?.opinion||'尚未提交意见')}</td><td>${vote?e(dt(vote.created_at)):'—'}</td></tr>`;
  }).join('')}</tbody></table></div><details class="review-events"><summary>流程变化与历史记录</summary>${records.map(r=>`<article><strong>${e(r.action)}</strong><span>${e(userName(r.actor_id)||'系统')} · R${r.revision} · ${dt(r.created_at)}</span><p>${e(r.detail)}</p></article>`).join('')}<button class="link" data-open="${c.id}" data-section="timeline">查看完整留痕</button></details></section>`;
}
function firmColor(decision){return decision==='reject'?'red':'green';}
const managerDashboard=dashboardPage;
dashboardPage=function(){
  const output=managerDashboard();
  if(S.data.user.department!=='management')return output;
  const template=document.createElement('template');template.innerHTML=output;
  template.content.querySelector('.enterprise-kpis')?.insertAdjacentHTML('afterend',managementApprovalPanel());
  return template.innerHTML;
};
const managerAudit=auditPage;
auditPage=function(){
  const template=document.createElement('template');template.innerHTML=managerAudit();
  const kpis=template.content.querySelector('.audit-kpis');
  if(kpis)kpis.insertAdjacentHTML('afterend',managementApprovalPanel());
  return template.innerHTML;
};

const syncState={running:false,last:0,error:false,paused:false};
function updateSyncLabel(){
  const label=document.querySelector('#collaboration-status');if(!label)return;
  label.textContent=syncState.error?'同步中断，稍后重试':syncState.paused?'编辑中，保留当前输入':syncState.last?'已同步 '+new Date(syncState.last).toLocaleTimeString('zh-CN',{hour12:false}):'正在连接同步';
  label.classList.toggle('sync-error',syncState.error);
}
const syncedRender=render;
render=function(){
  syncedRender();
  document.documentElement.dataset.theme='light';
  if(!S.data)return;
  document.querySelector('.top-actions')?.insertAdjacentHTML('afterbegin','<span id="collaboration-status" class="collaboration-status" role="status" aria-live="polite"></span>');
  updateSyncLabel();
};
function editingPage(){
  return Boolean(document.querySelector('#modal')?.open||S.submitting||S.busy||document.querySelector('.content form[data-live-dirty]')||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName));
}
async function syncWorkspace(){
  if(!S.data||document.hidden||syncState.running)return;
  syncState.paused=editingPage();
  if(syncState.paused){updateSyncLabel();return;}
  syncState.running=true;
  const identity=S.data.user.id,view=S.view,detailId=S.detail?.change.id,reviewId=managementReviewId;
  const previous=S.data.notifications.reduce((n,r)=>Math.max(n,r.id),0);
  try{
    const fresh=await api('/api/dashboard');
    const [detail,review,audit]=await Promise.all([
      detailId?api('/api/changes/'+detailId):null,
      ['management','admin'].includes(fresh.user.department)&&managementReviewId?api('/api/changes/'+managementReviewId):null,
      view==='audit'&&fresh.user.department==='admin'?api('/api/admin/audit?'+new URLSearchParams(S.auditFilter||{})):null
    ]);
    // Do not replace a page or form opened while a request was in flight.
    if(reviewId!==managementReviewId||identity!==S.data?.user.id||view!==S.view||detailId!==S.detail?.change.id||editingPage())return;
    if(fresh.user.id!==identity){location.reload();return;}
    const changed=JSON.stringify([S.data,S.detail,managementReview,S.auditData])!==JSON.stringify([fresh,detail||S.detail,review||managementReview,audit||S.auditData]);
    S.data=fresh;if(['management','admin'].includes(fresh.user.department)&&!managementReviewId)await loadManagementReview();if(detail)S.detail=detail;if(review)managementReview=review;if(audit)S.auditData=audit;
    if(view==='trace')await loadVersions();
    if(view!==S.view||detailId!==S.detail?.change.id||editingPage())return;
    const incoming=fresh.notifications.find(r=>r.id>previous);
    syncState.last=Date.now();syncState.error=false;syncState.paused=false;
    if(changed){
      const expanded=[...document.querySelectorAll('.content details')].map((item,index)=>item.open?index:-1).filter(index=>index>=0);
      render();
      const details=document.querySelectorAll('.content details');expanded.forEach(index=>{if(details[index])details[index].open=true;});
    }else updateSyncLabel();
    if(incoming)toast(incoming.message);
  }catch(error){
    syncState.error=true;
    if(error.status===401){S.data=null;loginPage();}
    else updateSyncLabel();
  }finally{syncState.running=false;}
}
document.addEventListener('input',ev=>{
  const form=ev.target.closest('.content form');if(form)form.dataset.liveDirty='true';
});
document.addEventListener('change',async ev=>{
  if(ev.target.id!=='management-case')return;
  managementReviewId=Number(ev.target.value);
  try{await loadManagementReview();if(['management','admin'].includes(S.data?.user.department))render();}
  catch(error){toast(error.message,true);}
});
window.addEventListener('focus',syncWorkspace);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncWorkspace();});
setInterval(syncWorkspace,5000);
setTimeout(async()=>{
  if(S.data){
    try{await loadManagementReview();syncState.last=Date.now();if(!editingPage())render();}catch{}
  }
},1200);



function toolDateRange(days){
  const end=new Date(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date())+'T12:00:00+08:00');
  const start=new Date(end);start.setDate(start.getDate()-days+1);
  const format=date=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(date);
  return {start:format(start),end:format(end)};
}
function workspaceTools(){
  const config={
    dashboard:['工作聚焦',[['desk:near','临期优先'],['desk:returned','退回整改'],['desk:all','全部单据']]],
    trace:['追溯工具',[['range:30','近30天'],['range:180','近半年'],['range:365','近一年'],['trace-reset','重置条件']]],
    audit:['审计工具',[['audit-rejected','否决相关留痕'],['focus:audit','筛选定位'],['audit-reset','重置条件']]],
    changes:['台账工具',[['focus:search','搜索定位'],['returned','只看退回'],['changes-reset','清除筛选']]],
    departments:['职责速览',[['my-department','定位本部门'],['expand-rules','展开处理规则']]],
    tasks:['待办工具',[['first-task','打开最早到期待办']]],
    inbox:['文件工具',[]],
    settings:['配置工具',[['focus:plant','定位工厂规则'],['focus:retention','定位保存策略']]],
    inventory:['接入工具',[['focus:feed','定位导入内容']]],
    notifications:['消息工具',[]]
  };
  const [label,items]=S.detail?['单据工具',[['detail:smart','核对风险依据'],['detail:timeline','查看办理留痕']]]:config[S.view]||['页面工具',[]];
  const active=key=>{
    if(key.startsWith('desk:'))return key==='desk:'+(S.deskScope||'all');
    if(key.startsWith('range:')){const range=toolDateRange(Number(key.split(':')[1]));return S.versionQuery?.start===range.start&&S.versionQuery?.end===range.end;}
    return key==='audit-rejected'&&S.auditFilter?.q==='部门否决'||key==='returned'&&S.status==='returned';
  };
  return '<section class="workspace-tools" aria-label="当前页面快捷操作"><div class="tools-label">'+icon('settings')+'<span>'+label+'</span></div><div class="tools-actions">'+items.map(([key,text])=>'<button type="button" data-work-tool="'+key+'"'+(key.startsWith('desk:')||key.startsWith('range:')||['audit-rejected','returned'].includes(key)?' aria-pressed="'+Boolean(active(key))+'"':'')+'>'+e(text)+'</button>').join('')+'</div><button type="button" class="tools-refresh" data-work-tool="refresh" title="刷新当前页面数据；保留已提交的查询条件">'+icon('trace')+'<span>刷新数据</span></button></section>';
}
const toolsRender=render;
render=function(){
  toolsRender();
  if(S.data)document.querySelector('.topbar')?.insertAdjacentHTML('afterend',workspaceTools());
};
function toolFormValues(type,fallback){
  const form=document.querySelector('form[data-form="'+type+'"]');
  return form?Object.fromEntries(new FormData(form).entries()):{...fallback};
}
function focusWorkTarget(selector){
  const target=document.querySelector(selector);if(!target)return;
  target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});
  (target.querySelector('input,textarea,select')||target).focus({preventScroll:true});
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-work-tool]');if(!button||!S.data||S.busy||S.submitting)return;
  const action=button.dataset.workTool;
  if(action==='refresh'&&editingPage()){toast('请先提交查询或保存当前填写内容，再刷新数据');return;}
  S.busy=true;button.disabled=true;
  try{
    if(action==='refresh'){
      await refresh();syncState.last=Date.now();syncState.error=false;updateSyncLabel();toast('当前页面数据已更新');return;
    }
    if(action.startsWith('range:')||action==='trace-reset'){
      const query=action==='trace-reset'?{}:toolFormValues('versions',S.versionQuery||{});
      if(action.startsWith('range:')){
        Object.assign(query,toolDateRange(Number(action.split(':')[1])),{days:'all'});
        query.q=(query.q||'').replace(/近半年|近一年|近一个月/g,'');
      }
      S.versionQuery=query;await loadVersions();render();return;
    }
    if(action==='audit-rejected'||action==='audit-reset'){
      S.auditFilter=action==='audit-reset'?{}:{...toolFormValues('audit',S.auditFilter||{}),q:'部门否决',offset:0};
      await fetchAudit();render();return;
    }
    if(action.startsWith('desk:')){S.deskScope=action.split(':')[1];render();return;}
    if(action==='returned'||action==='changes-reset'){S.status=action==='returned'?'returned':'';if(action==='changes-reset')S.search='';render();return;}
    if(action.startsWith('detail:')){S.tab=action.split(':')[1];render();return;}
    if(action.startsWith('focus:')){
      const selectors={audit:'form[data-form="audit"]',search:'#list-search',plant:'form[data-form="plant"]',retention:'form[data-form="compliance-retention"]',feed:'#feed-body'};
      focusWorkTarget(selectors[action.split(':')[1]]);return;
    }
    if(action==='my-department'){
      const cards=[...document.querySelectorAll('.department-profile')];
      const card=cards.find(item=>item.querySelector('h2')?.textContent===deptName(S.data.user.department));
      if(card){card.tabIndex=-1;card.scrollIntoView({block:'center',behavior:'smooth'});card.focus({preventScroll:true});}return;
    }
    if(action==='expand-rules'){
      const rules=document.querySelectorAll('.content details.issue');rules.forEach(item=>item.open=true);
      if(rules[0])rules[0].scrollIntoView({behavior:'smooth',block:'center'});return;
    }
    if(action==='first-task'){
      const first=S.data.tasks[0];
      if(first)await openChange(first.change_id);else toast('当前没有待办任务');return;
    }
  }catch(error){toast(error.message,true);}
  finally{S.busy=false;if(button.isConnected)button.disabled=false;}
});


function chainTable(head,rows){
  return '<div class="table-scroll"><table class="chain-table"><thead><tr>'+head.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(value=>'<td>'+value+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function planningImpactTab(){
  const c=S.detail.change,x=S.detail.chain||{},bundle=x.dataset?.body,role=S.data.user.department;
  const importing=['planning','management'].includes(role)&&!['returned','closed'].includes(c.status);
  const previewing=['planning','engineering','management'].includes(role)&&bundle&&!['returned','closed'].includes(c.status);
  const editing=role==='planning'&&c.status==='executing'&&myTask('execution')?.status==='acknowledged';
  const result=x.latest_plan?.result||x.analysis,active=x.active_plan,latest=x.latest_plan;
  const name=id=>bundle?.parts.find(r=>r.id===id)?.name||id;
  const amount=value=>Number(value).toLocaleString('zh-CN',{maximumFractionDigits:3});
  let html='<section class="chain-intro"><div><span class="eyebrow">CHANGE IMPACT & PLANNING</span><h3>从变更料号到客户交付</h3><p>追踪物料传导、核对齐套、比较工单重排。模拟与执行分开，确认和回退均保留办理记录。</p></div>'+(importing?'<button data-chain="import">导入 BOM / 供需快照</button>':'')+'</section>';
  if(!bundle)return html+'<div class="chain-empty"><strong>尚未接入本修订的链路数据</strong><p>由计划或管理层导入变更前后 BOM、供应商、库存、在制、采购在途、工单与产线数据。导入对话框提供明确标记的合成示例。</p><p>输入完整后生成实际影响清单与排程对比；此处不会自动推断企业真实 BOM 或产能。</p></div>';
  const imp=result.impact,kit=result.kitting;
  html+='<div class="chain-source"><span class="badge '+(bundle.demo?'amber':'blue')+'">'+(bundle.demo?'合成演示数据':'人工导入快照')+'</span><span>数据 V'+x.dataset.version+' · 排程版本 '+x.state_version+' · 基准日 '+e(bundle.as_of)+'</span><p>'+e(bundle.source)+'</p></div>';
  html+='<div class="chain-kpis">'+[
    ['影响工单',imp.work_orders.length+' 张','关联 '+new Set(imp.paths.map(p=>p.batch)).size+' 个交付批次'],
    ['当前齐套工单',kit.complete+' / '+kit.total,kit.rate+'% · 按完全齐套工单数计算'],
    ['延期订单',result.before_metrics.delayed_orders+' → '+result.after_metrics.delayed_orders,'建议中另有 '+result.blocked.length+' 张阻塞工单'],
    ['换线费用',amount(result.before_metrics.setup_cost)+' → '+amount(result.after_metrics.setup_cost),'CNY · 工时 × 产线小时成本']
  ].map(([title,value,note])=>'<div><span>'+title+'</span><strong>'+value+'</strong><small>'+note+'</small></div>').join('')+'</div>';
  html+='<section class="chain-section"><h3>01　上下游影响与传导路径</h3><p class="muted-note">依据变更前后 BOM 的父子关系反向查找使用范围；每条路径保留版本依据。</p><div class="chain-suppliers">'+imp.suppliers.map(s=>'<article><strong>'+e(s.name)+'</strong><p>供应周期 '+s.lead_days+' 天 · '+e(s.affected_parts.map(name).join('、'))+'</p></article>').join('')+'</div>';
  html+=chainTable(['采购单','供应商 / 物料','在途量','预计到货 / 状态'],imp.purchase_orders.map(p=>[e(p.id),e(p.supplier)+'<small>'+e(name(p.part))+'</small>',amount(p.quantity)+' '+e(p.unit),e(p.eta)+'<small>'+e(p.state)+'</small>']));
  html+=chainTable(['传导路径','BOM 依据','工单 / 客户订单','客户交付批次'],imp.paths.map(p=>['<div class="chain-path">'+p.parts.map(id=>'<span>'+e(name(id))+'</span>').join('<i>→</i>')+'</div>',p.edges.map(edge=>e((edge.phase==='before'?'变更前':'变更后')+' '+edge.version)).join(' → '),e(p.work_order)+'<small>'+e(p.order)+'</small>',e(p.customer)+'<small>'+e(p.batch)+' · '+e(p.due_date)+'</small>']))+'</section>';
  html+='<section class="chain-section"><h3>02　物料齐套与缺料预警</h3><p class="muted-note">库存、在制、在途按来源逐笔分配，不重复占用；半成品覆盖后仅展开剩余原料。预计供给不计入当前齐套。</p>';
  html+=kit.warnings.map(w=>'<p class="chain-warning">'+e(w)+'</p>').join('');
  html+=kit.jobs.map(j=>'<details class="chain-job" open><summary><strong>'+e(j.id)+'</strong><span>'+amount(j.quantity)+' '+e(j.unit)+' · 当前可支持 '+amount(j.current_supported)+' '+e(j.unit)+'</span><b>'+j.kit_rate+'%</b></summary><p>预计齐套：'+e(j.ready_date||'补料日期未明确，暂不能排出完整方案')+'</p>'+chainTable(['物料 / 单位','本单净需求','当前分配','含预计供给','当前缺口','分配依据'],j.lines.map(r=>[e(r.name)+'<small>'+e(r.part)+' / '+e(r.unit)+'</small>',amount(r.required),amount(r.current),amount(r.projected),'<span class="'+(r.shortage_now?'attention':'')+'">'+amount(r.shortage_now)+'</span>',r.allocations.map(a=>e(a.source+' '+a.id)+'<small>'+amount(a.quantity)+' · '+e(a.ready)+(a.current?' 可用':' 预测')+'</small>').join('')||'无可分配供给']))+j.suggestions.map(s=>'<p class="chain-suggestion"><b>'+e(s.type)+'建议</b> '+e(name(s.part))+' → '+e(s.candidate)+' · '+amount(s.quantity)+'<br><small>'+e(s.basis)+'；'+e(s.requires)+'。建议尚未计入齐套。</small></p>').join('')+'</details>').join('')+'</section>';
  html+='<section class="chain-section"><h3>03　工单重排与人工决策</h3><p class="muted-note">先比较，再确认。锁定工单保持不动；缺少可靠补料日期时，不自动编造交期。当前只更新本系统的执行排程，未写入企业 MES。</p>';
  if(previewing)html+='<form data-form="chain-preview"><input type="hidden" name="expected_schedule_version" value="'+x.state_version+'"><div class="form-grid">'+field('priority','人工优先序（工单号用逗号隔开；留空按交期）',(latest?.params.priority||[]).join(', ')).replace(' required','')+field('line_overrides','指定产线（JSON，可留空）',JSON.stringify(latest?.params.line_overrides||{})).replace(' required','')+'</div><div class="form-error" role="alert"></div><div class="form-actions"><button class="primary" type="submit">计算重排方案</button><small>生成建议，不自动替换执行排程</small></div></form>';
  html+='<div class="chain-plan-status"><div><strong>当前执行排程：'+(active?'方案 #'+active.id:'原排程')+'</strong><p>'+e(active?'计划确认人 '+userName(active.confirmed_by)+' · '+dt(active.confirmed_at):'原排程当前有效；历史方案与回退记录见下方留痕')+'</p></div>'+(editing&&active?'<button data-chain="rollback" data-plan="'+active.id+'">回退至原排程</button>':'')+'</div>';
  if(latest)html+='<p class="muted-note">对比方案 #'+latest.id+' · '+e({draft:'建议待人工复核',applied:'已确认执行',reverted:'已回退'}[latest.status]||latest.status)+' · '+e(userName(latest.created_by))+' · '+e(dt(latest.created_at))+'</p>';
  if(result.blocked.length)html+='<div class="chain-warning">'+result.blocked.map(r=>e(r.id+'：'+r.reason)).join('<br>')+'<p>存在阻塞，禁止确认部分排程。</p></div>';
  const after=new Map(result.after.map(r=>[r.id,r]));
  html+=chainTable(['工单 / 交期','原产线 / 完成时间','建议产线 / 完成时间','换线费用（CNY）'],result.before.map(old=>{const proposed=after.get(old.id),job=bundle.work_orders.find(j=>j.id===old.id);return [e(old.id)+'<small>'+e(job.due_date)+' · '+(job.bom_phase==='before'?'沿用变更前BOM':'采用变更后BOM')+(old.locked?' · 已锁定':'')+'</small>',e(old.line)+'<small>'+e(dt(old.end))+'</small>',proposed?e(proposed.line)+'<small>'+e(dt(proposed.end))+'</small>':'<span class="attention">阻塞，未排出</span>',amount(old.setup_cost)+' → '+(proposed?amount(proposed.setup_cost):'—')];}));
  html+='<p class="muted-note">产线占用对比窗口：'+result.window.start+' 至 '+result.window.end+'，两方案使用相同容量分母。</p>'+chainTable(['产线','原占用 / 可用工时','建议占用 / 可用工时','利用率变化'],result.before_metrics.lines.map((line,i)=>{const next=result.after_metrics.lines[i];return [e(line.id),line.busy_hours+' / '+line.capacity_hours,next.busy_hours+' / '+next.capacity_hours,line.utilization+'% → '+next.utilization+'%'];}));
  if(editing&&latest?.status==='draft'&&!active)html+='<div class="form-actions"><button class="primary" data-chain="apply" data-plan="'+latest.id+'" '+(result.blocked.length?'disabled':'')+'>人工复核并采用方案</button></div>';
  else if(latest?.status==='draft')html+='<p class="muted-note">由本单计划执行待办的办理人在 ECN 发布并签收后确认方案。</p>';
  html+='</section><details class="chain-method"><summary>查看算法、输入快照与重排留痕</summary><p>引擎 '+e(result.engine)+' · 确定性规则，不调用外部模型。</p><ol>'+x.rules.map(r=>'<li>'+e(r)+'</li>').join('')+'</ol>'+chainTable(['方案','状态','确认 / 回退人','处理依据'],x.plans.map(p=>['#'+p.id,e({draft:'待复核',applied:'执行中',reverted:'已回退'}[p.status]||p.status),e(userName(p.reverted_by||p.confirmed_by||p.created_by)),e(p.revert_reason||p.comment||'仅模拟')]))+'<p>输入哈希 '+e(latest?.input_hash||'尚未保存方案')+'</p><pre class="audit-snapshot">'+e(JSON.stringify(bundle,null,2))+'</pre></details>';
  return html;
}
document.addEventListener('click',async ev=>{
  const button=ev.target.closest('[data-chain]');if(!button||S.busy)return;
  const x=S.detail.chain,action=button.dataset.chain;
  if(action==='example'){
    try{const sample=await api('/api/changes/'+S.detail.change.id+'/chain-example');const input=document.querySelector('#chain-bundle');if(input)input.value=JSON.stringify(sample,null,2);}catch(err){toast(err.message,true);}return;
  }
  const hidden='<input type="hidden" name="expected_schedule_version" value="'+(x?.state_version||0)+'">';
  if(action==='import')modal('导入 BOM 与供需链路快照','<p>快照将按当前修订留痕；历史输入不覆盖。计划或管理层对导入数据负责。</p><button type="button" data-chain="example">填入合成演示数据</button><div class="field full"><label for="chain-bundle">集成数据 JSON</label><textarea name="bundle" id="chain-bundle" rows="15" required></textarea><label for="chain-file">或读取 JSON 文件</label><input id="chain-file" type="file" accept=".json,application/json"></div>'+hidden,'chain-import','校验并保存快照');
  if(action==='apply'||action==='rollback'){
    const review=action==='apply'?'<label class="checkbox-row"><input name="reviewed" type="checkbox" required>已复核 BOM、缺料、锁定工单、产线能力及交期风险；预计到货仍需到货与质量确认。</label>':'<p>恢复本快照的原排程；原重排方案、确认记录与回退原因继续保存。</p>';
    modal(action==='apply'?'人工确认执行排程':'回退执行排程',hidden+'<input type="hidden" name="plan_id" value="'+Number(button.dataset.plan)+'">'+review+field('comment',action==='apply'?'确认依据与风险处置':'回退原因与通知依据','','textarea'),'chain-'+action,action==='apply'?'确认采用':'确认回退');
  }
});
document.addEventListener('change',async ev=>{
  if(ev.target.id!=='chain-file')return;
  const file=ev.target.files[0];if(!file)return;
  try{if(file.size>600000)throw Error('链路文件不能超过600KB');const input=document.querySelector('#chain-bundle');const value=await file.text();if(input?.isConnected)input.value=value;}catch(err){toast(err.message,true);}
});
document.addEventListener('submit',async ev=>{
  const form=ev.target.closest('[data-form]');if(!form?.dataset.form.startsWith('chain-'))return;
  ev.preventDefault();ev.stopImmediatePropagation();if(S.submitting)return;S.submitting=true;
  const button=ev.submitter,error=form.querySelector('.form-error');if(button)button.disabled=true;
  try{
    const data=Object.fromEntries(new FormData(form)),type=form.dataset.form.slice(6);
    data.expected_schedule_version=Number(data.expected_schedule_version);
    let action;
    if(type==='import'){action='chain-data';data.bundle=JSON.parse(data.bundle);}
    if(type==='preview'){action='schedule-preview';data.priority=data.priority.split(/[,，、]/).map(v=>v.trim()).filter(Boolean);data.line_overrides=JSON.parse(data.line_overrides||'{}');}
    if(type==='apply'||type==='rollback'){action=type==='apply'?'schedule-apply':'schedule-rollback';data.plan_id=Number(data.plan_id);data.reviewed=data.reviewed==='on';}
    await api('/api/changes/'+S.detail.change.id+'/'+action,data);
    if(document.querySelector('#modal').contains(form))document.querySelector('#modal').close();
    await refresh();toast(type==='preview'?'重排建议已生成，等待人工复核':'已保存并记录处理留痕');
  }catch(err){if(error)error.textContent=err.message;else toast(err.message,true);}
  finally{S.submitting=false;if(button?.isConnected)button.disabled=false;}
},true);


const aiPending=['submitting','queued','running','connection_lost','waiting','submission_unknown'];
const aiStateNames={submitting:'正在提交',queued:'已排队',running:'专家处理中',connection_lost:'连接暂断，保留原任务',waiting:'查询超时，可恢复',submission_unknown:'提交状态待人工核对',completed:'咨询已返回',failed:'调用失败'};
function lanAiHistory(ai){
  const records=ai.consultations||[],user=S.data.user;
  if(!records.length)return '<div class="ai-empty">尚无咨询记录。结果将标明专家、证据、数据缺失和来源，不代替部门签核。</div>';
  return records.map((r,index)=>{
    const result=r.result,a=result?.answer,canReference=r.user_id===user.id&&r.revision===S.detail.change.revision&&r.status==='completed'&&myTask('assessment');
    const boundary=a?'<div class="ai-boundaries"><strong>数据边界与缺失提示</strong><ul>'+a.notices.map(v=>'<li>'+e(v)+'</li>').join('')+result.warnings.map(v=>'<li class="attention">'+e(v)+'</li>').join('')+'</ul></div>':'';
    const content=a?'<span class="badge blue">'+e({conditionally_feasible:'有条件继续讨论（非批准）',insufficient_information:'信息不足，待核实',needs_revision:'建议先修正方案',out_of_scope:'超出咨询范围'}[a.preliminary_status])+'</span><p class="ai-answer">'+e(a.summary)+'</p>'+[['初步依据',a.reasons],['风险提示',a.risks],['下一步需确认',a.next_questions],['部门待核实问题',a.department_questions]].filter(([,v])=>v.length).map(([label,items])=>'<h4>'+label+'</h4><ul>'+items.map(v=>'<li>'+e(v)+'</li>').join('')+'</ul>').join('')+boundary+
      '<h4>检索证据与引用情况</h4>'+(result.evidence.length?result.evidence.map(item=>'<article class="ai-evidence"><strong>'+e(item.id)+' · '+e(item.title||'证据')+'</strong><span class="badge '+(item.is_synthetic?'amber':'')+'">'+(item.kind==='derived_guidance'?'衍生建议':item.is_synthetic?'合成示例':'资料引用（待核对）')+'</span><small>'+((a.evidence_ids||[]).includes(item.id)?'最终回答引用':'检索候选，最终回答未引用')+'</small><p>'+e(item.text||'')+'</p><small>'+e((item.source_refs||[]).map(source=>(source.filename||source.source_id||'')+' · 第'+(source.page??'未标注')+'页 · '+(source.section||'')).join('；'))+'</small></article>').join(''):'<p class="muted-note">服务未返回可核对的证据，需人工补充依据。</p>')+
      '<details class="ai-experts"><summary>专家报告与完整回复</summary>'+Object.entries(result.expert_reports).map(([name,report])=>'<h4>'+e({knowledge:'企业知识专家',history:'历史变更专家',feasibility:'可行性初评专家'}[name]||name)+'</h4><pre class="audit-snapshot">'+e(JSON.stringify(report,null,2))+'</pre>').join('')+'<pre class="ai-reply">'+e(result.reply||'未提供完整回复')+'</pre></details>':'';
    const recent=(Array.isArray(r.progress)?r.progress:[]).slice(-5);
    const progress=!result&&recent.length?'<ol class="ai-progress">'+recent.map(item=>'<li>'+e(item.event||'处理事件')+(item.expert?' · '+e(item.expert):'')+(item.reason?'<p>'+e(item.reason)+'</p>':'')+'</li>').join('')+'</ol>':'';
    const resume=r.user_id===user.id&&['waiting','connection_lost'].includes(r.status)?'<button type="button" data-ai-resume="'+r.id+'">恢复查询原任务</button>':'';
    const resolve=r.user_id===user.id&&r.status==='submission_unknown'?'<button type="button" data-ai-resolve="'+r.id+'">人工核对提交状态</button>':'';
    return '<details class="ai-run" data-ai-record="'+r.id+'" '+(index===0?'open':'')+'><summary><strong>咨询 #'+r.id+' · R'+r.revision+'</strong><span class="badge '+(r.status==='completed'?'green':r.status==='failed'?'red':'amber')+'">'+e(aiStateNames[r.status]||r.status)+'</span><small>'+e(userName(r.user_id))+' · '+e(dt(r.created_at))+'</small></summary><p class="ai-question">'+e(r.question)+'</p>'+(r.error?'<p class="ai-error">'+e(r.error)+'</p>':'')+progress+content+resume+resolve+
      (canReference?'<div class="form-actions"><button type="button" data-ai-reference="'+r.id+'">引用摘要至我的评估意见（可编辑）</button><small>部门事实、结论及复核仍由你填写</small></div>':'')+
      '<details class="ai-audit"><summary>请求快照、模型版本与工具轨迹</summary><p>可审计的是输入、返回内容、引用和工具执行记录；不是模型内部推理。</p><pre class="audit-snapshot">'+e(JSON.stringify({destination:r.endpoint,request:r.request_payload,input:r.snapshot,audit:r.audit,progress:r.progress,usage:result?.usage,trace:result?.trace,answer_evidence_ids:a?.evidence_ids,data_mode:result?.data_mode},null,2))+'</pre></details></details>';
  }).join('')+'<p class="muted-note">显示当前权限范围内最近12条咨询；历史记录保留在数据库及处理留痕中。</p>';
}
function lanAiPanel(){
  const ai=S.detail.ai||{status:{},consultations:[]},status=ai.status,records=ai.consultations||[],uid=S.data.user.id;
  const pending=records.some(r=>r.user_id===uid&&r.revision===S.detail.change.revision&&agentIsPending(r));
  const previous=records.find(r=>r.user_id===uid&&r.revision===S.detail.change.revision&&r.status==='completed'&&r.has_session);
  const label=!status.configured?'未配置':status.last_check?.reachable?'接口可达':'已配置，待检测';
  return '<section class="lan-ai-panel"><header><div><span class="eyebrow">LAN AI CONSULTATION</span><h3>局域网 AI · 初步咨询</h3><p>'+e(status.provider||'队友局域网服务')+' · '+e(status.expected_model||'模型待确认')+'</p></div><span class="badge '+(status.configured?'blue':'amber')+'">'+label+'</span></header><p class="ai-scope-note">专家咨询与本地规则分别展示。AI 不会自动审批、修改库存或执行排程；资料、合成示例及未知信息会保留各自标识。</p>'+
    (S.data.user.department!=='admin'?'<form data-form="lan-ai"><div class="field"><label for="lan-ai-question">你希望先确认什么？</label><textarea id="lan-ai-question" name="question" rows="3" maxlength="1800" required placeholder="例如：这次材料变更需要工程、采购和品质先核对哪些风险？"></textarea></div><div class="ai-options"><label><input type="checkbox" name="share_snapshot" checked>携带本单摘要（料号、前后内容、交期和存量；不读取附件及人员字段，发送前可预览自由文本）</label><label><input type="checkbox" name="previous_id" value="'+(previous?.id||'')+'" '+(previous?'':'disabled')+'>继续本人本单、本修订的上一轮会话</label></div><div class="form-error" role="alert"></div><div class="form-actions"><button type="submit" class="primary" '+(!status.configured||pending?'disabled':'')+'>'+(pending?'咨询处理中':'发送给局域网 AI')+'</button><button type="button" data-ai-preview>预览发送内容</button><small>本地模型可能处理数分钟，可稍后回来查看。</small></div><details id="ai-request-preview" hidden><summary>本次将发送到队友服务的内容</summary><pre class="audit-snapshot"></pre></details></form>':'<p class="muted-note">管理员只读查看请求、进度、证据和结果。</p>')+
    '<div id="lan-ai-history">'+lanAiHistory(ai)+'</div></section>';
}
const smartWithLocalRules=smartTab;
smartTab=function(){return lanAiPanel()+smartWithLocalRules();};
const auditWithLocalEngine=adviceAudit;
adviceAudit=function(audit){
  if(audit?.origin!=='external')return auditWithLocalEngine(audit);
  return '<details class="issue"><summary>查看外部AI咨询来源与请求依据</summary><p>咨询 #'+e(audit.consultation_id)+' · '+e(audit.provider)+' · '+e(audit.version)+'</p><p>'+e(audit.authority)+'</p><pre class="audit-snapshot">'+e(JSON.stringify(audit,null,2))+'</pre></details>';
};
const aiConnectionSettings=settingsPage;
settingsPage=function(){
  return aiConnectionSettings()+'<section class="panel"><div class="panel-head"><h2>局域网 AI 连接</h2><button type="button" data-ai-check>检测连接</button></div><div class="panel-body"><p>服务地址与访问令牌由本机服务端配置，令牌不在网页显示。进入单据“评估助手”使用咨询。</p><div id="ai-connection-result" class="muted-note">检测只确认HTTP服务和认证，真实推理以咨询结果为准。</div></div></section>';
};
document.addEventListener('submit',async event=>{
  const form=event.target.closest('form[data-form="lan-ai"]');if(!form)return;
  event.preventDefault();event.stopImmediatePropagation();if(S.submitting)return;
  S.submitting=true;const button=event.submitter,error=form.querySelector('.form-error');if(button)button.disabled=true;
  try{
    const f=new FormData(form),data={question:f.get('question'),share_snapshot:f.get('share_snapshot')==='on'};
    if(f.get('previous_id'))data.previous_id=Number(f.get('previous_id'));
    await api('/api/changes/'+S.detail.change.id+'/ai-consult',data);
    await refresh();toast('已提交咨询，任务将在后台执行；不会自动审批');
  }catch(err){error.textContent=err.message;}
  finally{S.submitting=false;if(button?.isConnected)button.disabled=false;}
},true);
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-ai-preview],[data-ai-reference],[data-ai-resume],[data-ai-resolve],[data-ai-check]');
  if(!button||S.busy)return;S.busy=true;button.disabled=true;
  try{
    if(button.hasAttribute('data-ai-check')){
      const result=await api('/api/ai/connection-check',{});
      document.querySelector('#ai-connection-result').textContent=result.reachable?'接口认证通过 · '+result.model+'。HTTP存活正常，模型推理仍需咨询验证。':result.error||'连接未通过';return;
    }
    const cid=S.detail.change.id;
    if(button.hasAttribute('data-ai-preview')){
      const f=new FormData(button.closest('form')),question=String(f.get('question')||'').trim();if(!question)throw Error('先填写咨询问题');
      const preview=await api('/api/changes/'+cid+'/ai-preview',{question,share_snapshot:f.get('share_snapshot')==='on'});
      const box=document.querySelector('#ai-request-preview');box.hidden=false;box.open=true;box.querySelector('pre').textContent=JSON.stringify(preview,null,2);return;
    }
    if(button.dataset.aiReference){
      assessModal();const reply=await api('/api/changes/'+cid+'/ai-reference',{consultation_id:Number(button.dataset.aiReference)});
      S.adviceId=reply.id;document.querySelector('#modal [name="opinion"]').value=reply.opinion;
      toast('已引用摘要，请补充本部门事实、修改意见并人工复核');return;
    }
    if(button.dataset.aiResume){await api('/api/changes/'+cid+'/ai-resume',{consultation_id:Number(button.dataset.aiResume)});await refresh();return;}
    if(button.dataset.aiResolve){
      modal('核对AI提交状态','<input type="hidden" name="consultation_id" value="'+Number(button.dataset.aiResolve)+'"><label class="checkbox-row"><input type="checkbox" name="confirmed" required>已向队友确认上次任务未受理或已结束</label>'+field('reason','核对方式与结果','','textarea'),'ai-resolve-state','记录核对结果');return;
    }
  }catch(err){toast(err.message,true);}
  finally{S.busy=false;if(button.isConnected)button.disabled=false;}
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('form[data-form="ai-resolve-state"]');if(!form)return;
  event.preventDefault();event.stopImmediatePropagation();if(S.submitting)return;S.submitting=true;
  try{
    const f=new FormData(form);
    await api('/api/changes/'+S.detail.change.id+'/ai-resolve-uncertain',{consultation_id:Number(f.get('consultation_id')),confirmed:f.get('confirmed')==='on',reason:f.get('reason')});
    document.querySelector('#modal').close();await refresh();
  }catch(err){form.querySelector('.form-error').textContent=err.message;}
  finally{S.submitting=false;}
},true);
let aiPolling=false;
async function pollLanAi(){
  if(aiPolling||document.hidden||!S.detail||S.tab!=='smart'||!document.querySelector('#lan-ai-history'))return;
  const records=S.detail.ai?.consultations||[];if(!records.some(r=>['submitting','queued','running','connection_lost'].includes(r.status)))return;
  aiPolling=true;const id=S.detail.change.id,uid=S.data.user.id;
  try{
    const fresh=await api('/api/changes/'+id+'/ai-consultations');
    if(S.detail?.change.id!==id||S.data?.user.id!==uid)return;
    S.detail.ai=fresh;
    const area=document.querySelector('#lan-ai-history');
    if(area){
      const expanded=[...area.querySelectorAll('details.ai-run[open]')].map(n=>n.dataset.aiRecord);
      area.innerHTML=lanAiHistory(fresh);area.querySelectorAll('details.ai-run').forEach(n=>n.open=expanded.includes(n.dataset.aiRecord));
    }
    const form=document.querySelector('form[data-form="lan-ai"]');
    if(form){
      const mine=fresh.consultations.filter(r=>r.user_id===uid&&r.revision===S.detail.change.revision);
      form.querySelector('[type="submit"]').disabled=!fresh.status.configured||mine.some(r=>agentIsPending(r));
      form.querySelector('[type="submit"]').textContent=mine.some(r=>agentIsPending(r))?'咨询处理中':'发送给局域网 AI';
      const previous=mine.find(r=>r.status==='completed'&&r.has_session),checkbox=form.querySelector('[name="previous_id"]');
      checkbox.disabled=!previous;checkbox.value=previous?.id||'';
    }
  }catch{}finally{aiPolling=false;}
}
setInterval(pollLanAi,3000);

/* Global department Agent. Mounted outside #app so workflow refreshes preserve drafts. */
const AG={uid:null,open:false,tab:'chat',boot:null,history:[],knowledge:[],context:null,question:'',caseId:'',factory:'',product:'',quantity:'',unit:'',error:'',busy:false,edit:null,serial:0};
function agentNode(){return document.querySelector('#department-agent');}
function agentMount(){
  if(!document.body||typeof document.createElement!=='function')return;
  const uid=S.data?.user?.id;
  if(!uid){agentNode()?.remove();AG.uid=null;AG.boot=null;AG.open=false;return;}
  if(AG.uid!==uid){
    Object.assign(AG,{uid,open:false,boot:null,history:[],knowledge:[],context:null,question:'',caseId:'',factory:'',product:'',quantity:'',unit:'',error:'',edit:null,kbDraft:null,kbFile:null,kbDirty:false});
    AG.serial++;
  }
  if(!agentNode()){const node=document.createElement('div');node.id='department-agent';document.body.append(node);}
  if(!AG.open)agentPaint();
}
const renderBeforeAgent=render;
render=function(){renderBeforeAgent();agentMount();};
const loginBeforeAgent=loginPage;
loginPage=function(){loginBeforeAgent();agentMount();};
function agentParams(question=AG.question){
  return {question,change_id:AG.caseId?Number(AG.caseId):null,factory:AG.factory,product:AG.product,quantity:AG.quantity,unit:AG.unit};
}
async function agentLoad(open=true){
  const uid=S.data?.user?.id;if(!uid)return;const serial=++AG.serial;
  const [boot,history,kb]=await Promise.all([api('/api/agent/bootstrap'),api('/api/agent/history'),api('/api/agent/knowledge')]);
  if(serial!==AG.serial||uid!==S.data?.user?.id)return;
  AG.boot=boot;AG.history=history.items;AG.knowledge=kb.items;AG.error='';
  if(!AG.factory)AG.factory=boot.factories[0]||'';
  if(!AG.product&&S.detail&&boot.cases.some(c=>c.id===S.detail.change.id)){
    const c=S.detail.change;AG.caseId=String(c.id);AG.factory=c.factory;AG.product=c.product;
  }
  AG.open=open;agentPaint();
}
function agentIsPending(r){return aiPending.includes(r.task_state||r.status);}
function agentStatus(status){return ({...aiStateNames,restricted:'权限变化，内容已隐藏'})[status]||status;}
function agentToolTrace(ctx){
  return '<div class="agent-tool-list">'+ctx.tools.map(t=>'<div><span class="agent-dot '+(['available','snapshot','demo','partial'].includes(t.status)?'ok':'')+'"></span><strong>'+e(t.source)+'</strong><span>'+e({available:'已查询',snapshot:'导入快照',demo:'演示快照',partial:'待核实',unknown:'缺少数据',not_configured:'未配置'}[t.status]||t.status)+' · '+t.records+' 条</span><small>'+e(t.note)+'</small></div>').join('')+'</div>';
}
function agentContextHtml(ctx){
  const f=ctx.facts,kit=f.negotiation_check;
  const rows=f.inventory?.lines||[],exportKit=f.export_kitting;
  return '<div class="agent-section-title"><h3>授权数据核查</h3><small>'+e(dt(ctx.queried_at))+' · '+e(ctx.actor_label)+'</small></div>'+
    (f.source_demo?'<p class="agent-warning">合成演示数据：仅用于验证流程，不能作为企业库存与交期承诺。</p>':'')+
    (kit?'<div class="agent-kpis"><div><small>新增需求</small><strong>'+e(kit.quantity)+' '+e(kit.unit)+'</strong></div><div><small>当前可支持</small><strong>'+e(kit.current_supported)+' '+e(kit.unit)+'</strong></div><div><small>当前齐套率</small><strong>'+e(kit.kit_rate)+'%</strong></div></div><p>'+e(kit.basis)+'</p><p>预计齐套日期：<b>'+e(kit.ready_date||'数据不足，无法确认')+'</b></p>'+
      (kit.shortages.length?'<ul>'+kit.shortages.map(s=>'<li>缺料 '+e(s.part)+'：'+e(s.shortage)+' '+e(s.unit)+'</li>').join('')+'</ul>':'<p>本次快照计算未发现新增需求的当前缺料，仍需计划确认产能和交付。</p>'):'')+
    (exportKit?'<div class="agent-kpis"><div><small>导出BOM物料覆盖率</small><strong>'+e(exportKit.material_coverage_percent??'未知')+(exportKit.material_coverage_percent===null?'':'%')+'</strong></div><div><small>可承诺齐套率</small><strong>待核实</strong></div><div><small>可靠到货日期</small><strong>未提供</strong></div></div><p>'+e(exportKit.basis)+'</p><ul>'+exportKit.components.map(r=>'<li>'+e(r.part)+' · 需求 '+e(r.required)+' '+e(r.unit)+'；可用 '+e(r.available??'未知')+'；缺口 '+e(r.shortage??'未知')+'；在途 '+e(r.in_transit??'未知')+'</li>').join('')+'</ul>':'')+
    (f.inventory&&('finished_goods' in f.inventory)?'<p>成品：<b>'+e(f.inventory.finished_goods??'未知')+'</b>；在制：<b>'+e(f.inventory.wip??'未知')+'</b>。分别列示，不重复计入可交付数量。</p>':'')+
    '<h4>库存与存量</h4><p>'+e(f.inventory?.note||'该账号未授权库存数据域')+'</p>'+
    (f.inventory?.captured?'<p class="agent-meta">采集：'+e(f.inventory.captured)+' · '+e(f.inventory.source)+'</p>':'')+
    (rows.length?'<div class="agent-stock-list">'+rows.map(r=>'<div><span>'+e(r.stock_type||r.type||r.item||r.part||'库存项')+'</span><b>'+e(r.quantity??'未核实')+' '+e(r.unit)+'</b><small>'+e(r.disposition||r.state||'')+'</small></div>').join('')+'</div>':'')+
    (f.kitting_summary?'<p>已有工单齐套：'+e(f.kitting_summary.complete)+' / '+e(f.kitting_summary.total)+'；填写需求量与单位可核查新增谈单。</p>':'')+
    '<h4>取数轨迹与边界</h4>'+agentToolTrace(ctx)+
    '<details><summary>查看本账号可用的全部字段</summary><pre class="agent-json">'+e(JSON.stringify(f,null,2))+'</pre></details>'+
    '<h4>本次检索的知识依据</h4>'+(ctx.knowledge.length?ctx.knowledge.map(k=>'<div class="agent-source"><b>'+e(k.id)+' · '+e(k.title)+'</b><p>'+e(k.text)+'</p><small>'+e(k.source_ref)+' · 匹配分 '+k.score+'（非置信度）</small></div>').join(''):'<p>没有匹配的已发布可见知识。</p>')+
    '<ul class="agent-meta">'+ctx.limitations.map(v=>'<li>'+e(v)+'</li>').join('')+'</ul>';
}
function agentRunsHtml(){
  if(!AG.history.length)return '<div class="agent-empty">'+icon('spark')+'<h3>从一个业务问题开始</h3><p>按登录部门查询资料、库存和变更进度。咨询只给建议，办理与签核仍由对应岗位确认。</p></div>';
  return AG.history.map((r,i)=>{
    if(r.status==='restricted')return '<article class="agent-message"><p>'+e(r.question)+'</p><small>'+e(agentStatus(r.task_state))+'</small>'+(r.task_state==='submission_unknown'?'<form data-agent-form="resolve"><input type="hidden" name="id" value="'+r.id+'"><label><input type="checkbox" name="confirmed" required>已向队友确认原任务未受理或已结束</label><input name="reason" required placeholder="核对方式与结果"><button>记录核对结果</button></form>':'')+(['waiting','connection_lost'].includes(r.task_state)?'<button data-agent-action="resume" data-id="'+r.id+'">恢复查询原任务</button>':'')+'</article>';
    const a=r.result?.answer,own=r.user_id===S.data.user.id;
    const canRef=own&&a&&r.change_id&&r.revision&&AG.boot.cases.some(c=>c.id===r.change_id&&c.revision===r.revision&&c.status==='assessing');
    return '<article class="agent-message"><div class="agent-message-head"><b>咨询 #'+r.id+'</b><span class="badge '+(a?'blue':r.status==='failed'?'red':'amber')+'">'+e(agentStatus(r.status))+'</span><small>'+e(dt(r.created_at))+'</small></div><p class="agent-user-question">'+e(r.question)+'</p>'+
      (r.error?'<p class="agent-warning">'+e(r.error)+'</p>':'')+
      (a?'<div class="agent-answer"><p>'+e(a.summary)+'</p>'+[['风险提示',a.risks],['本部门待核实',a.department_questions],['下一步',a.next_questions]].filter(([,list])=>list.length).map(([title,list])=>'<h4>'+title+'</h4><ul>'+list.map(s=>'<li>'+e(s)+'</li>').join('')+'</ul>').join('')+'<div class="agent-boundary"><b>数据边界</b><ul>'+[...a.notices,...r.result.warnings].map(s=>'<li>'+e(s)+'</li>').join('')+'</ul></div></div>':
      '<p class="agent-meta">'+((Array.isArray(r.progress)?r.progress:[]).slice(-2).map(x=>e((x.expert||'')+' '+(x.event||''))).join(' · ')||'本地模型可能耗时数分钟；关闭对话后任务仍在后台保留。')+'</p>')+
      (['waiting','connection_lost'].includes(r.status)&&own?'<button data-agent-action="resume" data-id="'+r.id+'">恢复查询原任务</button>':'')+
      (r.status==='submission_unknown'&&own?'<form data-agent-form="resolve"><input type="hidden" name="id" value="'+r.id+'"><label><input type="checkbox" name="confirmed" required>已向队友确认任务未受理或已结束</label><input name="reason" required placeholder="核对方式与结果"><button>记录核对结果</button></form>':'')+
      (r.result?.workbench_checks?.items.length?'<div class="agent-boundary"><b>工作台规则复核（独立于模型原文）</b>'+r.result.workbench_checks.items.map(c=>'<p><strong>'+e(c.rule)+'</strong> '+e(c.message)+'<br><small>依据：'+e(c.basis)+'</small></p>').join('')+'</div>':'')+
      (canRef?'<button data-agent-action="reference" data-id="'+r.id+'">引用为本部门评估草稿</button>':'')+
      '<details class="agent-record-details"><summary>引用、工具调用与可解释依据</summary>'+
      (a?(r.result.evidence||[]).map(k=>'<div class="agent-source"><b>'+e(k.id)+' · '+e(k.title||'依据')+'</b><small>'+((a.evidence_ids||[]).includes(k.id)?'最终回答引用':'检索候选，未被最终回答引用')+' · '+(k.is_synthetic?'合成示例':'需核对原始来源')+'</small><p>'+e(k.text||'')+'</p><pre class="agent-json">'+e(JSON.stringify(k.source_refs||[],null,2))+'</pre></div>').join(''):'')+
      '<p class="agent-meta">展示授权输入、工具取数、知识匹配与模型返回；不代表能观察神经网络内部推理。完整原件不会自动发送给远端。</p>'+
      '<pre class="agent-json">'+e(JSON.stringify({request:r.request_payload,input:r.snapshot,audit:r.audit,progress:r.progress,experts:r.result?.expert_reports,models:r.result?.usage,trace:r.result?.trace},null,2))+'</pre></details></article>';
  }).join('');
}
function agentKnowledgeHtml(){
  const b=AG.boot,admin=b.user.department==='admin',manager=b.user.department==='management',draft=AG.kbDraft||AG.edit||{};
  return '<div class="agent-section-title"><h3>部门知识库</h3><span class="badge blue">'+AG.knowledge.length+' 条可见资料</span></div><p>原件与检索摘录分开保存。只检索已发布资料；部门私有内容不会因为提问中的身份声明而开放。</p>'+
    (!admin?'<details class="agent-kb-editor" '+(AG.edit?'open':'')+'><summary>'+(AG.edit?'修订知识 R'+draft.revision:'添加部门资料')+'</summary><form data-agent-form="knowledge"><input name="title" required maxlength="150" value="'+e(draft.title||'')+'" placeholder="资料标题"><select name="kind">'+options([['policy_excerpt','原文摘录'],['department_guidance','部门指导建议'],['synthetic_example','合成示例']],draft.kind||'department_guidance')+'</select><input name="source_ref" required maxlength="800" value="'+e(draft.source_ref||'')+'" placeholder="出处：文件名、页码、条款或业务来源"><textarea name="body" required rows="5" maxlength="12000" placeholder="填写可检索摘录；不会自动把PDF当作已识别全文">'+e(draft.body||'')+'</textarea><input name="tags" value="'+e(draft.tags||'')+'" placeholder="检索关键词（可选）"><label>原件（可选，8MB以内）<input type="file" name="file" accept=".pdf,.docx,.xlsx,.txt,.md,.csv,.png,.jpg,.jpeg"></label>'+(AG.kbFile?'<small>已保留待上传原件：'+e(AG.kbFile.name)+'</small>':'')+'<fieldset><legend>建议可见部门（管理层发布时复核）</legend>'+Object.entries(b.department_names).filter(([d])=>!['management','admin'].includes(d)).map(([d,n])=>'<label><input type="checkbox" name="visible_to" value="'+d+'" '+((draft.visible_to?parse(draft.visible_to):[b.user.department]).includes(d)?'checked':'')+'>'+e(n)+'</label>').join('')+'</fieldset><p class="agent-meta">修订后原发布内容退出检索，重新复核后再发布。历史版本及原件保留。</p><button class="primary">提交管理层复核</button>'+(AG.edit?'<button type="button" data-agent-action="cancel-edit">取消修订</button>':'')+'</form></details>':'')+
    AG.knowledge.map(k=>'<article class="agent-kb-card"><div><b>'+e(k.title)+'</b><span class="badge '+(k.state==='published'?'blue':'amber')+'">'+e({published:'已发布',submitted:'待复核',withdrawn:'已撤回'}[k.state])+' · R'+k.revision+'</span></div><p>'+e(k.body)+'</p><small>'+e(k.source_ref)+' · '+e(b.department_names[k.owner_department])+' · '+e({policy_excerpt:'原文摘录',department_guidance:'指导建议',synthetic_example:'合成示例'}[k.kind])+'</small><div class="agent-kb-actions">'+(k.file_name?'<a href="/api/agent/knowledge/'+k.id+'/file">下载原件 · '+e(k.file_name)+'</a>':'')+
      (!k.builtin&&!admin&&(manager||k.owner_id===b.user.id)?'<button data-agent-action="edit-kb" data-id="'+k.id+'">修订资料</button>':'')+'</div>'+
      (manager&&!k.builtin?'<form data-agent-form="review"><input type="hidden" name="id" value="'+k.id+'"><input type="hidden" name="expected_revision" value="'+k.revision+'"><input name="reason" required placeholder="复核依据与发布/撤回原因"><button name="action" value="'+(k.state==='published'?'withdraw':'publish')+'">'+(k.state==='published'?'撤回检索':'确认发布')+'</button></form>':'')+'</article>').join('');
}
function agentPermissionsHtml(){
  const b=AG.boot,p=b.policy;
  let html='<h3>我的 Agent 数据权限</h3><p>登录身份：<b>'+e(b.user.department_name)+'</b>；工厂：'+e(p.factories.join('、'))+'</p><div class="agent-tags">'+p.domains.map(d=>'<span>'+e(b.domains[d])+'</span>').join('')+'</div><p>这里只配置 Agent 的只读数据范围。发起、评审、否决、签收和执行权限继续由现有业务服务端校验。</p><h4>共享数据来源</h4>'+b.sources.map(s=>'<div class="agent-source"><b>'+e(s.name)+'</b><p>'+e(s.note)+'</p><small>'+e({connected:'已连接',snapshot:'已导入快照',not_configured:'尚未配置'}[s.status]||s.status)+'</small></div>').join('');
  if(b.settings){
    const role=AG.configRole||'sales',policy=b.settings.departments[role],editable=b.user.department==='management';
    html+='<h4>部门读取范围配置 · V'+b.settings.version+'</h4><form data-agent-form="permissions"><input type="hidden" name="expected_version" value="'+b.settings.version+'"><label>部门<select data-agent-config-role>'+Object.entries(b.department_names).filter(([d])=>!['management','admin'].includes(d)).map(([d,n])=>'<option value="'+d+'" '+(d===role?'selected':'')+'>'+e(n)+'</option>').join('')+'</select></label><fieldset '+(!editable?'disabled':'')+'><legend>可读取的数据域（不超过岗位上限）</legend>'+b.capabilities[role].map(d=>'<label><input type="checkbox" name="domains" value="'+d+'" '+(policy.domains.includes(d)?'checked':'')+'>'+e(b.domains[d])+'</label>').join('')+'</fieldset><label>工厂范围<select name="factory" '+(!editable?'disabled':'')+'>'+options([['*','全部已配置工厂'],...b.factories.map(f=>[f,f])],policy.factories[0])+'</select></label>'+(editable?'<button class="primary">保存本部门 Agent 权限</button>':'<p>管理员固定为只读审计。</p>')+'</form>';
  }
  return html;
}
function agentPaint(){
  const node=agentNode();if(!node)return;
  if(!AG.open){node.innerHTML='<button type="button" class="agent-launcher" data-agent-action="open" aria-label="打开部门协同Agent">'+icon('spark')+'<span>协同 Agent</span><i></i></button>';return;}
  const b=AG.boot;if(!b){node.innerHTML='<aside class="agent-drawer"><p>正在读取部门身份与授权…</p></aside>';return;}
  const readonly=b.user.department==='admin',pending=AG.history.some(r=>r.user_id===b.user.id&&agentIsPending(r));
  node.innerHTML='<aside class="agent-drawer" role="dialog" aria-label="部门协同Agent"><header class="agent-header"><div class="agent-emblem">'+icon('spark')+'</div><div><h2>甬联 · 协同 Agent</h2><p>'+e(b.user.department_name)+' · 按账号权限提供建议</p></div><button data-agent-action="close" aria-label="关闭Agent">'+icon('close')+'</button></header><div class="agent-tabs" role="tablist">'+[['chat','业务对话'],['data','数据核查'],['knowledge','知识库'],['permissions','数据权限']].map(([id,n])=>'<button role="tab" aria-selected="'+(AG.tab===id)+'" data-agent-tab="'+id+'">'+n+'</button>').join('')+'</div>'+
    '<div class="agent-scope"><label>关联变更<select data-agent-field="caseId">'+options([['','谈单咨询 · 不关联单据'],...b.cases.map(c=>[c.id,c.number+' · '+c.product])],AG.caseId)+'</select></label><div class="agent-scope-grid"><label>工厂<select data-agent-field="factory">'+options(b.factories,AG.factory)+'</select></label><label>料号<input data-agent-field="product" value="'+e(AG.product)+'" list="agent-products" placeholder="输入料号"><datalist id="agent-products">'+[...new Set([...b.cases.map(c=>c.product),...(b.export_products||[])])].map(p=>'<option value="'+e(p)+'">').join('')+'</datalist></label><label>新增需求<input data-agent-field="quantity" type="number" min="0.000001" max="1000000" step="any" value="'+e(AG.quantity)+'" placeholder="可选"></label><label>单位<input data-agent-field="unit" value="'+e(AG.unit)+'" placeholder="如 卷"></label></div><small>自由谈单无需创建 ECR；已预留库存不会自动挪用。'+(readonly?' 管理员只读审计。':'')+'</small></div>'+
    '<div class="agent-body" id="agent-body">'+(AG.error?'<p role="alert" class="agent-warning">'+e(AG.error)+'</p>':'')+
    (AG.tab==='chat'?'<div class="agent-suggestions">'+b.suggestions.map(q=>'<button data-agent-suggestion="'+e(q)+'">'+e(q)+'</button>').join('')+'</div><div id="agent-history">'+agentRunsHtml()+'</div>':
      AG.tab==='data'?(['management','planning'].includes(b.user.department)?'<details class="agent-kb-editor"><summary>导入 ERP/MES 演示导出 ZIP</summary><form data-agent-form="import-export"><input type="file" name="file" accept=".zip" required><p class="agent-meta">按原演示工厂和料号导入，不映射为企业真实库存，不改现有单据。</p><button>校验并导入</button></form></details>':'')+'<button class="primary" data-agent-action="context">查询授权库存与齐套</button><p class="agent-meta">直接查询工作台数据和快照，结果可即时核对；无需等待大模型。</p>'+(AG.context?agentContextHtml(AG.context):'<div class="agent-empty"><h3>先核对事实，再讨论方案</h3><p>输入料号；需要测算新增订单时，再填写需求量与单位。</p></div>'):
      AG.tab==='knowledge'?agentKnowledgeHtml():agentPermissionsHtml())+'</div>'+
    (AG.tab==='chat'&&!readonly?'<form data-agent-form="chat" class="agent-composer"><textarea name="question" rows="3" maxlength="1800" required placeholder="例如：客户要调整护套材料，我在报价前还要核实哪些库存和交期风险？">'+e(AG.question)+'</textarea><div><label><input type="checkbox" name="continue">继续上一轮（同部门、工厂、料号与修订）</label><button type="button" data-agent-action="preview">预览发送内容</button><button class="primary" '+(pending||AG.busy||!b.ai.configured?'disabled':'')+'>'+(pending?'模型处理中':'发送咨询')+'</button></div><small>仅发送权限内结构化摘要与知识摘录，不上传原件、不执行审批。</small></form>':'')+
    '<footer class="agent-footer"><span><i class="agent-dot '+(b.ai.configured?'ok':'')+'"></i>'+e(b.ai.expected_model||'尚未配置模型')+'</span><span>ERP实时接口未配置</span><button data-agent-action="reload" aria-label="刷新Agent数据">'+icon('trace')+'</button></footer></aside>';
}
async function agentContext(){
  const p=agentParams();const query=new URLSearchParams(Object.fromEntries(Object.entries(p).filter(([,v])=>v!==null&&v!=='')));
  return api('/api/agent/context?'+query);
}
document.addEventListener('input',event=>{
  if(!event.target.closest('#department-agent'))return;
  if(event.target.name==='question')AG.question=event.target.value;
  if(event.target.closest('[data-agent-form="knowledge"]')){
    AG.kbDirty=true;const form=event.target.closest('form'),f=new FormData(form);
    AG.kbDraft={...Object.fromEntries(f),visible_to:f.getAll('visible_to')};delete AG.kbDraft.file;
  }
  if(event.target.dataset.agentField){AG[event.target.dataset.agentField]=event.target.value;AG.context=null;}
});
document.addEventListener('change',event=>{
  if(!event.target.closest('#department-agent'))return;
  if(event.target.closest('[data-agent-form="knowledge"]')){
    const f=new FormData(event.target.closest('form'));AG.kbDirty=true;AG.kbDraft={...Object.fromEntries(f),visible_to:f.getAll('visible_to')};delete AG.kbDraft.file;
    if(event.target.name==='file')AG.kbFile=event.target.files[0]||null;
  }
  const key=event.target.dataset.agentField;
  if(key){
    AG[key]=event.target.value;AG.context=null;
    if(key==='caseId'){const c=AG.boot.cases.find(c=>String(c.id)===AG.caseId);if(c){AG.factory=c.factory;AG.product=c.product;}agentPaint();}
    if(key==='factory'||key==='product'){AG.caseId='';const select=agentNode().querySelector('[data-agent-field="caseId"]');select.value='';}
  }
  if(event.target.hasAttribute('data-agent-config-role')){AG.configRole=event.target.value;agentPaint();}
});
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-agent-action],[data-agent-tab],[data-agent-suggestion]');if(!button)return;
  if(button.dataset.agentTab){AG.tab=button.dataset.agentTab;AG.error='';agentPaint();return;}
  if(button.dataset.agentSuggestion){AG.question=button.dataset.agentSuggestion;agentPaint();agentNode().querySelector('textarea[name="question"]')?.focus();return;}
  const action=button.dataset.agentAction;
  if(action==='close'){AG.open=false;agentPaint();agentNode().querySelector('button')?.focus();return;}
  if(AG.busy)return;AG.busy=true;button.disabled=true;
  try{
    AG.error='';
    if(action==='open'||action==='reload'){await agentLoad(true);return;}
    if(action==='context'){AG.context=await agentContext();agentPaint();return;}
    if(action==='preview'){
      const preview=await api('/api/agent/preview',agentParams());AG.context=preview.snapshot;
      const body=agentNode().querySelector('#agent-body');body.innerHTML='<h3>本次发送内容预览</h3><p>目标：'+e(preview.destination)+'；不发送原始附件。</p><pre class="agent-json">'+e(preview.payload.message)+'</pre>'+agentContextHtml(preview.snapshot);return;
    }
    if(action==='resume'){await api('/api/agent/resume',{id:Number(button.dataset.id)});await agentLoad(true);return;}
    if(action==='edit-kb'){AG.kbDraft=null;AG.kbFile=null;AG.edit=AG.knowledge.find(k=>k.id===Number(button.dataset.id));agentPaint();return;}
    if(action==='cancel-edit'){AG.edit=null;AG.kbDirty=false;AG.kbDraft=null;AG.kbFile=null;agentPaint();return;}
    if(action==='reference'){
      const r=AG.history.find(r=>r.id===Number(button.dataset.id));
      const proposal=await api('/api/agent/reference',{id:r.id,expected_revision:r.revision});
      await openChange(r.change_id);AG.open=false;agentPaint();assessModal();S.adviceId=proposal.id;
      document.querySelector('#modal [name="opinion"]').value=proposal.opinion;
      toast('已引用为参考，请补充本部门事实并人工复核');return;
    }
  }catch(err){AG.error=err.message;agentPaint();}
  finally{AG.busy=false;if(button.isConnected)button.disabled=false;const submit=agentNode()?.querySelector('[data-agent-form="chat"] .primary');if(submit&&!AG.history.some(r=>r.user_id===AG.uid&&agentIsPending(r)))submit.disabled=!AG.boot?.ai.configured;}
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest('[data-agent-form]');if(!form)return;
  event.preventDefault();event.stopImmediatePropagation();if(AG.busy)return;AG.busy=true;
  const button=event.submitter;if(button)button.disabled=true;
  try{
    const f=new FormData(form),type=form.dataset.agentForm;AG.error='';
    if(type==='import-export'){
      const file=f.get('file');if(!file?.size||file.size>8*1024*1024)throw Error('请选择8MB以内ZIP');
      const result=await api('/api/agent/import-export',{name:file.name,content:await fileBase64(file)});
      if(result.factory){AG.factory=result.factory;AG.caseId='';AG.product='DEMO-CERT';AG.context=null;}
      await agentLoad(true);toast(result.reused?'相同导出包已存在':'演示导出已校验并接入');
    }
    if(type==='chat'){
      const data=agentParams(String(f.get('question')||''));
      if(f.get('continue')){const previous=AG.history.find(r=>r.user_id===AG.uid&&r.status==='completed'&&r.has_session);if(!previous)throw Error('没有可延续的本人已完成会话');data.previous_id=previous.id;}
      await api('/api/agent/ask',data);AG.question='';await agentLoad(true);
    }
    if(type==='knowledge'){
      const data=Object.fromEntries(f);data.visible_to=f.getAll('visible_to');
      if(AG.edit){data.id=AG.edit.id;data.expected_revision=AG.edit.revision;}
      const file=f.get('file')?.size?f.get('file'):AG.kbFile;delete data.file;
      if(file?.size){if(file.size>8*1024*1024)throw Error('原件不能超过8MB');data.file={name:file.name,content:await fileBase64(file)};}
      await api('/api/agent/knowledge',data);AG.edit=null;AG.kbDirty=false;AG.kbDraft=null;AG.kbFile=null;await agentLoad(true);toast('资料已提交，管理层发布后进入检索');
    }
    if(type==='review'){await api('/api/agent/knowledge/review',{id:Number(f.get('id')),expected_revision:Number(f.get('expected_revision')),reason:f.get('reason'),action:button.value});await agentLoad(true);}
    if(type==='permissions'){await api('/api/agent/permissions',{department:AG.configRole||'sales',domains:f.getAll('domains'),factories:[f.get('factory')],expected_version:Number(f.get('expected_version'))});await agentLoad(true);toast('Agent读取范围已更新并留痕');}
    if(type==='resolve'){await api('/api/agent/resolve',{id:Number(f.get('id')),confirmed:f.get('confirmed')==='on',reason:f.get('reason')});await agentLoad(true);}
  }catch(err){AG.error=err.message;agentPaint();}
  finally{AG.busy=false;if(button?.isConnected)button.disabled=false;const submit=agentNode()?.querySelector('[data-agent-form="chat"] .primary');if(submit&&!AG.history.some(r=>r.user_id===AG.uid&&agentIsPending(r)))submit.disabled=!AG.boot?.ai.configured;}
},true);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&AG.open){AG.open=false;agentPaint();agentNode()?.querySelector('button')?.focus();}});
let agentPolling=false;
async function agentPoll(){
  if(!AG.open||!AG.boot||agentPolling||document.hidden||AG.busy)return;agentPolling=true;
  const uid=AG.uid,serial=AG.serial;
  try{
    const fresh=await api('/api/agent/history');if(uid!==AG.uid||serial!==AG.serial)return;
    AG.pollCount=(AG.pollCount||0)+1;
    if(AG.pollCount%5===0){
      const [boot,kb]=await Promise.all([api('/api/agent/bootstrap'),api('/api/agent/knowledge')]);
      if(uid!==AG.uid||serial!==AG.serial)return;
      const policyChanged=boot.policy.hash!==AG.boot.policy.hash;
      const knowledgeChanged=JSON.stringify(kb.items)!==JSON.stringify(AG.knowledge);
      AG.boot=boot;AG.knowledge=kb.items;
      if(policyChanged){AG.context=null;AG.history=fresh.items;AG.error='Agent授权范围已更新，请重新核查数据。';AG.caseId='';if(!boot.factories.includes(AG.factory))AG.factory=boot.factories[0]||'';agentPaint();}
      else if(knowledgeChanged&&!AG.kbDirty&&AG.tab==='knowledge')agentPaint();
    }
    if(JSON.stringify(fresh.items)!==JSON.stringify(AG.history)){
      AG.history=fresh.items;
      const area=agentNode()?.querySelector('#agent-history');if(area){const opened=[...area.querySelectorAll('details[open]')].map((n,i)=>i);area.innerHTML=agentRunsHtml();opened.forEach(i=>{if(area.querySelectorAll('details')[i])area.querySelectorAll('details')[i].open=true;});}
      const submit=agentNode()?.querySelector('[data-agent-form="chat"] .primary');if(submit){const pending=AG.history.some(r=>r.user_id===uid&&agentIsPending(r));submit.disabled=pending||!AG.boot.ai.configured;submit.textContent=pending?'模型处理中':'发送咨询';}
    }
  }catch(err){if(err.status===401){AG.open=false;agentMount();}}finally{agentPolling=false;}
}
setInterval(agentPoll,3000);
