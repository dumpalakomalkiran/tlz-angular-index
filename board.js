const categories = ['Job listings','Walk-ins','Talent network'];
const groups = [[],[],[]];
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
  const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  if (active===1 && info.endsOn && info.endsOn < today) actions.append(node('span','Walk-in concluded','quiet'));
  else if (!url) actions.append(node('span','Application link unavailable','quiet'));
  else if (!source) actions.append(link('Apply by email','mailto:'+url,'apply'));
  else {
    const label = source==='Employer'?'Apply on company site':source==='Employer directory'?'View company openings':active===2?'View talent network':'Apply via '+source;
    actions.append(link(label,url,'apply'));
    if(other) actions.append(link('Apply via Abekus',other,'secondary'));
  }
  if(info.postUrl) actions.append(link('Channel post',info.postUrl,'secondary'));
  panel.append(actions);
  return panel;
}
function render() {
  const term=query.value.trim().toLowerCase();
  const rows=groups[active].filter(r=>r.slice(0,5).join(' ').toLowerCase().includes(term) && (active!==0 || !route.value || routeFor(r)===route.value));
  cards.replaceChildren(...rows.map(card));
  if(!rows.length) cards.append(node('p','No matches. Try another search or application route.','empty'));
  document.querySelector('#heading').textContent=['Job listings','Walk-ins','Talent network'][active];
  document.querySelector('#total').textContent=rows.length+' of '+groups[active].length;
  route.parentElement.hidden=active!==0;
  [...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
}
categories.forEach((label,i)=>{const b=node('button',label);b.append(node('small',String(groups[i].length)));b.onclick=()=>{active=i;query.value='';route.value='';render()};nav.append(b)});
query.addEventListener('input',render);
route.addEventListener('change',render);
let lastFeed;
async function refreshFeed() {
  try {
    const response = await fetch('feed.json',{cache:'no-store'});
    if (!response.ok) throw new Error('Feed unavailable');
    const text = await response.text();
    if (text !== lastFeed) {
      const feed = JSON.parse(text);
      const types = ['job','walk-in','network'];
      details.clear();
      groups.forEach((group,i)=>{
        group.length=0;
        for(const entry of feed.entries.filter(e=>e.category===types[i])) {
          group.push(entry.row);
          details.set(entry.row,entry);
        }
        nav.children[i].querySelector('small').textContent=group.length;
      });
      lastFeed=text;
      render();
      document.querySelector('.edition').textContent='Checked through '+new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(feed.checkedThrough))+' IST';
    }
    document.querySelector('footer').textContent='Source: TLZ IT Jobs on WhatsApp. Confirm availability with the employer.';
  } catch {
    document.querySelector('footer').textContent='Unable to refresh the job feed. Check the local site connection.';
  }
}
async function pollFeed(){
  await refreshFeed();
  setTimeout(pollFeed,60000);
}
pollFeed();
