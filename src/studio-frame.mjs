// The visual frame follows the original, owner-provided Spiaggia 55 Studio.
export function studioFrame(workspace, section, tool, tabs, openSection, ui) {
  const {element:el,button} = ui;
  const frame = el('div');
  frame.className = 'studio-frame';
  const skip = el('a','Vai al contenuto',frame);
  skip.href = '#studio-main';
  skip.className = 'studio-skip';
  const sidebar = el('aside',undefined,frame);
  sidebar.id = 'studio-sidebar';
  const brand = el('div',undefined,sidebar);
  brand.className = 'studio-brand';
  const beach = workspace.slug === 'spiaggia-55-bellaria';
  const initials = workspace.name.trim().split(/\s+/).slice(0,2).map(word=>word[0] ?? '').join('').toLocaleUpperCase('it-IT');
  const mark = el('span',beach ? '55' : initials || 'M',brand);
  mark.setAttribute('aria-hidden','true');
  mark.className = 'studio-mark';
  const name = el('div',undefined,brand);
  el('strong',beach ? 'Spiaggia 55' : workspace.name,name);
  el('small','MARKETING STUDIO',name);
  const season = el('p',beach ? 'Estate 2027' : workspace.sector || 'Marketing',sidebar);
  season.className = 'studio-season';
  if (beach) el('span','Bellaria',season);

  const menu = el('nav',undefined,sidebar);
  menu.setAttribute('aria-label','Sezioni dello Studio');
  const items = [
    ['Oggi','studio','Oggi','sun'],
    ['Roadmap','roadmap_tasks',null,'road'],
    ['Campagne','campaigns',null,'megaphone'],
    ['Calendario','studio','Calendario','calendar'],
    ['Laboratorio grafico','studio','Grafiche','image'],
    beach ? ['Listino e offerte','studio','Preventivo','price'] : ['Listino e offerte','catalog_items',null,'price'],
    ...(ui.write ? [['Proposte AI','studio','Proposte AI','star']] : []),
    ['Contatti','contacts',null,'users'],
    ['Il tuo coach','studio','Coach','star'],
    ['Archivio e AI','studio','Archivio','archive']
  ];
  const paths = {
    sun:'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    road:'M4 5h16M4 12h16M4 19h16m-11-3v6m6-13v6M9 2v6',
    megaphone:'M4 10l14-6v16L4 14v-4Zm3 5 1 5h3l-1-4m11-8v8',
    calendar:'M4 5h16v16H4zm0 5h16M8 3v4m8-4v4m-8 7h3m2 0h3',
    image:'M3 3h18v18H3z M6 16l5-5 3 3 2-2 5 5 M10 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',
    price:'M20 13l-7 7-10-10V3h10l7 7v3ZM8 7h1',
    users:'M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v2 M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    star:'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Z',
    archive:'M4 8v12h16V8M3 3h18v5H3zM9 12h6'
  };
  function addIcon(parent,path) {
    const ns = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(ns,'svg');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('aria-hidden','true');
    const shape = document.createElementNS(ns,'path');
    shape.setAttribute('d',path);
    icon.append(shape);
    parent.prepend(icon);
  }
  for (const [label,target,tab,icon] of items) {
    if (!tabs.includes(target)) continue;
    const item = button(label,() => openSection(target,undefined,tab),menu);
    if (paths[icon]) addIcon(item,paths[icon]);
    if (target === section && (target !== 'studio' || tab === tool)) item.setAttribute('aria-current','page');
  }
  const admin = el('details',undefined,sidebar);
  admin.open = !items.some(([,target])=>target === section);
  el('summary','Amministrazione',admin);
  const adminNav = el('nav',undefined,admin);
  adminNav.setAttribute('aria-label','Amministrazione');
  for (const [target,label] of [
    ...(beach ? [['catalog_items','Catalogo']] : []),['consent_events','Consensi'],['content_assets','Contenuti'],
    ['ad_plans','Advertising'],['prompts','Prompt'],['integrations','Integrazioni'],['settings','Impostazioni']
  ]) {
    if (!tabs.includes(target)) continue;
    const item = button(label,() => openSection(target),adminNav);
    if (target === section) item.setAttribute('aria-current','page');
  }
  button('Tutte le aziende',ui.workspaces,adminNav);

  const workspacePage = el('div',undefined,frame);
  workspacePage.className = 'studio-workspace';
  const top = el('div',undefined,workspacePage);
  top.className = 'studio-topbar';
  const toggle = button('Menu',() => {
    toggle.setAttribute('aria-expanded',String(sidebar.classList.toggle('is-open')));
  },top);
  toggle.className = 'studio-menu-toggle';
  toggle.setAttribute('aria-controls',sidebar.id);
  toggle.setAttribute('aria-expanded','false');
  frame.addEventListener('keydown',event => {
    if (event.key === 'Escape' && sidebar.classList.contains('is-open')) {
      sidebar.classList.remove('is-open');
      toggle.setAttribute('aria-expanded','false');
      toggle.focus();
    }
  });
  el('span',workspace.name,top);
  const online = el('span',ui.offlineNow ? 'Studio offline' : 'Studio online',top);
  online.className = 'studio-online';
  const panel = el('div',undefined,workspacePage);
  panel.className = 'studio-main';
  panel.id = 'studio-main';
  panel.tabIndex = -1;
  const active = items.find(([,target,tab])=>section===target && (target!=='studio'||tab===tool));
  if (section === 'studio' && tool === 'Oggi') el('h1',beach ? 'Facciamo spazio all’estate.' : 'Il tuo studio marketing',panel);
  else if (active && section === 'studio') el('h1',active[0],panel);
  return {frame,panel};
}
