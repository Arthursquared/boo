// Le recit : ce que Boo montre pendant qu'on fait defiler l'accueil. Une ligne par chapitre, dans l'ordre des textes de la page.
// angle et penche en radians ; x, y : le point vise sur l'objet, en millimetres
// large (ordinateur) et haut (telephone) : agrandissement, puis ou ce point se pose a l'ecran, de 0 a 1
const { PI, min, max, pow } = Math;
// ecran : ce qu'il affiche ; ouvert : les pieces ecartees, de 0 a 1 ; dos : les LED s'allument une par une
// plein : ce qu'il y a dans la petite maison, de 0 (vide, eteinte) a 1 (habitee, allumee) ; nuit : la page s'eteint, de 0 a 1
const T = 2*PI, SEUL = { x:0, y:0, large:[1.72,.74,.5], haut:[1.62,.5,.345] }, A_DEUX = { x:0, y:0, large:[1.5,.77,.5], haut:[1.12,.69,.36] };
export const CHAPITRES = [
  { ...SEUL,   angle:.12,    penche:.1,  ecran:'maison', plein:0 },                  // 1. il arrive vide
  { ...SEUL,   angle:-.04,   penche:.06, ecran:'maison', plein:0, geste:'tenir' },   // 2. on reste appuye : un bout de soi y entre
  { ...SEUL,   angle:.12,    penche:.1,  ecran:'maison', plein:1 },                  // 3. on y habite
  { ...SEUL,   angle:PI+.4,  penche:.04, ecran:'maison', dos:true, nuit:1 },         // 4. on l'offre : le noir, et son nom allume
  { ...A_DEUX, angle:T+.02,  penche:.08, ecran:'porte', nuit:1, geste:'toquer' },    // 5. l'autre toque a la porte
  { ...A_DEUX, angle:T+.06,  penche:.08, ecran:'revelation' },                       // 6. c'est toi !
  { ...A_DEUX, angle:T-.06,  penche:.1,  ecran:'bonjour', geste:'secouer' },         // 7. on secoue pour entendre un mot
  { angle:T-.5, penche:.16, x:-2, y:-1, large:[1.25,.68,.44], haut:[.95,.5,.27], ecran:'bonjour', ouvert:1 },  // 8. l'objet, ouvert
];
const doux = t => { t = min(1,max(0,(t-.15)/.7)); return t*t*(3-2*t); };
const entre = (a,b,e) => a+(b-a)*e;

// avancee : 0 sur le premier ecran, puis 1 par chapitre
export function pose(avancee, large){
  const i = min(CHAPITRES.length-1,Math.floor(avancee)), e = doux(avancee-i), a = CHAPITRES[i-1], b = CHAPITRES[i], depart = { angle:0, penche:.1 };
  const vue = (c,base) => { if(!c) return base; const [zoom,tx,ty] = large?c.large:c.haut; return { zoom, x:c.x, y:c.y, tx, ty }; };
  const proche = e>.5?b:a||depart;
  return { ecran:proche.ecran, nuit:entre((a||depart).nuit||0,b.nuit||0,e), plein:entre((a||depart).plein??(a?1:0),b.plein??1,e), dos:!!b.dos&&e>.8, ouvert:entre((a||depart).ouvert||0,b.ouvert||0,e), angle:entre((a||depart).angle,b.angle,e), penche:entre((a||depart).penche,b.penche,e),
    vue(base){ const u = vue(a,base), v = vue(b,base); return { zoom:u.zoom*pow(v.zoom/u.zoom,e), x:entre(u.x,v.x,e), y:entre(u.y,v.y,e), tx:entre(u.tx,v.tx,e), ty:entre(u.ty,v.ty,e) }; } };
}
