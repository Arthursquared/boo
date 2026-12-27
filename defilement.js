// Le defilement par crans, a la souris et au pave tactile : un geste, une section, et la page s'y pose. Rien ne permet d'en sauter une.
//   creerDefilement({ arrets, fin, buter, allure })
//   arrets() : les endroits ou l'on s'arrete, en pixels, dans l'ordre : [de, a]. de = a pour un ecran plein ; plus grand que l'ecran, on y defile librement de l'un a l'autre
//   fin()    : jusqu'ou l'on peut aller pour l'instant ; buter() : on pousse alors que la suite n'est pas encore ouverte
// allure(de,vers) : pour un trajet a part, { duree, repos } en ms, sinon rien. repos : une fois arrive, le temps pendant lequel pousser encore ne compte pas
// L'elan du pave tactile continue une seconde apres la main : il ne compte jamais pour un nouveau geste. Au doigt, ce module ne sert pas : voir .cran dans la page.
const { abs, min, max, sign, exp } = Math;
const ELAN = 140, SEUIL = 10, DUREE = 640;      // ELAN : silence (ms) qui separe deux gestes ; SEUIL : poussee qui compte (px) ; DUREE : pour une hauteur d'ecran (ms)
const doux = t => t<.5?4*t*t*t:1-(-2*t+2)**3/2, vif = t => 1-(1-t)**2.2;      // vif : ca part des qu'on pousse, et ca se pose longuement

export function creerDefilement({ arrets, fin, buter, allure }){
  let course = null, libre = null, boucle = 0, quand = 0, sourd = 0;      // sourd : jusqu'a quand on se repose ; course : le trajet vers un cran ; libre : ou l'on va dans une section plus haute que l'ecran
  const bas = () => min(fin(),document.documentElement.scrollHeight-innerHeight), aller = y => scrollTo({ top:y, behavior:'instant' });
  const animer = t => { const dt = min(.05,(t-quand)/1000); quand = t; boucle = 0;
    if(course){ const p = min(1,(t-course.debut)/course.duree); aller(course.de+(course.vers-course.de)*course.pente(p)); if(p>=1){ sourd = t+course.repos; course = null; } }
    else if(libre){ const y = scrollY, r = libre.vers-y; if(abs(r)<1){ aller(libre.vers); libre = null; } else aller(y+sign(r)*max(1,abs(r)*(1-exp(-dt*libre.vif)))); }
    if(course||libre) boucle = requestAnimationFrame(animer); };
  const partir = () => { if(!boucle){ quand = performance.now(); boucle = requestAnimationFrame(animer); } };
  const arreter = () => { course = libre = null; };
  const ici = () => course?course.vers:scrollY;
  const zone = (y,sens) => arrets().find(([de,a])=>a>de+2&&(sens>0?y>=de-2&&y<a-2:y>de+2&&y<=a+2));
  // Le cran d'apres, ou celui d'avant
  function cran(sens){
    const y = ici(), L = arrets(), b = bas(); let but;
    if(sens>0){ but = L.find(([de])=>de>y+3)?.[0]??b; if(but>b+1){ but = b; if(b-y<4){ buter(); return; } } } else but = L.findLast(([,a])=>a<y-3)?.[1]??0;
    if(abs(but-scrollY)<1) return; libre = null; const a = allure?.(y,but); course = { de:scrollY, vers:but, debut:performance.now(), duree:a?.duree||DUREE*min(1.45,max(.7,abs(but-scrollY)/innerHeight)), repos:a?.repos||0, pente:a?vif:doux }; partir();
  }
  const glisser = (d,z,vif) => { const de = libre?libre.vers:scrollY; libre = { vers:min(z[1],bas(),max(z[0],de+d)), vif }; partir(); return libre.vers; };

  // Un geste : depuis quand, sa force, si elle est deja retombee, et ce qu'il a deja fait
  let dernier = 0, g = { sens:0 };
  addEventListener('wheel',e=>{
    if(e.ctrlKey||abs(e.deltaX)>abs(e.deltaY)||!e.deltaY) return; e.preventDefault();
    const d = e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1), f = abs(d), s = sign(d), t = e.timeStamp, silence = t-dernier; dernier = t;
    let neuf = silence>ELAN||s!==g.sens&&f>2;
    if(!neuf){ g.force = g.force*.5+f*.5; g.pic = max(g.pic,g.force); if(g.force<g.pic*.6) g.retombe = true; if(g.retombe) g.creux = min(g.creux,g.force);
      neuf = t-g.debut>320&&g.retombe&&g.force>g.creux*1.8+5||t-g.debut>1100&&!g.retombe&&g.fait;      // il repousse pendant l'elan, ou il pousse toujours aussi fort
    }
    if(neuf) g = { sens:s, debut:t, force:f, pic:f, creux:1e9, retombe:false, somme:0, fait:false };
    if(g.fait) return; g.somme += d;
    const z = !course&&zone(libre?libre.vers:scrollY,s);
    if(z){ const y = glisser(d,z,f>=60&&silence>30?11:26); g.glisse = true; if(s>0?y>=z[1]-1:y<=z[0]+1) g.fait = true; return; }      // au bord d'une longue section, on s'arrete : la suivante demande un nouveau geste
    if(g.glisse||abs(g.somme)<SEUIL) return; g.fait = true; if(course?sign(course.vers-course.de)===s:s>0&&performance.now()<sourd) return; cran(s);      // en route : on se pose d'abord, une section se voit toujours
  },{ passive:false });

  addEventListener('keydown',e=>{ if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,button,summary,label,[role=tab],[role=radio]')) return;
    const s = { ArrowDown:1, PageDown:1, ArrowUp:-1, PageUp:-1, ' ':e.shiftKey?-1:1 }[e.key]; if(!s) return; e.preventDefault(); if(e.repeat&&course) return;
    const z = !course&&zone(libre?libre.vers:scrollY,s); if(z) glisser(s*(e.key.startsWith('Arrow')?120:innerHeight*.8),z,11); else cran(s); });

  // Si l'on arrive autrement entre deux crans (la barre de defilement, une fenetre qu'on agrandit), la page finit de se poser
  let repos, tenu = false; const poser = () => { clearTimeout(repos); repos = setTimeout(()=>{ if(tenu||course||libre) return; const y = scrollY, b = bas(), L = arrets(); if(L.some(([de,a])=>y>=de-2&&y<=a+2)) return;
      const but = min(b,L.flat().reduce((m,v)=>abs(v-y)<abs(m-y)?v:m,0)); if(abs(but-y)<2||abs(but-y)>innerHeight) return; course = { de:y, vers:but, debut:performance.now(), duree:420, repos:0, pente:doux }; partir(); },260); };
  addEventListener('scroll',poser,{ passive:true }); addEventListener('resize',poser);
  addEventListener('mousedown',e=>{ if(e.clientX>=document.documentElement.clientWidth){ tenu = true; arreter(); } }); addEventListener('mouseup',()=>{ tenu = false; poser(); });
  document.addEventListener('click',e=>{ if(e.target.closest?.('a[href^="#"]')) arreter(); },true);
  return { arreter, cran };
}
