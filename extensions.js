'use strict';

function flowNames(groups) {
  return groups.map(group=>group.map(deptName).join('、')).join(' → ');
}
function policyEditor() {
  const depts=Object.keys(S.meta.departments).filter(d=>!['management','admin'].includes(d));
  return `<section class="panel"><div class="panel-head"><h2>工厂与会签规则</h2></div><div class="panel-body">
  <form data-form="plant"><div class="form-grid">
  <div class="field"><label for="plant-name">工厂名称</label><input name="factory" id="plant-name" list="plant-names" value="${e(S.data.factories[0])}" required><datalist id="plant-names">${options(S.data.factories,'')}</datalist></div>
  ${selectField('kind','适用变更类型',S.meta.kinds,S.meta.kinds[0])}${selectField('condition','流转条件',['全部','生产中变更','返单变更','交期三天内','简单变更','复杂变更'],'全部')}
  <div class="field full"><label for="plant-stages">会签批次（每行一批，同批部门用顿号隔开）</label><textarea name="groups" id="plant-stages" required></textarea><small>可用部门：${depts.map(d=>e(S.meta.departments[d].short)).join('、')}。依次匹配场景、紧急交期、复杂程度和“全部”。</small></div>
  <div class="field full"><label for="plant-fields">附加必填项（每行填写“部门：字段一、字段二”）</label><textarea id="plant-fields" name="fields"></textarea></div>
  <div class="field full"><label for="plant-notify">额外通知部门（提交与发布时站内通知，用顿号隔开）</label><input name="notify" id="plant-notify"></div></div>
  <div class="form-error" role="alert"></div><div class="form-actions"><button type="submit" class="primary">保存工厂规则</button></div></form>
  <h3 class="section-title">已配置规则</h3>${S.data.factory_rules.map(r=>`<p>${e(r.factory)} · ${e(r.kind)} · ${e(r.condition)}<br>${e(flowNames(r.groups))}</p>`).join('')||'<p class="muted-note">尚未设置工厂覆盖规则，采用下方通用配置。</p>'}
  </div></section>`;
}
function loadPlant() {
  const f=document.querySelector('form[data-form="plant"]');if(!f)return;
  const value=n=>f.elements[n].value;
  const rule=S.data.factory_rules.find(r=>r.factory===value('factory')&&r.kind===value('kind')&&r.condition===value('condition'));
  const short=d=>S.meta.departments[d].short;
  f.elements.groups.value=(rule?.groups||[S.data.settings.templates[value('kind')]]).map(g=>g.map(short).join('、')).join('\n');
  f.elements.fields.value=Object.entries(rule?.fields||{}).map(([d,names])=>short(d)+'：'+names.join('、')).join('\n');
  f.elements.notify.value=(rule?.notify||[]).map(short).join('、');
}
function parsePlant(data) {
  const split=s=>s.split(/[、,，]/).map(v=>v.trim()).filter(Boolean);
  const dept=v=>{const key=Object.keys(S.meta.departments).find(d=>[d,S.meta.departments[d].short,deptName(d)].includes(v));if(!key)throw Error('无法识别部门 '+v);return key;};
  const fields={};
  for(const row of data.fields.split('\n').filter(s=>s.trim())) {
    const m=row.match(/^([^:：]+)[:：](.+)$/);if(!m)throw Error('必填项格式应为 部门：字段');
    fields[dept(m[1].trim())]=split(m[2]);
  }
  return {...data,fields,groups:data.groups.trim().split('\n').filter(s=>s.trim()).map(s=>split(s).map(dept)),notify:split(data.notify).map(dept)};
}
function inventoryPage() {
  return heading('INVENTORY SNAPSHOTS','库存数据接入','按工厂、料号及采集时间匹配库存。提交 ECR 时冻结快照，各部门独立核实数量和处置方案。')+
  `<section class="panel"><div class="panel-head"><h2>导入库存快照</h2></div><div class="panel-body"><form data-form="feed">
  <div class="form-grid"><div class="field full"><label for="inventory-file">选择 WMS 导出的 JSON 文件</label><input id="inventory-file" type="file" accept=".json,application/json"></div>
  <div class="field full"><label for="feed-body">快照内容</label><textarea id="feed-body" name="body" rows="14" required></textarea></div></div>
  <button type="button" data-action="sample-feed">填入合成示例</button><div class="form-error" role="alert"></div>
  <div class="form-actions"><button type="submit" class="primary">保存快照</button></div></form></div></section>`;
}
function sampleFeed() {
  const product='YL-DEMO-CAT6', captured=new Date().toISOString();
  return {factory:'慈溪工厂',product,source:'合成 WMS 示例',snapshot:'DEMO-'+captured,captured,
    lines:[['原材料','新版瓦楞纸板',120,'张','可用',180],['采购在途','新版瓦楞纸板',80,'张','在途'],['在制品','待包装线缆',30,'箱','在制'],['半成品','裸缆卷',18,'卷','待检'],['成品','旧版包装成品',12,'箱','冻结']].map(([category,item,quantity,unit,state,required])=>({category,item,quantity,unit,state,required}))};
}
function smartTab() {
  const d=S.detail,a=d.analysis,p=a.prediction;
  const groups=d.policy.groups||[parse(d.change.required_departments)];
  return `<h3 class="section-title">风险与待核实事项</h3><p class="muted-note">${e(a.explanation)}</p>
  <div class="smart-risk-grid">${a.signals.map(r=>`<article class="smart-risk-item"><header><span class="risk-dot ${e(r.level)}"></span><h4>${e(r.title)}</h4><span>${{high:'需优先核实',medium:'需复核',low:'提示'}[r.level]||'提示'}</span></header><p><b>判断依据</b>${e(r.basis)}</p><p><b>处理建议</b>${e(r.advice)}</p></article>`).join('')}</div>
  ${a.cost_basis?'<p class="muted-note">成本测算口径：'+e(a.cost_basis.formula)+'，币种 '+e(a.cost_basis.currency)+'。测算记录与审批结论分别保存。</p>':''}
  <h3 class="section-title">类型识别与审核路线</h3><div class="reason">申报为 ${e(d.change.kind)}，模型建议 <b>${e(p.kind)}</b>。最相近示例“${e(p.example||'无匹配')}”，文本相似度 ${p.score}，重合特征：${e(p.words.join('、')||'无')}。</div>
  <dl class="meta-grid"><div><dt>复杂程度</dt><dd>${e(a.complexity)} · ${e(a.reasons.join('；'))}</dd></div><div><dt>建议会签顺序</dt><dd>${e(flowNames(a.route))}</dd></div><div><dt>本单配置路线 · ${e(d.policy.rule_condition||'历史规则')}</dt><dd>${e(flowNames(groups))}</dd></div></dl>
  <h3 class="section-title">前后文本差异</h3><div class="reason">${a.diff.map(v=>e(v.old||'∅')+' → '+e(v.new||'∅')).join('；')||'前后文本一致，请核查差异说明。'}</div><h3 class="section-title">库存核查与处置建议</h3>${a.actions.map(s=>`<div class="file-row"><div class="file-info"><strong>${e(s.item)} · ${e(s.plan)}</strong><small>${e(s.basis)} · ${e(deptName(s.department))}</small></div></div>`).join('')}
  <h3 class="section-title">原始建议与人工复核</h3>${d.advice_records.map(r=>{const v=parse(r.proposal),signed=d.assessments.find(x=>x.advice_id===r.id);return `<details class="issue"><summary>R${r.revision} · ${e(userName(r.user_id))} · ${dt(r.created_at)} · ${signed?'已复核':'生成草稿'}</summary>${adviceAudit(v.audit)}${Object.entries(v.drafts).map(([k,value])=>`<p><b>${e(k)}</b><br>建议：${e(value)}${signed?'<br>签核：'+e(parse(signed.fields)[k]||'未填写'):''}</p>`).join('')}${signed?'<p>最终意见：'+e(signed.opinion)+'</p>':''}</details>`}).join('')||'<p class="muted-note">责任人在评估表中可生成建议、修改或自行填写。已生成的草稿保留在此。</p>'}`;
}
function inventorySource() {
  const snap=S.detail.inventory;
  if(!snap)return '<p class="muted-note">本修订未匹配到库存快照，采用责任部门核实的数据。</p>';
  return `<h3 class="section-title">库存来源 · ${e(snap.source)}</h3><p>${e(snap.external_id)} · 采集于 ${e(auditDate(snap.captured))}</p>
  <div class="table-scroll"><table><thead><tr><th>类别 / 对象</th><th>状态</th><th>来源数量</th><th>需求量</th></tr></thead><tbody>${snap.lines.map(r=>`<tr><td>${e(r.category)} · ${e(r.item)}</td><td>${e(r.state)}</td><td>${e(r.quantity)} ${e(r.unit)}</td><td>${r.required==null?'未知':e(r.required)+' '+e(r.unit)}</td></tr>`).join('')}</tbody></table></div>`;
}
function versionsPage() {
  const r=S.versionReport||{changes:0,versions:0,rows:[],frequency:{}};
  const q=S.versionQuery||{};
  const opts=k=>[['','全部'],...new Set(S.data.changes.map(c=>c[k]))];
  return heading('CHANGE HISTORY','历史与版本报表','按修订首次留痕日期统计。申请次数按单号去重，文件版本单独列出。')+
  `<section class="panel"><div class="panel-body"><form class="audit-filters" data-form="versions">
  ${selectField('customer','客户',opts('customer'),q.customer)}${selectField('product','料号',opts('product'),q.product)}
  <div class="field"><label for="rep-start">开始日期</label><input type="date" id="rep-start" name="start" value="${e(q.start)}"></div>
  <div class="field"><label for="rep-end">结束日期</label><input type="date" id="rep-end" name="end" value="${e(q.end)}"></div>
  <div class="field full"><label for="rep-query">自然语言查询</label><input id="rep-query" name="q" value="${e(q.q)}" placeholder="查一下 YL-DEMO-CAT6 近半年改过几次、改了什么"></div><button class="primary">生成报表</button><div class="form-error" role="alert"></div></form>
  <h3 class="section-title">${r.changes} 次变更 · ${r.versions} 个 ECR 修订</h3><p>${Object.entries(r.frequency).map(([k,n])=>e(k)+' '+n+' 次').join('　')}</p></div></section>
  <section class="panel"><div class="panel-head"><h2>产品版本迭代</h2></div><div class="panel-body">${r.rows.map(v=>`<article class="issue"><h3>${e(v.product)} · <button class="link" data-open="${v.id}">${e(v.number)} R${v.revision}</button></h3><p>${e(v.customer)} · ${e(v.factory)} · ${e(auditDate(v.created))}</p><div class="diff-grid"><div class="diff"><h3>变更前</h3>${e(v.before)}</div><div class="diff after"><h3>变更后</h3>${e(v.after)}</div></div>${v.files.map(d=>`<p>${e(d.name)} · ${e(d.old)} → ${e(d.new)}</p>`).join('')}</article>`).join('')||'<div class="empty">所选范围没有匹配的修订。</div>'}</div></section>`;
}
async function loadVersions(){S.versionReport=await api('/api/reports/versions?'+new URLSearchParams(S.versionQuery||{}));}


function closureRules(){
  return `<section class="panel"><div class="panel-head"><h2>重审、超时与结案规则</h2></div><div class="panel-body">
  <details class="issue"><summary>退回后怎样重新审批？</summary><p>假设库存和客户要求在整改期间可能变化。销售发起人或销售协调人按整改待办修改原单，保存产生 R+1。新修订按重新提交时的规则全员重审，旧意见、建议及存量快照保留。这样会增加签核工作量，也能防止沿用过期结论。部门否决立即取消本轮未办任务；正式文件仅需校正时由工程修订，明确否决则整单退回。</p></details>
  <details class="issue"><summary>签字后忘记执行怎样处理？</summary><p>假设本机服务持续运行，按自然小时计时。默认评估、核准与销售整改 24 小时，工程制文、发布、执行与品质验证 48 小时。服务每 15 秒检查，超时提醒当前办理人并升级管理层，默认间隔 4 小时。管理层可记录原因后同部门转交；原办理人失去权限。服务恢复时补查仍超时的任务。超时继续保留待办，签收后仍须反馈执行。</p></details>
  <details class="issue"><summary>谁能够关闭变更？</summary><p>假设品质部门承担独立验证。各执行部门反馈完成、旧存量处置结束、问题经品质复核关闭、切换实际生效后，品质验证待办的办理人方可结案。验证失败会指定责任部门、重开执行并登记问题；整改后再次验证。管理员只读，保留原签核责任。</p></details>
  </div></section>`;
}


function adviceAudit(audit) {
  if(!audit)return '<p class="muted-note">此条历史建议未保存算法版本与输入快照。</p>';
  return '<details class="issue"><summary>查看算法、阈值及输入快照</summary><p>'+
    e(audit.engine)+' · '+e(audit.version)+'</p><p>'+e(audit.method)+'</p><p>'+
    '分类相似度阈值 '+e(audit.thresholds.classification_similarity)+
    '；交期提示 '+e(audit.thresholds.delivery_days)+' 天；库存时效 '+
    e(audit.thresholds.inventory_age_hours)+' 小时。</p><p>'+e(audit.score_meaning)+
    '</p><pre class="audit-snapshot">'+e(JSON.stringify({
      input:audit.input_snapshot,stock:audit.stock_snapshot,cost:audit.cost_snapshot, cost_formula:audit.cost_formula,
      inventory_snapshot_id:audit.inventory_snapshot_id,workflow:audit.workflow_snapshot
    },null,2))+'</pre><p>'+e(audit.authority)+'</p></details>';
}
