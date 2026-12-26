// L'histoire du deuxieme ecran : une suite d'images calculees. Elle est aimantee : on pousse un peu, elle va seule jusqu'au temps fort suivant (ou precedent), et l'attend la. Elle ne touche pas au defilement.
// Quatre paquets par format (paquets.py), du plus grossier au plus fin : histoire/ordi-0.txt a ordi-3.txt, histoire/tel-0.txt... En attendant la suite, on montre l'image la plus proche.
// Les images s'ouvrent dans histoire-atelier.js, a cote de la page ; ici, on n'en garde que quelques-unes pretes, et on ne dessine que celles-la : le telephone n'a jamais a en ouvrir une pendant qu'on fait defiler.
import { creerAtelier } from './histoire-atelier.js';
const GARDE = { ordi:[8,3,16], tel:[5,2,12] }, ELAN = .2, IPS = 30;      // GARDE : images ouvertes d'avance devant, derriere, et gardees en tout

// ELAN : part d'ecran a faire defiler pour partir vers le temps fort suivant ; IPS : vitesse la plus grande, en images par seconde
// temps : un temps fort par ecran de defilement, { image, vie:[de, a, vitesse, retour] } ; vie = les images rejouees sur place, en boucle ou en aller-retour. textes : les images entre lesquelles chaque phrase se lit
// apres : l'ecran, compte depuis son debut, ou elle s'efface sur place pour laisser voir la suite
// avant : combien d'ecrans l'histoire attend, epinglee et transparente, avant de commencer ; elle apparait pendant ce temps
export function creerHistoire(section, { nombre, temps, textes, calme, avant=0, apres=1/0 }){
  const fenetre = section.querySelector('.fenetre'), toile = section.querySelector('canvas'), c = toile.getContext('2d',{ alpha:false }), blocs = [...section.querySelectorAll('.dit')];
  let dossier = '', arrivees = new Set, pretes = new Map, montree = -1, ici = 0, vitesse = 0, cran = 0, vie = 0, sens = 1, demande = '';
  const recevoir = m => { if(m.dossier!==dossier){ m.image?.close(); return; } if(m.arrivees){ for(const i of m.arrivees) arrivees.add(i); demande = ''; } else if(m.image){ pretes.get(m.i)?.close(); pretes.set(m.i,m.image); } };
  // Le Worker, ou le meme atelier dans la page si le navigateur le refuse
  let atelier, ouvrier; const surPlace = () => { ouvrier = null; const faire = creerAtelier(recevoir); atelier = faire; };
  try { ouvrier = new Worker(new URL('./histoire-atelier.js',import.meta.url),{ type:'module' }); atelier = m => ouvrier.postMessage(m); ouvrier.onmessage = e => recevoir(e.data); ouvrier.onerror = e => { e.preventDefault(); surPlace(); const d = dossier; dossier = ''; if(d) choisir(); }; } catch { surPlace(); }
  const vider = () => { for(const b of pretes.values()) b.close(); pretes.clear(); montree = -1; demande = ''; };
  // Le format suit l'ecran ; la toile garde la taille des images, le style de la page les agrandit
  const choisir = () => { const d = innerWidth>innerHeight*.9?'ordi':'tel'; if(d===dossier) return; dossier = d; arrivees = new Set; vider(); toile.style.objectPosition = d==='ordi'?'35% 40%':'50% 40%'; atelier({ dossier:d, adresse:new URL('./histoire/',import.meta.url).href, paquets:[0,1,2,3] }); };
  const proche = (i,parmi) => { for(let d=0;d<nombre;d++){ if(parmi.has(i-d*sens)) return i-d*sens; if(parmi.has(i+d*sens)) return i+d*sens; } return -1; };
  const demander = (i,boucle) => { const [devant,derriere,reserve] = GARDE[dossier], L = new Set, vouloir = k => { if(k>=0&&k<nombre){ const p = proche(k,arrivees); if(p>=0) L.add(p); } };
    vouloir(i); if(boucle) for(let k=boucle[0];k<=boucle[1];k++) vouloir(k); for(let d=1;d<=devant;d++){ vouloir(i+d*sens); if(d<=derriere) vouloir(i-d*sens); } const cle = [...L].join(); if(cle===demande) return; demande = cle;
    for(const [k,b] of [...pretes].filter(([k])=>!L.has(k)).sort(([a],[b])=>Math.abs(b-i)-Math.abs(a-i)).slice(0,Math.max(0,pretes.size+[...L].filter(k=>!pretes.has(k)).length-reserve))){ b.close(); pretes.delete(k); }
    atelier({ veux:[...L].filter(k=>!pretes.has(k)) }); };
  let pres = false; new IntersectionObserver(([e])=>{ pres = e.isIntersecting; if(!pres) vider(); },{ rootMargin:'120% 0px' }).observe(section);
  new ResizeObserver(choisir).observe(toile); choisir();
  return {
    // Appelee a chaque image de la page. Rend vrai si l'histoire couvre tout l'ecran.
    animer(dt){
      const b = section.getBoundingClientRect(), h = toile.clientHeight; if(b.bottom<0) return false; if(b.top>h){ if(pres) demander(0,temps[0].vie); return false; }
      const brut = -b.top/h-avant, l = Math.min(temps.length-1,Math.max(0,brut)); const v = Math.min(1,Math.max(0,(brut+.62)/.55),Math.max(0,1-(brut-apres)/.6)); fenetre.style.opacity = v>=1?.999:v*v*(3-2*v); fenetre.style.visibility = v?'':'hidden'; while(cran<temps.length-1&&l>cran+ELAN) cran++; while(cran>0&&l<cran-ELAN) cran--;
      const la = temps[cran], suivant = temps[Math.min(temps.length-1,Math.max(0,cran+Math.sign(l-cran)))], but = brut<-.3?0:la.image+(suivant.image-la.image)*Math.min(ELAN,Math.abs(l-cran))*.35, reste = but-ici;
      if(calme||brut<-.95){ ici = but; vitesse = 0; } else { const max = Math.max(IPS,Math.abs(reste)*.9); vitesse += (reste*16-vitesse*8)*dt; vitesse = Math.max(-max,Math.min(max,vitesse)); ici = Math.max(0,Math.min(nombre-1,ici+vitesse*dt)); }
      // Au repos, la scene continue de vivre
      const repos = !calme&&la.vie&&Math.abs(l-cran)<ELAN*.6&&Math.abs(la.image-ici)<1.2; vie = repos?vie+dt:0; let vue = ici;
      if(repos){ const [de,a,v,retour] = la.vie, n = a-de, x = la.image-de+vie*v; vue = retour?de+n-Math.abs((x%(2*n)+2*n)%(2*n)-n):de+x%n; }
      const image = Math.round(vue); if(Math.abs(vitesse)>.5) sens = Math.sign(vitesse); demander(image,repos?la.vie:null);
      // Une image pas encore ouverte n'arrete rien : on montre la plus proche parmi celles qui sont pretes
      const i = proche(image,pretes); if(i>=0&&i!==montree){ const im = pretes.get(i); if(toile.width!==im.width||toile.height!==im.height){ toile.width = im.width; toile.height = im.height; } c.drawImage(im,0,0); montree = i; }
      blocs.forEach((e,j)=>{ const [de,a] = textes[j]; e.style.opacity = Math.max(0,Math.min(1,j?(ici-de)/4:1,j<blocs.length-1?(a-ici)/4:1)); });
      return brut>=0&&brut<=apres;
    } };
}
