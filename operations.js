'use strict';

function waiting(c) {
  if(c.status==='closed')return '品质已结案';
  if(c.status==='draft')return userName(c.owner_id);
  return (c.pending_departments||'').split(',').filter(Boolean).map(d=>S.meta.departments[d]?.short||d).join('、')||'待分配';
}
function deliveryDays(c){
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(new Date());
  return Math.round((Date.parse(c.delivery_date)-Date.parse(today))/86400000);
}
function registerRows(rows){
  return rows.map(c=>`<tr data-open="${c.id}" tabindex="0" aria-label="查看${e(c.number)}">
  <td><strong>${e(c.title)}</strong><small class="record-code">${e(c.number)} <i>R${c.revision}</i> · ${e(c.kind)}</small></td>
  <td><span class="part-number">${e(c.product)}</span><small>${e(c.customer)}</small></td>
  <td>${badge(c)}<small>${e(waiting(c))}</small></td>
  <td><time>${e(c.delivery_date)}</time><small class="${deliveryDays(c)<=3&&c.status!=='closed'?'attention':''}">${c.status==='closed'?'已归档':deliveryDays(c)<0?'交期已过 '+(-deliveryDays(c))+' 天':'距交期 '+deliveryDays(c)+' 天'}</small></td>
  <td>${icon('chevron')}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">当前条件没有变更单。</td></tr>';
}
function changeRows(rows){return registerRows(rows);}
function changeTable(rows,id=''){
  return `<div class="table-scroll"><table class="case-register"><thead><tr><th>变更事项 / 单号</th><th>产品料号 / 客户</th><th>当前节点 / 责任部门</th><th>要求交期</th><th aria-label="详情"></th></tr></thead><tbody ${id?`id="${id}"`:''}>${registerRows(rows)}</tbody></table></div>`;
}
function workspaceShell(){
  const menus=workspaceNav();
  return [['业务办理',['dashboard','audit','tasks','changes']],['资料与追溯',['inbox','trace']],['组织与规则',['departments','settings','inventory']]].map(([label,keys])=>{
    const items=keys.map(key=>menus.find(m=>m[0]===key)).filter(Boolean);
    return items.length?`<section class="nav-group"><p>${label}</p>${items.map(([v,i,t])=>`<button class="nav-item ${S.view===v?'active':''}" data-view="${v}" aria-label="${e(t)}" title="${e(t)}" ${S.view===v?'aria-current="page"':''}>${icon(i)}<span class="nav-text">${e(t)}</span>${v==='tasks'&&S.data.tasks.length?`<span class="nav-count">${S.data.tasks.length}</span>`:''}</button>`).join('')}</section>`:'';
  }).join('');
}
function render(){
  if(!S.data)return loginPage();
  const u=S.data.user,unread=S.data.notifications.filter(n=>!n.read_at).length;
  const label=S.detail?'工程变更单':workspaceNav().find(m=>m[0]===S.view)?.[2]||'通知中心';
  $('#app').innerHTML=`<div class="layout"><aside class="sidebar"><div class="company-brand"><img src="./yonglian-logo.png" alt="甬联电子"><strong>工程变更管理</strong></div><nav aria-label="主导航">${workspaceShell()}</nav><div class="sidebar-bottom"><strong>慈溪市甬联电子有限公司</strong>OEM / ODM · 内部演示</div></aside>
  <main class="main"><header class="topbar"><div class="breadcrumb">生产变更协同系统 <span>/</span> <b>${e(label)}</b></div>
  <select id="compact-nav" aria-label="切换工作区">${options(workspaceNav().map(m=>[m[0],m[2]]),S.view)}</select>
  <div class="top-actions"><time class="work-date">${e(new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'}))}</time>
  <button class="bell" data-view="notifications" aria-label="通知中心">${icon('bell')}${unread?`<span>${unread>99?'99+':unread}</span>`:''}</button>
  <button class="user-btn" data-action="switch-role"><span class="avatar">${e(S.meta.departments[u.department].short.slice(0,2))}</span><span>${e(u.name)}<small>退出 / 切换账号</small></span></button></div></header><div class="content">${S.detail?detailPage():page()}</div></main></div>`;
  if(S.view==='settings'&&!S.detail)loadPlant();
}
function deskRows(){
  const rows=[...S.data.changes].sort((a,b)=>Number(a.status==='closed')-Number(b.status==='closed')||a.delivery_date.localeCompare(b.delivery_date)||b.id-a.id);
  const mine=new Set(S.data.tasks.map(t=>t.change_id));
  const filter={all:()=>true,active:c=>!['closed','draft'].includes(c.status),near:c=>c.status!=='closed'&&deliveryDays(c)<=3,returned:c=>c.status==='returned',mine:c=>mine.has(c.id)};
  return rows.filter(filter[S.deskScope]||filter.all);
}
function dashboardPage(){
  const rows=deskRows(),all=S.data.changes;
  const counters=[['active','在办变更',all.filter(c=>!['closed','draft'].includes(c.status)).length,'file'],['near','三日内到期及逾期',all.filter(c=>c.status!=='closed'&&deliveryDays(c)<=3).length,'clock'],['returned','退回整改',all.filter(c=>c.status==='returned').length,'trace'],['mine','我的待办单',new Set(S.data.tasks.map(t=>t.change_id)).size,'task']];
  const groups=[['部门会签',['assessing']],['核准与制文',['management','approved','ecn_review','ready']],['执行与验证',['executing','verification']],['结案归档',['closed']]];
  const dates=[...new Set(all.filter(c=>c.status!=='closed').map(c=>c.delivery_date))].sort().slice(0,3);
  return `<section class="desk-banner"><div><p>慈溪市甬联电子有限公司</p><h1>${e(desks[S.data.user.department][0])}</h1><span>${e(desks[S.data.user.department][1])}</span></div><div>${newButton()||'<button data-view="tasks">查看我的待办 '+icon('chevron')+'</button>'}</div></section>
  <div class="work-kpis">${counters.map(([key,title,n,i])=>`<button class="kpi kpi-${key}" data-scope="${key}" aria-pressed="${S.deskScope===key}"><span>${icon(i)}${title}</span><strong>${n}<small>单</small></strong></button>`).join('')}</div>
  <div class="work-grid"><div><section class="panel register-panel"><div class="panel-head"><h2>变更跟踪台账</h2><button class="link small" data-view="changes">查询全部 ${icon('chevron')}</button></div><div class="register-tools"><div class="segmented"><button data-scope="all" aria-pressed="${!S.deskScope||S.deskScope==='all'}">全部变更</button><button data-scope="mine" aria-pressed="${S.deskScope==='mine'}">我的待办</button>${['active','near','returned'].includes(S.deskScope)?'<span>'+e(counters.find(r=>r[0]===S.deskScope)[1])+'</span>':''}</div><small>按交期排序 · 含演示数据</small></div>${changeTable(rows)}<div class="panel-footer"><span>共 ${rows.length} 单</span><span>点击单据查看会签与执行明细</span></div></section>
  <section class="panel"><div class="panel-head"><h2>流程分布</h2><small>按当前节点</small></div><div class="phase-distribution">${groups.map(([name,stages])=>`<div><strong>${all.filter(c=>stages.includes(c.status)).length}</strong><span>${name}</span></div>`).join('')}</div></section></div>
  <aside class="desk-aside"><section class="panel"><div class="panel-head"><h2>待我办理</h2><button class="link small" data-view="tasks">全部 ${S.data.tasks.length}</button></div><div class="panel-body">${taskCards(S.data.tasks,3)}</div></section>
  <section class="panel"><div class="panel-head"><h2>交期日程</h2>${icon('clock')}</div><div class="schedule">${dates.map(date=>`<section><div class="schedule-date"><strong>${e(date.slice(5).replace('-',' / '))}</strong><small>${all.filter(c=>c.delivery_date===date&&c.status!=='closed').length} 单</small></div>${all.filter(c=>c.delivery_date===date&&c.status!=='closed').map(c=>`<button data-open="${c.id}"><span>${e(c.title)}</span>${icon('chevron')}</button>`).join('')}</section>`).join('')||'<p class="empty">暂无待跟进交期。</p>'}</div></section></aside></div>
  <section class="panel"><div class="panel-head"><h2>近期流转记录</h2></div><div class="event-list">${S.data.events.slice(0,5).map(v=>`<div><time>${e(dt(v.created_at))}</time><strong>${e(v.action)}</strong><span>${e(v.actor_name||'系统')}</span>${v.change_id?`<button class="link small" data-open="${v.change_id}">${e(v.number)}</button>`:'流程配置'}</div>`).join('')||'<p class="empty">暂无记录。</p>'}</div></section>`;
}

document.addEventListener('click',ev=>{
  const node=ev.target.closest('[data-scope]');
  if(node){S.deskScope=node.dataset.scope;render();}
});
document.addEventListener('change',async ev=>{
  if(ev.target.id==='compact-nav'){S.view=ev.target.value;S.detail=null;try{await refresh();}catch(error){toast(error.message,true);}}
});

function detailPage(){
  const d=S.detail,c=d.change;
  const steps=[['草稿',['draft']],['部门会签',['assessing']],['上层决策',['management']],['文件修订核准',['approved','ecn_review']],['发布 ECN',['ready']],['签收与执行',['executing']],['品质验证',['verification']],['结案',['closed']]];
  const index=c.status==='returned'?1:steps.findIndex(s=>s[1].includes(c.status));
  const pending=d.tasks.filter(t=>t.revision===c.revision&&['pending','acknowledged'].includes(t.status));
  const tabs=[['overview','变更内容'],['assessment','部门会签'],['stock','存量处置'],['files','文件版本'],['execution','执行反馈'],['timeline','流程留痕'],['smart','评估助手'],['coordination','影响与排产']];
  const renderers={overview:overviewTab,assessment:assessmentTab,stock:()=>inventorySource()+stockTab(),files:filesTab,execution:executionTab,timeline:timelineTab,smart:smartTab,coordination:planningImpactTab};
  return `<div class="document-toolbar"><button class="link" data-action="back">‹ 返回台账</button><div>${S.data.user.department==='management'?'<button data-action="delegate">转交待办</button>':''}<details class="document-export"><summary>导出单据 ${icon('download')}</summary><a href="/api/changes/${c.id}/external-document">对外脱敏单据</a><a href="/api/changes/${c.id}/export">对外脱敏数据</a></details></div></div>
  <section class="document-header"><div class="document-number">${e(c.number)} <span>R${c.revision}</span>${badge(c)}${c.demo?'<small>演示单据</small>':''}</div><h1>${e(c.title)}</h1>
  <dl><div><dt>产品料号</dt><dd class="part-number">${e(c.product)}</dd></div><div><dt>客户</dt><dd>${e(c.customer)}</dd></div><div><dt>要求交期</dt><dd>${e(c.delivery_date)}</dd></div><div><dt>切换条件</dt><dd>${e({batch:'按批次',order:'按订单',time:'按时间'}[c.effective_mode])} · ${e(c.effective_value)}</dd></div></dl></section>
  ${c.status==='returned'?'<div class="return-alert">'+icon('shield')+'<div><strong>本修订已退回，后续流转停止</strong><p>销售组织整改并生成新修订后，参与部门重新会签。</p></div></div>':''}
  <div class="flow ${c.status==='returned'?'halted':''}">${steps.map(([label],i)=>`<div class="flow-step ${i<index?'done':i===index?'current':''}"><div class="flow-circle">${i<index?'✓':i+1}</div>${label}</div>`).join('')}</div>
  ${actionPanel()}<div class="document-grid"><section class="panel document-body"><nav class="tabs" aria-label="单据详情分区">${tabs.map(([key,title])=>`<button data-tab="${key}" aria-pressed="${S.tab===key}" class="${S.tab===key?'active':''}">${title}</button>`).join('')}</nav><div class="tab-body">${(renderers[S.tab]||overviewTab)()}</div></section>
  <aside class="document-aside"><section class="panel"><div class="panel-head"><h2>当前责任人</h2><span class="badge">${pending.length} 项</span></div><div class="responsibility-list">${pending.map(t=>`<div><strong>${e(deptName(t.department))}</strong><span>${e(userName(t.assignee))}</span><small>${e(phaseName[t.phase])} · 截止 ${e(dt(t.due_at))}</small></div>`).join('')||'<p class="muted-note">本单当前无待办。</p>'}</div></section>
  <section class="panel"><div class="panel-head"><h2>发布与生效</h2></div><dl class="release-facts"><div><dt>ECR 审批</dt><dd>${c.approved_at?'已批准 · '+e(dt(c.approved_at)):'尚未批准'}</dd></div><div><dt>ECN 发布</dt><dd>${e(c.ecn_number||'尚未发布')}</dd></div><div><dt>实际切换</dt><dd>${c.effective_at?e(dt(c.effective_at)):'待现场确认'}</dd></div></dl></section>
  <section class="panel"><div class="panel-head"><h2>闭环检查</h2></div><div class="checks">${d.close_checks.map(v=>`<div class="check"><span class="${v.ok?'pass':'fail'}">${v.ok?'✓':'○'}</span>${e(v.label)}</div>`).join('')}</div></section>
  <section class="panel risk-summary"><div class="panel-head"><h2>需核实事项</h2><button class="link small" data-tab="smart">评估助手</button></div>${d.analysis.signals.slice(0,3).map(r=>`<div class="risk"><strong><span class="risk-dot ${r.level}"></span>${e(r.title)}</strong><p>${e(r.basis)}</p></div>`).join('')}</section></aside></div>
  <details class="source-detail"><summary>数据来源与录入说明</summary><p>${e(c.source_note||'内部录入的变更申请。')}</p></details>`;
}

function roleLogin(admin){
  return `<div class="login-layout"><section class="login-left"><img class="login-logo" src="./yonglian-logo.png" alt="甬联电子"><div class="login-copy"><p>慈溪市甬联电子有限公司</p><h1>生产变更<br>智能协同系统</h1><span>客户需求 · 工程会签 · 现场执行</span></div><div class="login-foot">OEM / ODM　局域网电缆 · 工业线缆<br>生产线照片与品牌资料由企业提供</div></section>
  <section class="login-right"><form class="login-form" data-form="login"><nav class="login-tabs" aria-label="登录入口"><a href="/login" ${admin?'':'aria-current="page"'}>部门员工</a><a href="/admin" ${admin?'aria-current="page"':''}>系统管理员</a></nav><h2>${admin?'管理员登录':'部门员工登录'}</h2><p>${admin?'查阅全流程、部门履责与版本留痕。':'登录后查看本部门待办、变更进度和受控文件。'}</p>
  <div class="field"><label for="login-user">账号</label><input id="login-user" name="user_id" autocomplete="username" required placeholder="${admin?'admin':'请输入部门账号'}"></div>
  <div class="field"><label for="login-password">密码</label><input id="login-password" name="password" type="password" autocomplete="current-password" required placeholder="请输入密码"></div>
  <button class="primary" type="submit">${admin?'进入审计台':'进入部门工作台'}</button><div class="form-error" role="alert"></div>
  ${admin?'<div class="login-note">本地演示账号 admin<br>演示密码 Audit2026!</div>':`<details class="login-note"><summary>查看部门演示账号</summary><label for="demo-user">选择角色以填入账号</label><select id="demo-user"><option value="">请选择</option>${accounts('')}</select><p>演示密码 Demo2026!</p></details>`}<p class="login-caption">内部演示环境 · 工程变更管理</p></form></section></div>`;
}
