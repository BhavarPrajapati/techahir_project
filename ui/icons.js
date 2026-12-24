// Original inline artwork keeps the report portable.
const glyphs = {
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  chart:'M4 20v-7m6 7V4m6 16V9m5 11H2',
  flag:'M5 22V4c5-5 9 4 15-1v11c-6 5-10-4-15 1',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon:'M21 14A9.2 9.2 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  down:'m6 9 6 6 6-6', right:'m9 6 6 6-6 6', left:'m15 6-6 6 6 6',
  stack:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  box:'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  link:'M10 13a4.8 4.8 0 0 0 7.2.4l3-3a4.8 4.8 0 0 0-6.8-6.8L11.7 5.3M14 11a4.8 4.8 0 0 0-7.2-.4l-3 3a4.8 4.8 0 0 0 6.8 6.8l1.7-1.7',
  alert:'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.8 3H4a2 2 0 0 1-1.7-3zM12 10v4m0 3h.01',
  category:'m3 8 5-5 5 5-5 5zM14 15h7v7h-7zM10 18a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M22 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  filter:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  sort:'m3 8 4-4 4 4M7 4v16m14-4-4 4-4-4m4 4V4',
  close:'M6 6l12 12M18 6 6 18',pause:'M8 5v14M16 5v14',play:'m6 4 13 8-13 8z',
  file:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h6',
  bag:'M5 21V9a7 7 0 1 1 14 0v12zM8 21v-7h8v7M10 9h4',
  shoe:'M4 6l5 3 3-3 4 6 5 2v5H3V6zM3 16h18M13 8l-2 2m4 1-2 2',
  watch:'M9 6l1-4h4l1 4m-6 12 1 4h4l1-4M6 8q0-2 2-2h8q2 0 2 2v8q0 2-2 2H8q-2 0-2-2zM12 9v3l2 1',
  headphones:'M3 16v-4a9 9 0 1 1 18 0v4M3 14h5v7H5q-2 0-2-2zm18 0h-5v7h3q2 0 2-2z',
  bolt:'M13 2 4 14h7l-1 8 10-13h-8z',
  case:'M6 4q0-2 2-2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2zM9 6h2m0 13h2',
  kitchen:'M3 9h18l-2 11H5zM4 6h16M10 3h4',
  bed:'M3 19V5m18 14v-6H3m0 4h18M6 13V9h4v4m2 0V8h6q3 0 3 5',
  tv:'M2 4h20v14H2zM7 21h10m-5-3v3'
};
function icon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));

function artwork(p, id) {
  const m=p.g.key.model || '';
  const shape = m.startsWith('buds')?'buds':m==='smartbulb'?'bulb':/^m\d/.test(m)?'mouse':
    m.startsWith('vision')?'tv':({
      mobiles:'phone',footwear:'shoe',audio:'headphones',bags:'bag',wearables:'watch',
      home:'bed',kitchen:'kitchen',electronics:'bolt','mobile accessories':'case'
    })[p.g.key.category] || 'box';
  const hue = {bulb:38,phone:222,mouse:189,watch:333,bag:150,shoe:23,bolt:203,kitchen:17}[shape] || 259;
  const a='url(#a'+id+')', b='url(#b'+id+')';
  const iris=p.g.key.condition==='renewed'?'#49daba':p.g.key.colour==='silver'?'#b5c5ea':'#9777ff';
  const device={
    phone:'<g transform="rotate(-10 20 24)"><rect x="7" y="7" width="19" height="34" rx="4" fill="'+a+'" stroke="#798094"/><g fill="#161a2c" stroke="#aaaecb" stroke-width=".7"><circle cx="12" cy="13" r="3"/><circle cx="12" cy="20" r="3"/><circle cx="18" cy="16" r="3"/></g></g>'+
      '<g transform="rotate(8 30 24)"><rect x="18" y="6" width="21" height="37" rx="4" fill="#090916" stroke="#798094"/><rect x="19.5" y="7.5" width="18" height="34" rx="3" fill="'+b+'"/><path d="M20 32Q22 15 37 16Q33 25 20 32" fill="'+iris+'" opacity=".8"/><path d="M25 9h7" stroke="#161426" stroke-width="2" stroke-linecap="round"/></g>',
    buds:[0,1].map(i=>'<g transform="'+(i?'translate(49 5) scale(-1 1)':'')+' rotate(-23 16 22)"><rect x="11" y="16" width="7" height="22" rx="3.5" fill="'+a+'"/><ellipse cx="16" cy="15" rx="9" ry="8" fill="'+a+'"/><ellipse cx="22" cy="15" rx="2.6" ry="5" fill="#48415e"/><rect x="10" y="12" width="4" height="2" rx="1" fill="#71668d"/><path d="M12 34h5" stroke="#79759e"/></g>').join(''),
    bulb:'<circle cx="24" cy="20" r="17" fill="#ffb228" opacity=".13"/><path d="M18 32C18 26 11 25 11 17a13 13 0 0 1 26 0c0 8-7 9-7 15Z" fill="'+a+'"/><path d="M18 32h12v6l-4 5h-4l-4-5z" fill="#888898"/><path d="M18 34h12m-12 3h12" stroke="#d3cbd7" stroke-width="1.8"/><path d="M22 31l-3-12 5 4 5-4-3 12" fill="none" stroke="#ffb147" stroke-width="1.5"/>',
    mouse:'<g transform="rotate(24 24 24)"><rect x="11" y="4" width="26" height="40" rx="13" fill="'+a+'"/><path d="M24 4v16M11 20h26" stroke="#494f69"/><rect x="22" y="10" width="4" height="8" rx="2" fill="#2d3145"/></g>'
  }[shape];
  const fill = shape==='phone'||shape==='mouse'?['#b0b5ce','#383e55']:
    shape==='bulb'?['#fffdea','#ffbf53']:['#fff','#a18bda'];
  return '<span class="art" style="--h:'+hue+'">'+(device?
    '<svg aria-hidden="true" viewBox="0 0 48 48"><defs><linearGradient id="a'+id+'" x2=".9" y2=".6"><stop stop-color="'+fill[0]+'"/><stop offset="1" stop-color="'+fill[1]+'"/></linearGradient><linearGradient id="b'+id+'" x2=".65" y2="1"><stop stop-color="'+iris+'"/><stop offset=".52" stop-color="#1b1a4b"/><stop offset="1" stop-color="'+iris+'"/></linearGradient></defs>'+device+'</svg>':icon(shape))+'</span>';
}
