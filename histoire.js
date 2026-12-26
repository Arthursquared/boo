// L'histoire du deuxieme ecran, en vraie 3D (scenes/histoire.js) : quatre moments, un par ecran de defilement. On pousse un peu, la camera va seule jusqu'au moment suivant, ou precedent, et l'attend la. Rien ici ne touche au defilement.
// ELAN : part d'ecran a faire defiler pour partir vers le moment suivant
// avant : combien d'ecrans l'histoire attend, epinglee et transparente, avant de commencer ; elle apparait pendant ce temps. apres : l'ecran, compte depuis son debut, ou elle s'efface sur place pour laisser voir la suite
const ELAN = .2;
export function creerHistoire(section, { theatre, calme, avant=0, apres=1/0 }){
  const fenetre = section.querySelector('.fenetre'), blocs = [...section.querySelectorAll('.dit')], dernier = blocs.length-1; let piece, cran = 0, demande = -1;
  const s = theatre?.monter(fenetre,async()=>{ const m = await import('./scenes/histoire.js'); return { creer:async o=>{ piece = await m.creer(o); demande = -1; return piece; } }; },{ net:2, gens:false, premiere:true }); if(s) s.dort = true;
  blocs[0].classList.add('la');
  return {
    // Appelee a chaque image de la page. Rend vrai si l'histoire couvre tout l'ecran.
    animer(){
      const b = section.getBoundingClientRect(), h = fenetre.clientHeight; if(b.bottom<0||b.top>h){ if(s) s.dort = true; return false; }
      const brut = -b.top/h-avant, l = Math.min(dernier,Math.max(0,brut)), v = Math.min(1,Math.max(0,(brut+.62)/.55),Math.max(0,1-(brut-apres)/.6)); fenetre.style.opacity = v>=1?.999:v*v*(3-2*v); fenetre.style.visibility = v?'':'hidden'; if(s) s.dort = !v;
      const hier = cran; while(cran<dernier&&l>cran+ELAN) cran++; while(cran>0&&l<cran-ELAN) cran--; if(cran!==hier) blocs.forEach((e,i)=>e.classList.toggle('la',i===cran));
      if(piece&&cran!==demande){ if(calme||brut<-.6||demande<0) piece.forcer(cran); else piece.aller(cran); demande = cran; s.sale = true; }
      return brut>=0&&brut<=apres;
    } };
}
