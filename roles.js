'use strict';

const desks = {
  sales: ['销售工作台', '客户需求与商务确认'],
  engineering: ['工程技术工作台', '图纸、BOM 与版本修订'],
  procurement: ['采购工作台', '供应商反馈与在途物料'],
  planning: ['计划工作台', '交期、工单与切换生效'],
  production: ['生产工作台', '现场实施与返工安排'],
  quality: ['品质工作台', '质量验证与结案'],
  warehouse: ['物料工作台', '库存核实与实物处置'],
  finance: ['财务工作台', '成本与费用核算'],
  management: ['管理层工作台', '上层决策与文件核准']
};

function workspaceNav() {
  if (S.data.user.department === 'admin') return [
    ['audit','shield','流程审计台'],['changes','file','全部变更'],['trace','trace','版本追溯'],['inbox','file','全部业务文件']
  ];
  const menus=navs.filter(([key]) => key !== 'settings' || S.data.user.department === 'management');
  if(['warehouse','management'].includes(S.data.user.department))menus.push(['inventory','grid','库存数据接入']);
  return menus;
}

function deptSummary() {
  const department = S.data.user.department;
  const info = S.meta.departments[department];
  return `<section class="role-strip"><div><small>本岗职责</small><strong>${e(desks[department][1])}</strong><span>${e(info.fields.join(' · ') || info.mission)}</span></div><button data-view="inbox">${icon('file')}部门文件 <b>${S.data.inbox.length}</b></button></section>`;
}

function fileInbox() {
  const admin = S.data.user.department === 'admin';
  const title = admin ? '全部业务文件' : '部门文件收件箱';
  const files = S.data.inbox;
  return heading('DOCUMENT INBOX', title, admin?'按变更单查阅提交的申请依据、正式文件和执行证据。':'显示本部门提交及按文件类型分发至本部门的资料。正式修订文件随 ECN 发布。')+
    `<section class="panel"><div class="panel-head"><h2>${e(deptName(S.data.user.department))}</h2><small>${files.length} 份文件</small></div><div class="panel-body">
    ${files.map(a=>`<div class="file-row">${icon('file')}<div class="file-info"><strong>${e(a.name)}</strong><small>${e(S.meta.routes[a.route][0])} · ${e(deptName(a.sender_department))} · ${dt(a.created_at)}</small><button class="link small" data-open="${a.change_id}">${e(a.number)}</button></div><a href="/api/attachments/${a.id}">下载</a></div>`).join('')||'<div class="empty">本部门暂无已分发文件。</div>'}
    </div></section>`;
}

function auditDate(value) {
  return value ? new Date(value).toLocaleString('zh-CN',{hour12:false}) : '—';
}

async function fetchAudit() {
  S.auditData = await api('/api/admin/audit?' + new URLSearchParams(S.auditFilter || {}));
}

function auditPage() {
  const audit = S.auditData;
  if (!audit) return '<div class="loading">正在载入审计记录…</div>';
  const filter = S.auditFilter || {};
  const depts = Object.keys(S.meta.departments);
  const choices = items => [['','全部'], ...items];
  const pending = audit.pending.filter(t=>(!filter.department || filter.department===t.department) && (!filter.actor || filter.actor===t.assignee) && (!filter.change || String(t.change_id)===filter.change) && (!filter.revision || String(t.revision)===filter.revision));
  const overdue = t => Date.parse(t.due_at) < Date.now();
  return heading('WORKFLOW AUDIT','流程审计台','按变更单还原处理经过，按部门或人员核对办理责任。') +
    `<div class="audit-kpis">${[['变更单',S.data.changes.length],['在办任务',audit.pending.length],['已超期待办',audit.pending.filter(overdue).length],['已结案',S.data.changes.filter(c=>c.status==='closed').length]].map(([label,count])=>`<div class="metric"><div class="metric-top">${label}</div><div class="metric-value">${count}</div></div>`).join('')}</div>
    <section class="panel"><div class="panel-head"><h2>责任与变更追溯</h2><small>只读审计</small></div><form class="audit-filters" data-form="audit">
    ${selectField('change','变更单',choices(S.data.changes.map(c=>[c.id,c.number+' · '+c.title])),filter.change)}
    ${selectField('department','办理部门',choices(depts.map(d=>[d,deptName(d)])),filter.department)}
    ${selectField('actor','办理人',choices(S.data.users.map(u=>[u.id,u.name+' / '+u.id])),filter.actor)}
    <div class="field"><label for="audit-rev">修订号</label><input id="audit-rev" name="revision" type="number" min="1" value="${e(filter.revision)}" placeholder="全部"></div>
    <div class="field"><label for="audit-q">日志关键词</label><input id="audit-q" name="q" value="${e(filter.q)}" placeholder="单号、料号、动作或意见"></div>
    <button type="submit" class="primary">查询</button><div class="form-error" role="alert"></div></form></section>
    <section class="panel"><div class="panel-head"><h2>当前责任人</h2><small>${pending.length} 项待办</small></div>
    <div class="table-scroll"><table><thead><tr><th>变更单</th><th>责任部门 / 人员</th><th>待办节点</th><th>处理期限</th></tr></thead><tbody>
    ${pending.map(t=>`<tr><td><button class="link" data-open="${t.change_id}">${e(t.number)}</button> · R${t.revision}</td><td>${e(deptName(t.department))}<div class="cell-sub">${e(userName(t.assignee))}</div></td><td>${e(phaseName[t.phase])} · ${t.status==='acknowledged'?'已签收':'待办理'}</td><td>${e(auditDate(t.due_at))} ${overdue(t)?'<span class="badge red">超时</span>':''}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">当前条件下无待办。</td></tr>'}
    </tbody></table></div></section>
    <section class="panel"><div class="panel-head"><h2>全流程留痕</h2><small>${audit.total} 条 · 最新在前</small></div><div class="panel-body">
    ${audit.rows.map(v=>`<article class="activity"><strong>${e(v.action)} ${v.number?`<button class="link small" data-open="${v.change_id}">${e(v.number)} · R${v.revision}</button>`:' · 流程配置'}</strong><p>${e(auditDate(v.created_at))} · ${e(deptName(v.department)||'系统')} · ${e(v.actor_name||'系统')} ${e(v.actor_id||'')}</p><p class="audit-detail">${e(v.detail)}</p></article>`).join('')||'<div class="empty">没有符合条件的处理记录。</div>'}
    </div><div class="panel-footer"><button data-action="audit-prev" ${audit.offset===0?'disabled':''}>上一页</button><span>第 ${Math.floor(audit.offset/audit.limit)+1} / ${Math.max(1,Math.ceil(audit.total/audit.limit))} 页</span><button data-action="audit-next" ${audit.offset+audit.limit>=audit.total?'disabled':''}>下一页</button></div></section>`;
}

function routePreview(route) {
  const participants = parse(S.detail.change.required_departments);
  const recipients = S.meta.routes[route][1].filter(d=>participants.includes(d)).map(deptName);
  return '业务接收部门：'+recipients.join('、')+'。提交部门、管理层和管理员可查阅。';
}


function departmentQueue() {
  const queues = {
    sales: ['客户申请与整改', ['draft','returned','ready'], 'overview'],
    engineering: ['待修订的受控文件', ['approved'], 'files'],
    procurement: ['采购在途与供应评估', ['assessing','executing'], 'stock'],
    planning: ['待安排工单与批次切换', ['assessing','executing'], 'stock'],
    production: ['现场执行与问题反馈', ['executing'], 'execution'],
    quality: ['执行问题与品质验证', ['executing','verification'], 'execution'],
    warehouse: ['库存核实与处置', ['assessing','executing'], 'stock'],
    finance: ['费用方案评估', ['assessing'], 'assessment'],
    management: ['待拍板与文件核准', ['management','ecn_review'], 'assessment']
  };
  const [title, stages, tab] = queues[S.data.user.department];
  const rows = S.data.changes.filter(c => stages.includes(c.status));
  return `<section class="panel"><div class="panel-head"><h2>${e(title)}</h2><small>${rows.length} 份相关变更</small></div><div class="panel-body">
    ${rows.map(c=>`<div class="file-row"><div class="file-info"><strong>${e(c.title)}</strong><small>${e(c.number)} · ${e(c.product)} · 交期 ${e(c.delivery_date)}</small></div><button class="link" data-open="${c.id}" data-section="${tab}">查看${icon('chevron')}</button></div>`).join('')||'<p class="muted-note">当前阶段暂无相关变更。</p>'}
    </div></section>`;
}
