
/* Paper/Excel intake: source -> candidates -> human review -> ECR draft. */
const IT={uid:null,list:[],current:null,draft:null,tab:'base',busy:false,settings:{},exportScope:'internal'};
const intakeBase={title:'变更主题',customer:'客户',product_name:'产品名称',product:'产品料号',external_number:'原始单号',reason:'变更原因',before_text:'变更前内容',after_text:'变更后内容',kind:'变更类型',delivery_date:'要求交期',effective_mode:'切换方式',effective_value:'切换条件'};
const intakeGroups={
 assessments:['部门评估',{department:'部门',opinion:'评估意见',decision:'原表结论',signer:'原表处理人',processed_at:'原表处理时间'}],
 stock:['存量',{stock_type:'存量类别',item:'对象/物料',quantity:'数量（未知留空）',unit:'单位',disposition:'处置方式',owner_department:'原表责任部门'}],
 approvals:['审批意见',{stage:'审批环节',department:'部门',decision:'原表结果',opinion:'审批意见',signer:'原表审批人',processed_at:'原表时间'}],
 receipts:['通知签收',{department:'部门',signer:'原表签收人',received_at:'原表签收时间',result:'原表签收结果'}],
 issues:['问题反馈',{department:'责任部门',title:'问题描述',status:'原表状态',resolution:'整改措施与结果'}],
 attachments:['附件索引',{name:'附件名称',description:'说明（索引不代表文件已上传）'}]};
const intakeStates={processing:'本地识别中',needs_review:'待人工核对',committed:'已生成ECR草稿'};
const navBeforeIntake=workspaceNav;
workspaceNav=function(){const menus=navBeforeIntake();return [...menus,['intake','file','纸质转 Excel']];};
const shellBeforeIntake=workspaceShell;
workspaceShell=function(){
 const shell=shellBeforeIntake();
 const button='<button class="nav-item '+(S.view==='intake'?'active':'')+'" data-view="intake" aria-label="纸质转 Excel">'+icon('file')+'<span class="nav-text">纸质转 Excel</span></button>';
 return shell.replace(/(<section class="nav-group"><p>资料与追溯<\/p>)/,'$1'+button);
};
const pageBeforeIntake=page;
page=function(){return S.view==='intake'?intakePage():pageBeforeIntake();};
const refreshBeforeIntake=refresh;
refresh=async function(){
 if(S.view==='intake'){const reply=await api('/api/intake');IT.list=reply.items;}
 await refreshBeforeIntake();
};
function intakeRole(value){
 const aliases={'业务':'sales','业务部':'sales','计划部':'planning','PMC':'planning','工程部':'engineering','仓库':'warehouse','物料部':'warehouse','品管':'quality','品管部':'quality'};
 return aliases[value]||Object.keys(S.meta.departments).find(d=>d===value||S.meta.departments[d].name===value)||value;
}
function intakeInput(key,label,value,attributes=''){
 const attr='data-intake-key="'+key+'" '+attributes;
 if(key.endsWith('department'))return '<label>'+e(label)+'<select '+attr+'>'+options([['','待核对'],...Object.entries(S.meta.departments).filter(([d])=>d!=='admin').map(([d,v])=>[d,v.name]),...(!S.meta.departments[intakeRole(value)]&&value?[[value,value+'（原表）']]:[])],intakeRole(value))+'</select></label>';
 if(key==='base.kind')return '<label>'+label+'<select '+attr+'>'+options([['','请选择'],...S.meta.kinds],value)+'</select></label>';
 if(key==='base.effective_mode')return '<label>'+label+'<select '+attr+'>'+options([['','请选择'],['batch','按批次'],['order','按订单'],['time','按时间']],({按批次:'batch',按订单:'order',按时间:'time'})[value]||value)+'</select></label>';
 const long=/reason|before_text|after_text|opinion|resolution|description|title/.test(key)&&key!=='base.title';
 return '<label class="'+(long?'intake-wide':'')+'">'+e(label)+(long?'<textarea '+attr+' rows="3" maxlength="5000">'+e(value)+'</textarea>':'<input '+attr+' type="'+(key==='base.delivery_date'?'date':key.endsWith('.quantity')?'number':'text')+'" '+(key.endsWith('.quantity')?'min="0" step="any"':'')+' value="'+e(value??'')+'">')+'</label>';
}
function intakeSource(item){
 const src=item.source||{},suffix=item.file_name.split('.').pop().toLowerCase();
 const image=['pdf','png','jpg','jpeg'].includes(suffix);
 return '<aside class="intake-source"><div class="panel-head"><h2>原始依据</h2><a href="/api/intake/'+item.id+'/file">下载原件</a></div><div class="panel-body">'+
 (image?'<label>查看原件页码<select id="intake-page">'+options(Array.from({length:Math.max(1,src.pages?.length||0)},(_,i)=>[i+1,'第 '+(i+1)+' 页']),1)+'</select></label><a id="intake-preview-link" href="/api/intake/'+item.id+'/pages/1" target="_blank" rel="noopener"><img id="intake-preview" src="/api/intake/'+item.id+'/pages/1" alt="原变更单第1页"></a>':
 '<details open><summary>原始表格与单元格</summary>'+(src.tables||[]).map(t=>'<h4>'+e(t.name)+'</h4><div class="table-scroll"><table>'+t.rows.slice(0,100).map(row=>'<tr>'+row.map(cell=>'<td title="'+e(cell.location)+'">'+e(cell.value)+'</td>').join('')+'</tr>').join('')+'</table></div>').join('')+'</details>')+
 '<p class="muted-note">识别方式：'+e(item.engine||'等待识别')+'</p><p class="intake-hash">SHA256 '+e(item.sha256)+'</p><details><summary>识别来源、方法与原始候选</summary><pre class="agent-json">'+e(JSON.stringify(item.extraction,null,2))+'</pre></details></div></aside>';
}
function intakeExportPanel(item){
 return '<section class="panel"><div class="panel-head"><h2>转换文件下载</h2><span class="badge '+(item.status==='committed'?'green':'amber')+'">'+(item.status==='committed'?'人工核对档案':'待人工核对')+' · V'+item.version+'</span></div><div class="panel-body"><p>下载七表 Excel、可编辑 Word、打印 PDF 或结构化 JSON。当前修改会先保存；导出资料不产生审批或库存确认。</p><div class="form-actions"><label>下载范围 <select id="intake-export-scope" aria-label="下载范围">'+options([['internal','内部资料（含原件字段）'],['external','对外脱敏（隐藏敏感内容）']],IT.exportScope||'internal')+'</select></label><button type="button" class="primary" data-intake-export="xlsx">导出 Excel</button><button type="button" data-intake-export="docx">导出 Word</button><button type="button" data-intake-export="pdf">导出 PDF</button><button type="button" data-intake-export="json">导出 JSON</button></div><small class="muted-note">纸质原件须先扫描或拍照上传。手写签名、规格和数量需对照原件核实；图片中的签名不会转成电子签字。</small></div></section>';
}
function intakeReview(item){
 const writable=item.can_edit,d=IT.draft||item.draft,base=IT.tab==='base';
 let content='';
 if(base){
  content='<div class="intake-field-grid">'+Object.entries(intakeBase).map(([k,label])=>{
   const required=['title','customer','product','reason','before_text','after_text','delivery_date','kind','effective_mode','effective_value'].includes(k);
   const source=item.extraction.provenance?.[k];
   return '<div class="'+(['reason','before_text','after_text'].includes(k)?'intake-wide':'')+'">'+intakeInput('base.'+k,label+(required?' *':''),d.base[k],required?'required':'')+(source?'<small class="intake-provenance">'+e(source.source)+' · '+e(source.method)+'</small>':'<small class="intake-provenance">'+(d.base[k]?'人工填写':'原件未提供或未识别，待补充')+'</small>')+'</div>';
  }).join('')+'</div>';
 }else{
  const [label,cols]=intakeGroups[IT.tab],rows=d[IT.tab]||[];
  content='<div class="intake-row-head"><p>'+label+'记录独立留存，原表签字与结论不计入本轮电子会签。</p>'+(writable?'<button type="button" data-intake-action="add-row">新增'+label+'</button>':'')+'</div>'+
   rows.map((r,i)=>'<article class="intake-row"><header><b>'+label+' '+(i+1)+'</b>'+(writable?'<button type="button" data-intake-action="remove-row" data-index="'+i+'">移除此行</button>':'')+'</header><div class="intake-field-grid">'+Object.entries(cols).map(([key,title])=>intakeInput(IT.tab+'.'+i+'.'+key,title,r[key])).join('')+'</div><p class="intake-provenance">来源：'+e(r.source||'人工补录')+' '+e(r.note||'')+'</p></article>').join('')+
   (!rows.length?'<div class="empty">未自动识别到确定的'+label+'记录，可对照原件补录；空白不代表已通过或数量为0。</div>':'');
 }
 const counts=Object.entries(intakeGroups).map(([k,[label]])=>[k,label+' '+(d[k]?.length||0)]);
 return heading('DOCUMENT INTAKE','逐项核对结构化数据',item.file_name+' · '+intakeStates[item.status],'<button data-intake-action="back">返回导入记录</button>')+
  '<div class="intake-notice"><b>先核对，再入库</b><p>原始值、人工修改及来源分别留存。确认后只生成ECR草稿；原件中的评估、存量、审批、签收及问题保留为历史结构化记录，不恢复电子签字，不直接确认当前库存或实际生效。</p></div>'+
  (item.error?'<p class="agent-warning">'+e(item.error)+'。你仍可对照原件手工填写。</p>':'')+
  (item.status==='processing'?'<div class="panel panel-body" role="status">正在本地提取文字和识别表单，请稍候；切页不影响后台任务。</div>':'')+
  (item.status==='committed'?'<div class="action-panel"><div><strong>已关联ECR草稿</strong><p>导入记录已锁定，业务审批按新单据继续。</p></div><button data-open="'+item.change_id+'">打开关联变更单</button></div>':'')+
  intakeExportPanel(item)+
  '<div class="intake-layout">'+intakeSource(item)+'<section class="panel intake-candidates"><form data-intake-form="review" novalidate><div class="intake-tabs" role="tablist">'+[['base','基础信息'],...counts].map(([key,label])=>'<button type="button" role="tab" aria-selected="'+(IT.tab===key)+'" data-intake-tab="'+key+'">'+label+'</button>').join('')+'</div><fieldset class="intake-fields" '+(!writable?'disabled':'')+'>'+content+'</fieldset>'+
  (writable?'<div class="intake-commit"><h3>生成草稿的业务设置</h3><div class="intake-field-grid"><label>工厂<select name="intake_factory">'+options(S.data.factories,IT.settings.factory||'慈溪工厂')+'</select></label><label>需求来源<select name="intake_source_type">'+options(S.data.user.department==='sales'?[['customer','客户需求'],['internal','内部需求']]:[['internal','内部需求']],IT.settings.source_type||(S.data.user.department==='sales'?'customer':'internal'))+'</select></label><label>场景<select name="intake_scenario">'+options(['生产中变更','返单变更'],IT.settings.scenario||'生产中变更')+'</select></label><label>返单关联原单<select name="intake_previous_id">'+options([['','请选择历史单'],...S.data.changes.map(c=>[c.id,c.number+' · '+c.product+' · R'+c.revision])],IT.settings.previous_id||'')+'</select></label><label>关联修订<input name="intake_previous_revision" type="number" min="1" value="'+e(IT.settings.previous_revision||'')+'" placeholder="返单时填写"></label><label>原件分发范围<select name="intake_route">'+options(Object.entries(S.meta.routes).filter(([key])=>key!=='notice').map(([key,v])=>[key,v[0]]),IT.settings.route||'customer')+'</select></label></div><label class="checkbox-row"><input type="checkbox" name="intake_material_impact" '+(IT.settings.material_impact?'checked':'')+'>涉及材料变更，强制采购和财务会签</label><label class="checkbox-row"><input type="checkbox" name="intake_demo" '+(IT.settings.demo?'checked':'')+'>该单仅用于演示</label><label class="checkbox-row"><input type="checkbox" name="intake_reviewed" '+(IT.settings.reviewed?'checked':'')+'>我已对照原件核对全部基础字段、历史明细、单位和分发范围</label><div class="form-error" role="alert"></div><div class="form-actions"><button type="submit" name="operation" value="save">保存核对进度</button><button type="submit" name="operation" value="commit" class="primary">确认并生成ECR草稿</button></div></div>':'')+'</form><details class="intake-boundaries"><summary>识别提醒与人工修改记录</summary><ul>'+(item.extraction.warnings||[]).map(w=>'<li>'+e(w)+'</li>').join('')+'</ul>'+item.reviews.map(r=>'<p>'+e(r.action)+' · V'+r.version+' · '+e(userName(r.actor_id))+' · '+e(dt(r.created_at))+'</p>').join('')+'</details></section></div>';
}
function intakePage(){
 if(IT.uid!==S.data.user.id){IT.uid=S.data.user.id;IT.current=null;IT.draft=null;IT.settings={};IT.exportScope='internal';}
 if(IT.current)return intakeReview(IT.current);
 const writable=!['management','admin'].includes(S.data.user.department);
 return heading('DOCUMENT INTAKE','纸质转 Excel 与电子文档','上传扫描件或电子单据，核对后下载 Excel、Word、PDF，或生成ECR草稿。','<a class="button" href="/api/intake/template">下载七表Excel模板</a>')+
  '<section class="panel"><div class="panel-head"><h2>上传原件并转换</h2><span class="badge blue">本地识别 · 人工复核</span></div><div class="panel-body"><p>上传后可导出 Excel、Word、PDF 或 JSON。覆盖客户、产品及料号、原因、变更前后、附件、部门评估、存量、审批、通知签收和问题反馈。PDF及图片在本机OCR，不发送给局域网Agent。</p>'+
  (writable?'<form data-intake-form="upload"><label class="intake-upload">选择纸质扫描件或电子变更单<input type="file" name="file" required accept=".pdf,.png,.jpg,.jpeg,.xlsx,.docx,.csv,.txt"><small>PDF / 图片 / XLSX / DOCX / CSV / TXT，单个8MB以内、PDF最多12页；Excel每个文件对应一张变更单。</small></label><div class="form-error" role="alert"></div><button class="primary">上传并识别</button></form>':'<p class="muted-note">管理层和管理员可审阅导入留痕；由有申请权限的业务部门账号上传和确认。</p>')+'</div></section>'+
  '<section class="panel"><div class="panel-head"><h2>导入记录</h2><button type="button" data-intake-action="reload">刷新记录</button></div><div class="panel-body">'+(IT.list.length?IT.list.map(r=>'<article class="intake-list-row"><div><b>'+e(r.file_name)+'</b><small>'+e(userName(r.user_id))+' · '+e(dt(r.created_at))+' · V'+r.version+'</small></div><span class="badge '+(r.status==='committed'?'green':'blue')+'">'+e(intakeStates[r.status])+'</span><button data-intake-open="'+r.id+'">'+(r.status==='committed'?'查看归档结构':'查看并核对')+'</button></article>').join(''):'<div class="empty">还没有导入记录。上传样单或使用Excel模板开始。</div>')+'</div></section>';
}
async function openIntake(id){IT.current=await api('/api/intake/'+id);IT.draft=structuredClone(IT.current.draft);IT.tab='base';IT.settings={...(IT.draft.setup||{})};render();}
function intakeCollect(){
 if(!IT.draft)return;
 document.querySelectorAll('[data-intake-form="review"] [name^="intake_"]').forEach(el=>{
  IT.settings[el.name.slice(7)]=el.type==='checkbox'?el.checked:el.value;
 });
 document.querySelectorAll('[data-intake-key]').forEach(el=>{
  const keys=el.dataset.intakeKey.split('.');let node=IT.draft;
  keys.slice(0,-1).forEach(k=>node=node[k]);node[keys.at(-1)]=keys.at(-1)==='quantity'?(el.value===''?null:Number(el.value)):el.value;
 });
}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-intake-export]');if(!b||IT.busy)return;
 const format=b.dataset.intakeExport,scope=document.querySelector('#intake-export-scope')?.value||'internal';
 IT.exportScope=scope; intakeCollect();IT.busy=true;S.submitting=true;b.disabled=true;
 const old=b.textContent;b.textContent='正在生成…';
 try{
  const id=IT.current.id;
  if(IT.current.can_edit){
   IT.draft.setup={...IT.settings};delete IT.draft.setup.reviewed;
   await api('/api/intake/'+id+'/save',{draft:IT.draft,expected_version:IT.current.version});
   await openIntake(id);
  }
  const response=await fetch('/api/intake/'+id+'/export?format='+format+'&scope='+scope+'&version='+IT.current.version,{credentials:'same-origin'});
  if(!response.ok){const error=await response.json();throw Error(error.error||'文件生成失败');}
  const blob=await response.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='单据转换-'+id+'-V'+IT.current.version+(scope==='external'?'-对外脱敏':'-内部')+'.'+format;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  toast('文件已生成并开始下载；核对状态已写入文件');
 }catch(err){toast(err.message,true);}
 finally{IT.busy=false;S.submitting=false;if(b.isConnected){b.disabled=false;b.textContent=old;}}
});
document.addEventListener('input',ev=>{if(ev.target.hasAttribute('data-intake-key'))intakeCollect();});
document.addEventListener('change',ev=>{
 if(ev.target.hasAttribute('data-intake-key'))intakeCollect();
 if(ev.target.name?.startsWith('intake_'))intakeCollect();
 if(ev.target.name==='intake_previous_id'){
  const old=S.data.changes.find(c=>c.id===Number(ev.target.value));
  if(old){IT.settings.previous_revision=old.revision;document.querySelector('[name="intake_previous_revision"]').value=old.revision;}
 }
 if(ev.target.id==='intake-page'){const url='/api/intake/'+IT.current.id+'/pages/'+ev.target.value;document.querySelector('#intake-preview').src=url;document.querySelector('#intake-preview-link').href=url;}
});
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-intake-action],[data-intake-open],[data-intake-tab]');if(!b||IT.busy)return;
 intakeCollect();
 try{
  if(b.dataset.intakeOpen){await openIntake(Number(b.dataset.intakeOpen));return;}
  if(b.dataset.intakeTab){IT.tab=b.dataset.intakeTab;render();return;}
  const action=b.dataset.intakeAction;
  if(action==='back'){IT.current=null;await refresh();return;}
  if(action==='reload'){await refresh();return;}
  if(action==='add-row'){IT.draft[IT.tab].push(Object.fromEntries(Object.keys(intakeGroups[IT.tab][1]).map(k=>[k,k==='quantity'?null:''])));render();return;}
  if(action==='remove-row'){IT.draft[IT.tab].splice(Number(b.dataset.index),1);render();return;}
 }catch(err){toast(err.message,true);}
});
document.addEventListener('submit',async ev=>{
 const form=ev.target.closest('[data-intake-form]');if(!form)return;ev.preventDefault();ev.stopImmediatePropagation();if(IT.busy)return;
 intakeCollect();IT.busy=true;S.submitting=true;const button=ev.submitter;if(button)button.disabled=true;
 const error=form.querySelector('.form-error');
 try{
  const f=new FormData(form);
  if(form.dataset.intakeForm==='upload'){
   const file=f.get('file');if(!file?.size||file.size>8*1024*1024)throw Error('请选择8MB以内的非空单据');
   const job=await api('/api/intake',{name:file.name,content:await fileBase64(file)});await openIntake(job.id);toast(job.reused?'相同原件已有记录，已打开':'已保存原件，正在本地识别');return;
  }
  const commit=button?.value==='commit';
  IT.draft.setup={...IT.settings};delete IT.draft.setup.reviewed;
  const data={...IT.settings,draft:IT.draft,expected_version:IT.current.version,reviewed:f.get('intake_reviewed')==='on',material_impact:f.get('intake_material_impact')==='on',demo:f.get('intake_demo')==='on',previous_id:f.get('intake_previous_id')?Number(f.get('intake_previous_id')):null,previous_revision:f.get('intake_previous_revision')?Number(f.get('intake_previous_revision')):null};
  if(commit&&!data.reviewed)throw Error('请先对照原件确认全部字段和明细');
  const result=await api('/api/intake/'+IT.current.id+'/'+(commit?'commit':'save'),data);
  await openIntake(IT.current.id);toast(commit?'ECR草稿已生成，历史签字不计为本轮审批':'核对进度已保存，原识别结果保留');
 }catch(err){if(error?.isConnected)error.textContent=err.message;else toast(err.message,true);}
 finally{IT.busy=false;S.submitting=false;if(button?.isConnected)button.disabled=false;}
},true);
let intakePolling=false;
setInterval(async()=>{
 if(intakePolling||IT.busy||S.view!=='intake'||!IT.current||IT.current.status!=='processing'||document.hidden)return;
 intakePolling=true;const id=IT.current.id,uid=S.data?.user.id;
 try{const row=await api('/api/intake/'+id);if(S.view!=='intake'||uid!==S.data?.user.id||IT.current?.id!==id)return;IT.current=row;IT.draft=structuredClone(row.draft);if(row.status!=='processing'){render();toast('识别完成，请逐项对照原件核对');}}
 catch(err){toast(err.message,true);}finally{intakePolling=false;}
},2000);
const overviewBeforeImport=overviewTab;
overviewTab=function(){
 const rows=S.detail.imported||[];
 return overviewBeforeImport()+rows.map(r=>'<section class="panel intake-imported"><div class="panel-head"><h2>原始单据结构化档案</h2><span class="badge amber">历史记录 · 不计为本轮签核</span></div><div class="panel-body"><p>'+e(r.file_name)+' · '+e(r.engine)+'</p>'+Object.entries(intakeGroups).map(([kind,[label,cols]])=>'<details><summary>'+label+' · '+r.data[kind].length+' 条</summary>'+r.data[kind].map(row=>'<dl>'+Object.entries(cols).map(([k,title])=>'<div><dt>'+e(title)+'</dt><dd>'+e(k.includes('department')?deptName(row[k]):row[k]??'未知')+'</dd></div>').join('')+'</dl>').join('')+'</details>').join('')+'<details><summary>原识别值与人工确认值</summary><pre class="agent-json">'+e(JSON.stringify({original:r.original,confirmed:r.data},null,2))+'</pre></details></div></section>').join('');
};

/* Report generation provides a visible receipt, applied filters, and redacted CSV. */
const versionsBeforeReceipt=versionsPage;
versionsPage=function(){
 const r=S.versionReport||{},message=r.generated_at?'<div id="report-result" class="report-receipt" role="status"><div><strong>报表已生成 · '+(r.changes||0)+' 次变更 / '+(r.versions||0)+' 个修订</strong><small>统计时间 '+e(auditDate(r.generated_at))+' · '+e(r.filters?.start||'不限起始')+' 至 '+e(r.filters?.end||'不限结束')+'</small></div><button type="button" data-report-download>下载脱敏报表 CSV</button></div>':'';
 return versionsBeforeReceipt().replace('<h3 class="section-title">',message+'<h3 class="section-title">');
};
document.addEventListener('submit',async ev=>{
 const form=ev.target.closest('form[data-form="versions"]');if(!form)return;
 ev.preventDefault();ev.stopImmediatePropagation();if(S.submitting)return;S.submitting=true;
 const button=ev.submitter,error=form.querySelector('.form-error');if(button){button.disabled=true;button.textContent='正在生成…';}
 try{
  if(error)error.textContent='';S.versionQuery=Object.fromEntries(new FormData(form));await loadVersions();render();
  document.querySelector('#report-result')?.scrollIntoView({block:'nearest',behavior:'smooth'});
  toast('报表已生成：'+S.versionReport.changes+' 次变更、'+S.versionReport.versions+' 个修订');
 }catch(err){if(error)error.textContent=err.message;toast(err.message,true);}
 finally{S.submitting=false;if(button?.isConnected){button.disabled=false;button.textContent='生成报表';}}
},true);
function reportCsv(report){
 const customers=[...new Set(report.rows.map(r=>r.customer))],products=[...new Set(report.rows.map(r=>r.product))];
 const rows=[['单号','客户（脱敏）','料号（脱敏）','修订','修订时间','阶段','受控文件数'],
 ...report.rows.map(r=>[r.number,'客户-'+String(customers.indexOf(r.customer)+1).padStart(3,'0'),'料号-'+String(products.indexOf(r.product)+1).padStart(3,'0'),'R'+r.revision,r.created,S.meta.statuses[r.status]||r.status,r.files.length]),
 ['说明','对外脱敏报表，不包含自由文本、附件名称、姓名、价格及订单/批次标识；详细差异请在授权工作台查看']];
 return '\ufeff'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
}
document.addEventListener('click',ev=>{
 if(!ev.target.closest('[data-report-download]'))return;
 const url=URL.createObjectURL(new Blob([reportCsv(S.versionReport)],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='变更历史脱敏报表_'+new Date().toLocaleDateString('sv-SE')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
});
