/* Student Learning Activities UI. Uses existing authenticated request(), esc(), modal(), and portal navigation. */
const activityUI={reviewStatus:'Pending',reviewOffset:0,reviewItems:new Map(),publicSequence:0,reviewSequence:0};
const activityUUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function activityDate(start,day){
 if(!start||!Number.isInteger(day))return '';
 const t=Date.parse(start);return Number.isFinite(t)?new Date(t+(day-1)*86400000).toISOString().slice(0,10):'';
}
function activityDateLabel(value){if(!value)return 'Not recorded';try{return academicDate(value)||value}catch{return value}}
function activityDayLabel(day){return Number.isInteger(day)&&day>=1&&day<=90?'Day '+day:'Outside course dates'}
function activityPhotoHTML(images){
 return '<div class="activity-photos">'+images.map((src,i)=>/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(src)?'<img src="'+esc(src)+'" alt="Activity photo '+(i+1)+'" loading="lazy" onclick="this.classList.toggle(\'activity-photo-expanded\')">':'').join('')+'</div>';
}
async function activityLoadPhotos(button,mode,id){
 if(!activityUUID.test(id)||!['own','admin','public'].includes(mode))return;
 const root=button.closest('.activity-media');if(!root)return;button.disabled=true;
 const path=(mode==='own'?'/my-activities/':mode==='admin'?'/admin/student-activities/':'/public/student-activities/')+id+'/photos';
 try{
  const data=await request('GET',undefined,path,mode!=='public');if(!root.isConnected)return;
  root.innerHTML=activityPhotoHTML(data.photos||[]);
 }catch(e){if(root.isConnected){button.disabled=false;button.textContent=e.status===404?'Photos unavailable':'Retry loading photos'}}
}
function activityPostHTML(p,mode,showStudent=false){
 const id=activityUUID.test(p.id)?p.id:'';
 const status=mode==='public'?'':'<span class="activity-status activity-'+esc(String(p.status).toLowerCase())+'">'+esc(p.status)+'</span>';
 const student=showStudent?'<div class="activity-student-name"><b>'+esc(p.name)+'</b> <small>'+esc(p.batch||'Batch not recorded')+'</small></div>':'';
 return '<article class="activity-post">'+student+'<header><div><span class="activity-tag">'+esc(p.category)+'</span> <small>'+esc(activityDayLabel(p.day))+' · '+esc(activityDateLabel(p.date))+'</small></div>'+status+'</header><h3>'+esc(p.title)+'</h3><p class="activity-description">'+esc(p.description).replace(/\n/g,'<br>')+'</p>'
 +(mode==='review'?'':p.photoCount&&id?'<div class="activity-media"><button class="btn light small '+(mode==='public'?'activity-auto-photo':'')+'" type="button" onclick="activityLoadPhotos(this,\''+mode+'\',\''+id+'\')">View '+Number(p.photoCount)+' photo'+(p.photoCount===1?'':'s')+'</button></div>':'<small class="muted">No photos attached</small>')
 +(p.created&&mode!=='public'?'<p class="muted">Submitted: '+esc(nepalTime(p.created))+'</p>':mode==='public'&&p.publishedAt?'<p class="muted">Published: '+esc(nepalTime(p.publishedAt))+'</p>':'')
 +(mode!=='public'&&p.reason?'<p class="activity-reason">Review: '+esc(p.reason)+'</p>':'')
 +(mode==='own'&&p.canWithdraw?'<button class="btn ghost small" type="button" onclick="withdrawActivity(\''+id+'\',this)">Withdraw post</button>':'')
 +(mode==='public'&&showStudent&&activityUUID.test(p.cardKey)?'<button class="btn light small" type="button" onclick="openPublicActivities(\''+p.cardKey+'\')">View 90-day timeline</button>':'')
 +(mode==='admin'?'<button class="btn small" type="button" onclick="reviewActivity(\''+id+'\')">'+(p.status==='Pending'?'Review post':'View decision')+'</button>':'')+'</article>';
}
function activityTimelineHTML(data,mode){
 const posts=data.posts||[],s=data.student;if(!s?.admissionDate)return '<p>Admission date not recorded. Contact the institute.</p>';
 const byDay=new Map();for(const p of posts){const day=Number(p.day);if(!byDay.has(day))byDay.set(day,[]);byDay.get(day).push(p)}
 const outside=posts.filter(p=>!Number.isInteger(p.day)||p.day<1||p.day>90);
 const days=[...byDay.keys()].filter(x=>x>=1&&x<=90).length;
 return '<div class="activity-summary"><div><small>Student</small><b>'+esc(s.name)+'</b><span>'+esc(s.batch||'Batch not recorded')+' · '+esc(studentCode({id:s.id}))+'</span></div><div><small>Activity days</small><b>'+days+' / 90</b><span>'+posts.length+' '+(mode==='public'?'approved ':'')+'posts</span></div></div>'
 +'<div class="activity-timeline">'+Array.from({length:90},(_,i)=>{
  const day=i+1,date=activityDate(s.admissionDate,day),items=byDay.get(day)||[];
  const caption=items.length?items.length+' post'+(items.length===1?'':'s'):date>localDate()?'Upcoming':'No posts';
  return '<details class="activity-day" '+(items.length&&day===Number(posts[0]?.day)?'open':'')+'><summary><b>Day '+day+'</b><span>'+esc(activityDateLabel(date))+'</span><small>'+esc(caption)+'</small></summary><div class="activity-day-body">'+(items.map(p=>activityPostHTML(p,mode)).join('')||'<p>No '+(mode==='public'?'approved ':'')+'activities for this day.</p>')+'</div></details>';
 }).join('')+'</div>'+(outside.length&&mode!=='public'?'<section class="panel"><h3>Posts outside current course dates</h3>'+outside.map(p=>activityPostHTML(p,mode)).join('')+'</section>':'');
}
async function activityResize(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Choose JPEG, PNG or WebP photos under 15 MB.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  img.src=url;await img.decode();
  for(const edge of [1500,1200,1000,800]){
   const canvas=document.createElement('canvas'),scale=Math.min(1,edge/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',.80);if(data.length<=800023)return data;
  }
  throw Error('Could not resize a photo. Choose a smaller image.');
 }finally{URL.revokeObjectURL(url)}
}
function activitySubmissionHTML(data){
 const s=data.student,end=data.courseEnd,max=end<data.today?end:data.today;
 if(!s.admissionDate||!end||max<s.admissionDate)return '<section class="panel"><p>Your course has not started or the admission date is missing. Ask the institute to update it.</p></section>';
 return '<section class="panel activity-submit"><h3>Post learning activity</h3><form id="activitySubmit"><div class="activity-form-grid"><label>Activity date<input name="date" type="date" value="'+esc(max)+'" min="'+esc(s.admissionDate)+'" max="'+esc(max)+'" required></label><label>Activity type<select name="category">'+data.categories.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label></div><p class="muted" id="activitySelectedDay"></p><label>Title<input name="title" maxlength="120" placeholder="e.g. First aid practical" required></label><label>What did you do or learn?<textarea name="description" rows="4" maxlength="3000" required placeholder="Write the practical tasks, experience and learning outcomes."></textarea></label><label>Activity photos (optional, maximum 4)<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><div id="activityLocalPhotos" class="activity-photos"></div><p class="activity-privacy-note">Do not upload patient records, medical details, private documents, phone numbers or identifiable residents without permission. Only approved posts become public.</p><label class="activity-check"><input name="publicConsent" type="checkbox" required> I agree to publish this activity, photos, my student name, ID, batch and course dates after Admin approval. Anyone may find my approved portfolio by my registered phone number or QR; my number will not be displayed.</label><label class="activity-check"><input name="mediaConsent" type="checkbox" required> I have permission to share any people shown and have removed private or sensitive information.</label><button class="btn" type="submit">Send for Admin approval</button><p id="activitySubmitStatus" role="status"></p></form></section>';
}
function wireActivitySubmission(data,root){
 const form=root.querySelector('#activitySubmit');if(!form)return;
 const picker=form.elements.photos,preview=root.querySelector('#activityLocalPhotos'),status=root.querySelector('#activitySubmitStatus'),submit=form.querySelector('[type=submit]');
 let selected=[],selectionVersion=0,preparing=false;
 const day=()=>{const n=Math.round((Date.parse(form.elements.date.value)-Date.parse(data.student.admissionDate))/86400000)+1;root.querySelector('#activitySelectedDay').textContent=activityDayLabel(n)};
 form.elements.date.onchange=day;day();
 picker.onchange=async()=>{
  const v=++selectionVersion;selected=[];preparing=false;submit.disabled=false;preview.innerHTML='';status.textContent='';const files=[...picker.files];
  if(files.length>4){picker.value='';status.textContent='Select up to 4 photos.';return}
  preparing=true;submit.disabled=true;
  try{const result=await Promise.all(files.map(activityResize));if(v!==selectionVersion||!form.isConnected)return;selected=result;preview.innerHTML=activityPhotoHTML(result)}
  catch(e){if(v===selectionVersion){picker.value='';status.textContent=e.message}}
  finally{if(v===selectionVersion){preparing=false;submit.disabled=false}}
 };
 form.onsubmit=async e=>{
  e.preventDefault();if(preparing||submit.disabled)return;submit.disabled=true;status.textContent='Uploading and submitting…';
  const f=form.elements;
  try{
   await request('POST',{date:f.date.value,category:f.category.value,title:f.title.value,description:f.description.value,photos:selected,publicConsent:f.publicConsent.checked,mediaConsent:f.mediaConsent.checked},'/my-activities');
   if(!form.isConnected)return;toast('Activity submitted. It is private until Admin approves.');renderOwnActivities();
  }catch(err){status.textContent=err.message;submit.disabled=false}
 };
}
async function renderOwnActivities(){
 if(currentUser?.role!=='user')return;
 head('Learning activities','Day 1–90 · Practical & daily activities');
 const view=$('#view');view.innerHTML=pageHeading('Learning activities','Post and track your training experience.',btn('Refresh','renderOwnActivities()','light')+btn('Public activities','openPublicActivities()','light'))+'<div id="ownActivityRoot"><p>Loading…</p></div>';
 const root=$('#ownActivityRoot'),actor=currentUser;
 try{
  const data=await request('GET',undefined,'/my-activities');
  if(!root.isConnected||currentUser!==actor)return;
  if(!data.linked){root.innerHTML='<section class="panel"><h3>Link your student record first</h3><p>Ask the institute to link this account to your student record.</p></section>';return}
  root.innerHTML=activitySubmissionHTML(data)+'<section class="panel activity-history"><h3>My 90-day activity timeline</h3><p class="muted">Pending and rejected posts are visible only to you and administrators.</p>'+activityTimelineHTML(data,'own')+'</section>';
  wireActivitySubmission(data,root);trackPersonal('My learning activities');
 }catch(e){if(root.isConnected)root.textContent='Could not load activities. '+e.message}
}
async function withdrawActivity(id,button){
 if(currentUser?.role!=='user'||!activityUUID.test(id)||!confirm('Withdraw this post? It will no longer be public.'))return;
 button.disabled=true;try{await request('PUT',{},'/my-activities/'+id+'/withdraw');toast('Post withdrawn.');renderOwnActivities()}catch(e){toast(e.message,true);button.disabled=false}
}
function refreshActivityCount(){
 if(!ready||!isPortalAdmin()||document.hidden)return;
 const actor=currentUser;request('GET',undefined,'/admin/student-activities?count=1').then(({count})=>{const el=$('#activityRequestCount');if(el&&actor===currentUser)el.textContent=count||''}).catch(()=>{});
}
function renderActivityReview(){
 if(!isPortalAdmin())return;
 head('Activity approvals','Student learning portfolios');
 $('#view').innerHTML=pageHeading('Activity approvals','Review student posts before publishing.',btn('Refresh','loadActivityReview()','light')+btn('Public activities','openPublicActivities()','light'))+
 '<section class="panel"><div class="activity-filter"><label>Status<select id="activityReviewStatus"><option>Pending</option><option>Approved</option><option>Rejected</option><option>Withdrawn</option><option>All</option></select></label><b id="activityPendingCount"></b></div><div id="activityReviewList">Loading…</div><div id="activityReviewPages"></div></section>';
 const select=$('#activityReviewStatus');select.value=activityUI.reviewStatus;select.onchange=()=>{activityUI.reviewStatus=select.value;activityUI.reviewOffset=0;loadActivityReview()};loadActivityReview();
}
async function loadActivityReview(){
 if(!isPortalAdmin()||page!=='activityreview')return;
 const root=$('#activityReviewList'),sequence=++activityUI.reviewSequence,actor=currentUser;if(!root)return;
 root.textContent='Loading…';
 try{
  const data=await request('GET',undefined,'/admin/student-activities?status='+encodeURIComponent(activityUI.reviewStatus)+'&offset='+activityUI.reviewOffset);
  if(!root.isConnected||sequence!==activityUI.reviewSequence||actor!==currentUser)return;
  $('#activityPendingCount').textContent=data.count+' pending';$('#activityRequestCount').textContent=data.count||'';
  activityUI.reviewItems=new Map(data.posts.map(p=>[p.id,p]));
  root.innerHTML=data.posts.map(p=>activityPostHTML(p,'admin',true)).join('')||'<p>No posts in this status.</p>';
  $('#activityReviewPages').innerHTML='<div class="activity-filter">'+(activityUI.reviewOffset?'<button class="btn light small" onclick="activityReviewPage(-30)">Previous</button>':'')+(data.more?'<button class="btn light small" onclick="activityReviewPage(30)">Next</button>':'')+'</div>';
 }catch(e){if(root.isConnected&&sequence===activityUI.reviewSequence)root.textContent='Could not load activity approvals. '+e.message}
}
function activityReviewPage(delta){activityUI.reviewOffset=Math.max(0,activityUI.reviewOffset+delta);loadActivityReview()}
async function reviewActivity(id){
 if(!isPortalAdmin()||!activityUUID.test(id))return;const p=activityUI.reviewItems.get(id);if(!p)return;
 modal('Activity review', '<div id="activityReviewModal">'+activityPostHTML(p,'review',false)+'<p><b>'+esc(p.name)+'</b> · '+esc(p.batch||'')+' · '+esc(studentCode({id:p.studentId}))+'</p>'
 +'<p>Status: <b>'+esc(p.status)+'</b>'+(p.reviewer?' · Reviewed by '+esc(p.reviewer):'')+'</p>'+(p.reason?'<p>Reason: '+esc(p.reason)+'</p>':'')+
 '<div id="activityReviewMedia">'+(p.photoCount?'Loading '+p.photoCount+' photo(s)…':'No photos attached.')+'</div>'+
 (p.status==='Pending'?'<label class="activity-check"><input id="activityVerified" type="checkbox" disabled> I reviewed the full post and all photos. Publication consent and permission are appropriate; no private or sensitive information is exposed.</label><div class="activity-filter"><button id="activityApproveBtn" class="btn" disabled>Approve & publish</button><button class="btn light" id="activityRejectBtn">Reject</button></div>':p.status==='Approved'?'<button class="btn ghost" id="activityRevokeBtn">Remove from public</button>':'')+'<p id="activityReviewMessage" role="status"></p></div>');
 const root=$('#activityReviewModal'),actor=currentUser,verified=root.querySelector('#activityVerified'),approve=root.querySelector('#activityApproveBtn'),media=root.querySelector('#activityReviewMedia');
 let mediaReady=false;
 async function decide(decision){
  const reason=decision==='Approved'?'':prompt(decision==='Rejected'?'Reason for rejection':'Reason for removal from public')?.trim();
  if(decision!=='Approved'&&!reason)return;
  if(decision==='Approved'&&(!mediaReady||!verified?.checked||approve.disabled||!confirm('Publish this post and its photos publicly?')))return;
  root.querySelectorAll('button,input').forEach(x=>x.disabled=true);
  try{await request('PUT',{decision,reason,verified:verified?.checked===true},'/admin/student-activities/'+id);if(root.isConnected){closeModal();toast(decision==='Approved'?'Published publicly.':'Post updated.');loadActivityReview();refreshActivityCount()}}
  catch(e){if(root.isConnected){root.querySelector('#activityReviewMessage').textContent=e.message;root.querySelectorAll('button,input').forEach(x=>x.disabled=false);if(verified)verified.disabled=!mediaReady;if(approve)approve.disabled=!mediaReady||!verified.checked}}
 }
 if(verified)verified.onchange=()=>approve.disabled=!verified.checked;
 if(approve)approve.onclick=()=>decide('Approved');
 const reject=root.querySelector('#activityRejectBtn'),revoke=root.querySelector('#activityRevokeBtn');if(reject)reject.onclick=()=>decide('Rejected');if(revoke)revoke.onclick=()=>decide('Withdrawn');
 try{
  if(p.photoCount){
   const {photos}=await request('GET',undefined,'/admin/student-activities/'+id+'/photos');if(!root.isConnected||actor!==currentUser)return;
   if(!Array.isArray(photos)||photos.length!==p.photoCount)throw Error('Some photos are unavailable.');
   media.innerHTML=activityPhotoHTML(photos);const images=[...media.querySelectorAll('img')];if(images.length!==photos.length)throw Error('Invalid photos.');
   await Promise.all(images.map(x=>x.decode()));
  }
  if(root.isConnected){mediaReady=true;if(verified)verified.disabled=false;}
 }catch(e){if(root.isConnected){media.textContent='Could not open every photo. Approval is disabled.';if(verified)verified.disabled=true}}
}
const activityPublicObservers=new WeakMap();
function activityAutoPhotos(root){
 activityPublicObservers.get(root)?.disconnect();
 if(!('IntersectionObserver' in window))return;
 const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);if(e.target.isConnected&&!e.target.disabled)e.target.click();}},{root:root.closest('#activityPublicView')||root.closest('#certificateView')||null,rootMargin:'80px'});
 activityPublicObservers.set(root,observer);root.querySelectorAll('.activity-auto-photo').forEach(el=>observer.observe(el));
}
function activityPublicKey(){
 const m=/^#student-activities(?:=([0-9a-f-]{36}))?$/.exec(location.hash);return m?(m[1]&&activityUUID.test(m[1])?m[1]:''):null;
}
function openPublicActivities(key=''){
 const target='#student-activities'+(activityUUID.test(key)?'='+key:'');if(location.hash===target)showPublicActivities();else location.hash=target;
}
function closePublicActivities(){
 history.replaceState(null,'',location.pathname+location.search);const root=$('#activityPublicView');root.hidden=true;const results=root.querySelector('#activityPublicResults');activityPublicObservers.get(results)?.disconnect();results.replaceChildren();activityUI.publicSequence++;
}
async function showPublicActivities(){
 const key=activityPublicKey(),root=$('#activityPublicView');if(!root)return;
 if(key===null){root.hidden=true;return}
 root.hidden=false;root.scrollTop=0;
 const form=root.querySelector('#activityPublicSearch');form.onsubmit=async e=>{
  e.preventDefault();const phone=form.elements.phone.value.trim();form.elements.phone.value='';await loadPublicActivityResults('search',phone);
 };
 loadPublicActivityResults(key?'student':'feed',key);
}
async function loadPublicActivityResults(mode,value='',offset=0){
 const root=$('#activityPublicResults'),panel=$('#activityPublicView'),sequence=++activityUI.publicSequence;if(!root||panel.hidden)return;
 activityPublicObservers.get(root)?.disconnect();root.innerHTML='<p role="status">Loading approved activities…</p>';
 try{
  const data=mode==='search'?await request('POST',{phone:value},'/public/student-activities/search',false):
   mode==='student'?await request('GET',undefined,'/public/student-activities/student/'+value,false):
   await request('GET',undefined,'/public/student-activities?offset='+offset,false);
  if(sequence!==activityUI.publicSequence||panel.hidden)return;
  if(mode==='feed'){
   root.innerHTML='<h2>Latest approved activities</h2>'+((data.posts||[]).map(p=>activityPostHTML(p,'public',true)).join('')||'<p>No publicly approved activities yet.</p>')+
    '<div class="activity-filter">'+(offset?'<button class="btn light" onclick="loadPublicActivityResults(\'feed\',\'\','+Math.max(0,offset-12)+')">Previous</button>':'')+(data.more?'<button class="btn light" onclick="loadPublicActivityResults(\'feed\',\'\','+(offset+12)+')">Next</button>':'')+'</div>';
  }else if(data.student){
   root.innerHTML='<h2>90-day learning timeline</h2>'+activityTimelineHTML(data,'public');
  }else root.innerHTML='<p>No matching publicly approved activity portfolio. Check the full student phone number or contact the institute.</p>';
  activityAutoPhotos(root);
 }catch(e){if(sequence===activityUI.publicSequence&&!panel.hidden)root.textContent='Could not load activities. '+e.message}
}
async function loadQRActivities(key,root){
 if(!root||!activityUUID.test(key))return;
 try{
  const data=await request('GET',undefined,'/public/student-activities/student/'+key,false);
  if(root.isConnected&&certificateLookup()===key){root.innerHTML=data.student?activityTimelineHTML(data,'public'):'<p>No approved activities yet.</p>';activityAutoPhotos(root);}
 }catch(e){if(root.isConnected)root.textContent='Activities are not available right now.'}
}
window.addEventListener('hashchange',showPublicActivities);
