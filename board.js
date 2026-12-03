const categories = ['My matches','Other jobs','Walk-ins','Talent network'];
const groups = categories.map(()=>[]);
function shortlisted(entry) {
  const score = entry.match?.score;
  return entry.match?.eligible !== false && Number.isFinite(score) && score >= 80 && score <= 100;
}
const details = new Map();
const query = document.querySelector('#query');
const route = document.querySelector('#route');
const cards = document.querySelector('#cards');
const nav = document.querySelector('nav');
let active = 0;
function node(tag, value, cls) {
  const el = document.createElement(tag);
  if(value) el.textContent = value;
  if(cls) el.className = cls;
  return el;
}
function link(label, url, cls) {
  const el = node('a',label,cls);
  el.href = url;
  if (!url.startsWith('mailto:')) { el.target='_blank'; el.rel='noopener noreferrer'; }
  return el;
}
function routeFor(row) {
  if (!row[5]) return 'Unavailable';
  if (!row[6]) return 'Email';
  if (row[6].startsWith('Employer')) return 'Company';
  return 'Job platform';
}
function card(row) {
  const [company,title,place,experience,note,url,source,other] = row;
  const panel = node('article', null, 'card');
  const org = node('div',null,'org');
  const initials = company.split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase();
  const mark=node('span',initials,'monogram');mark.setAttribute('aria-hidden','true');
  org.append(mark,document.createTextNode(company));
  panel.append(org,node('h3',title),node('div',place+' · '+experience,'meta'),node('p',note,'note'));
  const actions=node('div',null,'actions');
  const info = details.get(row);
  if (Number.isFinite(info.match?.score)) panel.append(node('strong',info.match.score+'% profile match'));
  if (info.match?.reason) panel.append(node('p',info.match.reason,'note'));
  else if (active===1) panel.append(node('p','Archived listing · No recorded match score','quiet'));
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  if (active===2 && info.endsOn && info.endsOn < today) actions.append(node('span','Walk-in concluded','quiet'));
  else if (!url) actions.append(node('span','Application link unavailable','quiet'));
  else if (!source) actions.append(link('Apply by email','mailto:'+url,'apply'));
  else {
    const label = source==='Employer'?'Apply on company site':source==='Employer directory'?'View company openings':active===3?'View talent network':'Apply via '+source;
    actions.append(link(label,url,'apply'));
    if(other) actions.append(link('Apply via Abekus',other,'secondary'));
  }
  if(info.sourceUrl && info.sourceUrl!==url) actions.append(link(info.source+' listing',info.sourceUrl,'secondary'));
  if(info.postUrl) actions.append(link('Channel post',info.postUrl,'secondary'));
  panel.append(actions);
  return panel;
}
function render() {
  const term=query.value.trim().toLowerCase();
  const rows=groups[active].filter(r=>r.slice(0,5).join(' ').toLowerCase().includes(term) && (active>1 || !route.value || routeFor(r)===route.value));
  cards.replaceChildren(...rows.map(card));
  if(!rows.length) cards.append(node('p',groups[active].length ? 'No matches for these search filters.' : active===1 ? 'No other Angular jobs.' : 'No listings in this category meet the 80% profile match threshold.','empty'));
  document.querySelector('#heading').textContent=['Jobs matching 80% or more','Other Angular jobs','Matching walk-ins','Matching talent networks'][active];
  document.querySelector('#total').textContent=rows.length+' of '+groups[active].length;
  route.parentElement.hidden=active>1;
  [...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
}
categories.forEach((label,i)=>{const b=node('button',label);b.append(node('small',String(groups[i].length)));b.onclick=()=>{active=i;query.value='';route.value='';render()};nav.append(b)});
query.addEventListener('input',render);
route.addEventListener('change',render);
const syncPanel = node('section');
syncPanel.setAttribute('aria-label','Channel sync status');
syncPanel.style.cssText='margin:16px 0;padding:14px 18px;border:1px solid #d9cfd2;border-radius:10px;background:#fff;display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 18px';
const syncLabel = node('strong','Channel sync');
const syncState = node('strong','Loading status…');
syncState.setAttribute('role','status');
const syncDetail = node('span','Daily at 9:00 AM IST');
syncDetail.style.cssText='font-size:14px;color:#554d51';
syncPanel.append(syncLabel,syncState,syncDetail);
const portalDetail=node('span',null,'quiet');
portalDetail.style.flexBasis='100%';
syncPanel.append(portalDetail);
nav.before(syncPanel);

const ist = new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
const firstRun = Date.parse('2026-12-04T09:00:00+05:30');
const dayMs = 86400000;
function updateSync(feed,now=Date.now()){
  const due = firstRun + Math.floor((now-firstRun)/dayMs)*dayMs;
  const cutoff = Date.parse(feed.checkedThrough);
  const attempt = feed.sync;
  const late = now>=firstRun && cutoff<due;
  let label = now<firstRun ? 'Initial archive loaded' : late ? 'Awaiting scheduled update' : 'Up to date';
  let detail = 'Coverage through '+ist.format(cutoff)+' IST';
  if (attempt && Date.parse(attempt.at)>=cutoff) {
    if (attempt.state==='partial') label='Partial scan';
    if (attempt.state==='failed') label='Scan failed';
    if (attempt.state==='complete' && !late) label='Sync complete';
    detail+=' · Last attempt '+ist.format(Date.parse(attempt.at))+' IST';
    if (attempt.state==='complete' && Number.isInteger(attempt.added)) detail+=' · '+attempt.added+' new';
    if (['failed','partial'].includes(attempt.state) && attempt.reason) detail+=' · '+attempt.reason;
  }
  if (late && now-due>=3600000) label+= label==='Awaiting scheduled update'?' — overdue':' · overdue';
  syncState.textContent=label;
  syncState.style.color=late || ['partial','failed'].includes(attempt?.state)?'#835013':'#265f4c';
  syncDetail.textContent=detail+' · Daily at 9:00 AM IST';
}
let currentFeed;

let lastFeed;
async function refreshFeed() {
  try {
    const response = await fetch('feed.json',{cache:'no-store'});
    if (!response.ok) throw new Error('Feed unavailable');
    const text = await response.text();
    if (text !== lastFeed) {
      const feed = JSON.parse(text);
      const types = ['job','job','walk-in','network'];
      details.clear();
      groups.forEach((group,i)=>{
        group.length=0;
        for(const entry of feed.entries.filter(e=>e.category===types[i] && (i===1 ? !shortlisted(e) : shortlisted(e)))) {
          group.push(entry.row);
          details.set(entry.row,entry);
        }
        nav.children[i].querySelector('small').textContent=group.length;
      });
      currentFeed=feed;
      lastFeed=text;
      render();
      document.querySelector('.edition').textContent='Checked through '+new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(feed.checkedThrough))+' IST';
    }
    updateSync(currentFeed);
    portalDetail.textContent=Object.entries(currentFeed.portalSync || {}).map(([name,v])=>name+' · '+v.status+' · '+v.added+' added · '+ist.format(new Date(v.checkedAt))+' IST').join('  |  ');
    document.querySelector('footer').textContent='Sources: TLZ IT Jobs, Indeed India and Naukri. Confirm availability with the employer.';
  } catch {
    syncState.textContent='Feed unavailable';
    syncState.style.color='#835013';
    syncDetail.textContent=currentFeed?'Last loaded coverage through '+ist.format(Date.parse(currentFeed.checkedThrough))+' IST':'Last scan status unavailable';
    document.querySelector('footer').textContent='The board will retry in one minute.';
  }
}
async function pollFeed(){
  await refreshFeed();
  setTimeout(pollFeed,60000);
}
pollFeed();
