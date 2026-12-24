const $ = id => document.getElementById(id);
const {groups,rows,summary:s} = JSON.parse($('data').textContent);
const listings = new Map(rows.map(r=>[r.id,r]));
const money = n => '₹'+Number(n).toLocaleString('en-IN');
const esc = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const labels = {review:'Review',high:'High',singleton:'Single',unresolved:'Unresolved'};
const needsReview = s.confidence_groups.review+s.confidence_groups.unresolved;
const cats=[...new Set(rows.map(r=>r.category))].sort();
const sellers=[...new Set(rows.map(r=>r.seller))].sort();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const titleCase=t=>t.replace(/\b\w/g,c=>c.toUpperCase());
function variant(k){
  const fields=[k.memory?.replace(' RAM / ',' / ').replace(' storage',''),k.colour,k.size,
    k.uk && 'UK '+k.uk,k.mah && k.mah+' mAh',k.watts && k.watts+' W',k.mm && k.mm+' mm',
    k.ml && k.ml+' ml',k.jars && k.jars+' jars',k.covers && k.covers+' pillow covers',
    k.network!=='unspecified' && k.network,k.pack>1 && 'Pack of '+k.pack,k.condition!=='new' && k.condition];
  return fields.filter(Boolean).map(t=>t[0].toUpperCase()+t.slice(1)).join(' · ');
}
const products=groups.map((g,index)=>{
  const members=g.ids.map(id=>listings.get(id)).sort((a,b)=>a.price-b.price);
  const first=members[0],last=members.at(-1);
  const model=titleCase(g.key.model || 'Unresolved').replace('Smartbulb','SmartBulb')
    .replace('Powergo','PowerGo').replace('Quickboil','QuickBoil').replace('Inducook','InduCook');
  const name=first.brand+' '+model+(g.key['shockproof cover']?' Case':'');
  const details=variant(g.key);
  const search=[g.group_id,name,details,...members.flatMap(m=>Object.values(m))].join(' ').toLowerCase();
  const price=money(first.price)+(last.price===first.price?'':' – '+money(last.price));
  return {g,index,members,name,details,search,price,low:+first.price,high:+last.price,
    category:first.category,n:members.length,review:!!g.reasons.length};
});
const multi=p=>p.n>1;
const review=p=>p.review;
let view='overview',filtered=[],page=1;
const pageSize=10;
const modes={all:()=>true,single:p=>p.n===1,multiple:multi,review,high:p=>p.g.confidence==='high'};
const sorting={
  name:(a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}),
  many:(a,b)=>b.n-a.n,low:(a,b)=>a.low-b.low,high:(a,b)=>b.high-a.high,
  spread:(a,b)=>(b.high-b.low)-(a.high-a.low)
};

$('queueCount').textContent=needsReview;
$('meta').innerHTML=`${icon('file')}listings.csv <b></b> ${cats.length} categories <b></b> ${sellers.length} sellers`;
$('reviewText').textContent=`${needsReview} groups flagged for review. Open a group to inspect its matching rules and compare the original offers.`;
$('evidence').textContent=`${s.duplicate_pairs} predicted duplicate pairs. ${s.pairs_relying_on_colour_alias} depend on colour aliases. Confidence reflects matching rules. No verified labels were supplied.`;
for(const c of cats) $('category').add(new Option(c,c));

// Each sparkline runs across sellers in alphabetical order, using the same metric as the card.
function spark(values,id){
  const max=Math.max(1,...values),min=Math.min(0,...values);
  const pts=values.map((v,i)=>[2+110*i/Math.max(1,values.length-1),41-34*(v-min)/(max-min)]);
  const path=pts.reduce((d,[x,y],i)=>{
    if(!i) return `M${x} ${y}`;
    const [px,py]=pts[i-1],cx=(px+x)/2;
    return d+` C${cx} ${py} ${cx} ${y} ${x} ${y}`;
  },'');
  const [x,y]=pts.at(-1);
  const bars=pts.map(([x,y],i)=>`<rect x="${x-1.5}" y="${y}" width="3.6" height="${48-y}" rx="1.8" style="--j:${i}" fill="currentColor" opacity=".78"/>`).join('');
  const plot=id===0 && pts.length<=24?bars:`
    <path class="area" d="${path} V50 H2Z" fill="url(#fill${id})"/>
    <path class="line" d="${path}" fill="none" stroke="currentColor" stroke-width="2.1" pathLength="1"/>`;
  return `<svg class="spark" viewBox="0 0 118 50" aria-hidden="true">
    <defs><linearGradient x2="0" y2="1" id="fill${id}"><stop stop-color="currentColor" stop-opacity=".4"/>
    <stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    ${plot}<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/></svg>
    <span class="tip" hidden></span>`;
}
const sellerStats=sellers.map(name=>{
  const items=products.filter(p=>p.members.some(r=>r.seller===name));
  return [rows.filter(r=>r.seller===name).length,items.length,items.filter(multi).length,items.filter(review).length];
});
const metrics=[
  ['stack','Total listings',s.listings,'violet','analytics'],
  ['box','Distinct products',s.distinct_products,'blue','all'],
  ['link','Duplicate groups',s.multi_listing_groups,'mint','multiple'],
  ['alert','Needs review',needsReview,'amber','review']
];
$('metrics').innerHTML=metrics.map(([glyph,name,num,color,target],i)=>`
  <button class="metric panel ${color}" data-target="${target}" style="--i:${i}" aria-label="${name}: ${num}">
    <span class="metricTop"><span>${icon(glyph)}</span>${name}</span>
    <strong>${num}</strong>${spark(sellerStats.map(stats=>stats[i]),i)}
  </button>`).join('');
document.querySelectorAll('.metric').forEach((btn,i)=>{
  const chart=btn.querySelector('.spark'), tip=btn.querySelector('.tip'), dot=chart.querySelector('circle');
  const max=Math.max(1,...sellerStats.map(stats=>stats[i]));
  function focusSeller(index){
    dot.setAttribute('cx',2+110*index/Math.max(1,sellers.length-1));
    dot.setAttribute('cy',41-34*sellerStats[index][i]/max);
    tip.textContent=sellers[index]+' · '+sellerStats[index][i];
  }
  chart.onpointermove=event=>{
    if(event.pointerType==='touch') return;
    const box=chart.getBoundingClientRect();
    const ratio=((event.clientX-box.left)/box.width*118-2)/110;
    focusSeller(Math.round(Math.min(1,Math.max(0,ratio))*(sellers.length-1)));
    tip.hidden=false;
  };
  chart.onpointerleave=()=>{tip.hidden=true;focusSeller(sellers.length-1)};
  btn.onclick=()=>{
    const target=btn.dataset.target;
    if(['analytics','review'].includes(target)) switchView(target);
    else filterBy('mode',target);
  };
});
function countUp(){
  if(reduced.matches) return;
  const start=performance.now();
  const numbers=[...document.querySelectorAll('.metric strong')];
  function frame(time){
    const t=Math.min(1,Math.max(0,(time-start)/780));
    numbers.forEach((node,i)=>node.textContent=Math.round(metrics[i][2]*(1-(1-t)**4)));
    if(t<1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
countUp();

function analytics(){
  const counts=cats.map((name,i)=>{
    const items=products.filter(p=>p.category===name);
    return {name,i,groups:items.length,rows:items.reduce((n,p)=>n+p.n,0)};
  }).sort((a,b)=>b.rows-a.rows);
  const sizes=Object.entries(s.group_sizes),peak=Math.max(...Object.values(s.group_sizes));
  $('analytics').innerHTML=`<div class="eyebrow">${icon('chart')}Catalogue analytics</div>
    <h1>Matching insights</h1>
    <div class="charts">
      <article class="panel"><h2>Listings by category</h2><p>Choose a category to see its products.</p>
      ${counts.map((c,i)=>`<button class="bar" data-cat="${c.i}">
        <span>${esc(c.name)}</span><i><b style="--w:${c.rows/counts[0].rows*100}%;--i:${i}"></b></i>${c.rows}
      </button>`).join('')}</article>
      <article class="panel"><h2>Group size</h2><p>Number of products by listings per group.</p>
      <div class="histogram">${sizes.map(([n,v],i)=>`<div>
        <b>${v}</b><i style="--w:${v/peak*75}%;--i:${i}"></i>${n}</div>`).join('')}</div>
      <p>${s.singletons} products have just one listing. ${s.listings_in_multi_groups} listings belong to groups with two or more offers.</p></article>
    </div>`;
  $('analytics').querySelectorAll('button').forEach(b=>b.onclick=()=>filterBy('category',cats[b.dataset.cat]));
}

function badge(g){
  return `<span class="badge ${g.confidence}">${labels[g.confidence]}</span>`;
}
function rowHTML(p,i){
  return `<button class="columns product" style="--i:${i}" data-index="${p.index}" aria-haspopup="dialog">
    <span class="productName">${artwork(p,p.index)}<span><strong>${esc(p.name)}</strong>
    <small>${esc(p.details || p.category)}</small></span></span>
    <span class="category">${esc(p.category)}</span>
    <span class="quantity">${p.n} <span class="mini">${p.n===1?'listing':'listings'}</span></span>
    <span class="price">${p.price}</span>${badge(p.g)}${icon('right')}</button>`;
}
function paginate(n){
  const total=Math.max(1,Math.ceil(filtered.length/pageSize));
  page=Math.max(1,Math.min(n,total));
  const start=(page-1)*pageSize,items=filtered.slice(start,start+pageSize);
  $('groups').innerHTML=items.map(rowHTML).join('');
  $('range').textContent=filtered.length?`${start+1}–${start+items.length} of ${filtered.length} groups`:'0 groups';
  $('empty').hidden=!!filtered.length;
  const numbers=[...new Set([1,page-1,page,page+1,total])].filter(i=>i>0&&i<=total).sort((a,b)=>a-b);
  $('pages').innerHTML=total===1?'':`<button aria-label="Previous page" data-page="${page-1}" ${page===1?'disabled':''}>${icon('left')}</button>`+
    numbers.map((n,i)=>(n-numbers[i-1]>1?'<span>…</span>':'')+`<button data-page="${n}" ${n===page?'aria-current="page"':''}>${n}</button>`).join('')+
    `<button aria-label="Next page" data-page="${page+1}" ${page===total?'disabled':''}>${icon('right')}</button>`;
}
function render(){
  const terms=$('query').value.toLowerCase().trim().split(/\s+/);
  const c=$('category').value,m=$('mode').value,o=$('order').value;
  filtered=products.filter(p=>(view!=='review'||p.review) && modes[m](p) &&
    (!c||p.category===c) && terms.every(t=>p.search.includes(t)));
  if(sorting[o]) filtered.sort(sorting[o]);
  $('count').textContent=filtered.length;
  $('categoryLabel').textContent=c||'All categories';
  $('active').hidden=m==='all'&&o==='default';
  $('chips').innerHTML=['mode','order'].filter(id=>$(id).selectedIndex>0).map(id=>
    `<button data-reset="${id}">${$(id).selectedOptions[0].textContent} ${icon('close')}</button>`).join('');
  document.querySelectorAll('[data-sort]').forEach(b=>b.classList.toggle('sorted',b.dataset.sort===o));
  paginate(1);
}
function reset(){
  $('query').value='';
  for(const id of ['mode','category','order']) $(id).selectedIndex=0;
}
function goToGroups(){
  $('catalog').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
}
function filterBy(id,value){
  reset();
  $(id).value=value;
  render();
  goToGroups();
}
function switchView(next){
  view=next;
  document.querySelectorAll('[data-view]').forEach(b=>{
    const active=b.dataset.view===view;
    $(b.dataset.view).hidden=!active;
    if(active) b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
  if(view==='analytics') analytics();
  $('tableTitle').textContent=view==='review'?'Flagged groups':'Product groups';
  $('mode').querySelector('[value="review"]').hidden=view==='review';
  $('mode').querySelector('[value="high"]').hidden=view==='review';
  reset();
  render();
  window.scrollTo(0,0);
}
$('home').onclick=()=>switchView('overview');
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
$('query').oninput=render;
for(const id of ['mode','category','order']) $(id).onchange=render;
$('reset').onclick=$('clear').onclick=()=>{reset();render();closeMenus()};
$('chips').onclick=e=>{
  const button=e.target.closest('button');
  if(button){ $(button.dataset.reset).selectedIndex=0;render() }
};
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{
  $('order').value=$('order').value===b.dataset.sort?'default':b.dataset.sort;
  render();
});
$('pages').onclick=e=>{
  const btn=e.target.closest('button');
  if(btn){paginate(+btn.dataset.page);goToGroups()}
};
function closeMenus(){
  document.querySelectorAll('.popover').forEach(el=>el.hidden=true);
  document.querySelectorAll('[aria-expanded]').forEach(el=>el.setAttribute('aria-expanded','false'));
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[aria-controls]');
  if(btn){
    const panel=$(btn.getAttribute('aria-controls')),show=panel.hidden;
    closeMenus();
    panel.hidden=!show;
    btn.setAttribute('aria-expanded',String(show));
  }else if(!e.target.closest('.popover')||e.target.closest('a')) closeMenus();
});
document.addEventListener('keydown',e=>{
  if($('drawer').open) return;
  if(e.key==='Escape') closeMenus();
  if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!['INPUT','SELECT'].includes(e.target.tagName)){
    e.preventDefault(); closeMenus(); $('query').focus();
  }
});
function setTheme(light){
  document.documentElement.dataset.theme=light?'light':'dark';
  $('theme').innerHTML=icon(light?'moon':'sun');
  $('theme').title=light?'Use dark theme':'Use light theme';
}
setTheme(document.documentElement.dataset.theme==='light');
$('theme').onclick=()=>{
  const light=document.documentElement.dataset.theme!=='light';
  const toggle=()=>setTheme(light);
  if(!reduced.matches && document.startViewTransition) document.startViewTransition(toggle);
  else toggle();
  try{localStorage.setItem('matchflow-theme', light?'light':'dark')}catch{}
};

function showGroup(p){
  const gap=p.high-p.low;
  const note=p.g.reasons.length?p.g.reasons.join(' · '):
    p.n===1?'Only one offer was found for this variant.':'The model, variant, condition and pack size agree across these listings.';
  $('detail').innerHTML=`<div class="productName">${artwork(p,'focus')}<div>
    <h2 id="drawerTitle">${esc(p.name)}</h2><small>${esc([p.category,p.details].filter(Boolean).join(' · '))}</small></div></div>
    <div class="id">${p.g.group_id} ${badge(p.g)}</div><p class="reason">${esc(note)}</p>
    <div class="totals"><div>Lowest price<strong>${money(p.low)}</strong></div>
    <div>Price gap<strong>${money(gap)}</strong></div><div>Sellers<strong>${new Set(p.members.map(m=>m.seller)).size}</strong></div></div>
    <h3>Seller offers <span>${p.n}</span></h3>
    ${p.members.map((m,i)=>`<div class="offer ${i===0?'cheapest':''}" style="--i:${i}">
      <div><strong>${esc(m.seller)}</strong><b>${money(m.price)}</b></div>
      <i><b style="--w:${m.price*100/p.high}%"></b></i>
      <small>${esc(m.id)}${i===0&&gap?' · Lowest price':''}</small>
      <p>${esc([m.title,m.details].filter(Boolean).join(' · '))}</p>
    </div>`).join('')}`;
  $('drawer').showModal();
  $('drawer').scrollTop=0;
}
$('groups').onclick=e=>{
  const row=e.target.closest('.product');
  if(row) showGroup(products[row.dataset.index]);
};
$('close').onclick=()=>$('drawer').close();
$('drawer').onclick=e=>{if(e.clientX<$('drawer').getBoundingClientRect().left) $('drawer').close()};
render();
