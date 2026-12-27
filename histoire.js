// L'histoire du deuxieme ecran, en vraie 3D (scenes/histoire.js) : quatre moments, un par ecran de defilement. La camera est attachee au defilement : elle bouge des qu'on pousse, et se pose avec la page. Rien ici ne touche au defilement.
// avant : combien d'ecrans l'histoire attend, epinglee et transparente, avant de commencer ; elle apparait pendant ce temps. Le dernier moment passe, elle s'en va par le haut, avec la page, et decouvre la suite, deja en place dessous
// finie : appelee une fois, quand le dernier moment a ete vu pendant VUE secondes
const PRES = .3, VUE = .7, PATIENCE = 2.5;      // PRES : a cette distance d'un moment, sa phrase est la ; PATIENCE : si l'appareil peine, on n'attend pas la camera plus longtemps, en secondes
export function creerHistoire(section, { theatre, calme, avant=0, finie }){
  const fenetre = section.querySelector('.fenetre'), blocs = [...section.querySelectorAll('.dit')], dernier = blocs.length-1; let piece, dit = 0, demande = -1, cachee = true, depuis = 0, vue = 0;
  const s = theatre?.monter(fenetre,async()=>{ const m = await import('./scenes/histoire.js'); return { creer:async o=>{ piece = await m.creer(o); cachee = true; return piece; } }; },{ net:2, gens:false, premiere:true }); if(s) s.dort = true;
  blocs[0].classList.add('la');
  return {
    // Appelee a chaque image de la page. Rend vrai si l'histoire couvre tout l'ecran.
    animer(){
      const b = section.getBoundingClientRect(), h = fenetre.clientHeight; if(b.bottom<0||b.top>h){ if(s) s.dort = true; cachee = true; return false; }
      const brut = -b.top/h-avant, l = Math.min(dernier,Math.max(0,brut)), v = Math.min(1,Math.max(0,(brut+.62)/.45)); fenetre.style.opacity = v>=1?.999:v*v*(3-2*v); fenetre.style.visibility = v?'':'hidden';
      if(s) s.dort = !v||brut>dernier+.02&&!(piece?.place<dernier-.05);      // en partant, elle garde sa derniere image : la suite a toute la carte graphique pour elle
      const i = Math.round(l), la = Math.abs(l-i)<PRES?i:-1; if(la!==dit){ dit = la; blocs.forEach((e,k)=>e.classList.toggle('la',k===la)); }
      if(piece&&v&&(cachee||l!==demande)){ if(calme||cachee) piece.forcer(l); else piece.aller(l); demande = l; s.sale = true; } cachee = !v;
      if(finie){ const t = performance.now(); if(l<=dernier-.1) depuis = 0; else depuis ||= t; if(depuis&&piece?.place<dernier-.1&&t-depuis<PATIENCE*1000) vue = 0; else vue = depuis&&(vue||t); if(vue&&t-vue>VUE*1000){ finie(); finie = null; } }
      return v>=1&&brut<=dernier;
    },
    // Le chewing-gum, tel qu'on le voit : son centre et son rayon, en pixels de la page
    gomme(){ const g = piece?.gomme(); if(!g) return null; const r = fenetre.querySelector('canvas').getBoundingClientRect(), f = fenetre.getBoundingClientRect(); return [g[0]*r.width+r.left-f.left,g[1]*r.height+r.top-f.top,g[2]*r.height]; } };
}
