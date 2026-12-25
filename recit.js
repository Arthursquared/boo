// Le recit : ce que Boo montre pendant qu'on fait defiler l'accueil. Une ligne par chapitre, dans l'ordre des textes de la page.
// angle et penche en radians ; x, y : le point vise sur l'objet, en millimetres
// large (ordinateur) et haut (telephone) : agrandissement, puis ou ce point se pose a l'ecran, de 0 a 1
const { PI, min, max, pow } = Math;
// ecran : ce qu'il affiche ; ouvert : les pieces ecartees, de 0 a 1 ; dos : les LED s'allument une par une
// plein : ce qu'il y a dans la petite maison, de 0 (vide, eteinte) a 1 (habitee, allumee)
const T = 2*PI, ENTREE = { x:0, y:3, large:[1.45,.74,.5], haut:[.98,.7,.38] };
export const CHAPITRES = [
  { ...ENTREE, angle:.1,     penche:.1,  ecran:'maison', plein:0 },         // il arrive vide
  { ...ENTREE, angle:-.12,   penche:.1,  ecran:'maison', plein:.55 },       // un fragment de soi y entre
  { ...ENTREE, angle:.1,     penche:.1,  ecran:'maison', plein:1 },         // la maison est habitee
  { ...ENTREE, angle:T+.1,   penche:.1,  ecran:'bonjour', secoue:true },    // il fait un tour, change de mains, et on le secoue
  { angle:T+.12,   penche:.34, x:3,  y:-3, large:[2.15,.72,.5],  haut:[2,.5,.42],    ecran:'crans' },              // la molette
  { angle:T-.5,    penche:.16, x:-2, y:-1, large:[1.25,.66,.46], haut:[.95,.5,.36],  ecran:'bonjour', ouvert:1 },  // tout s'ouvre
  { angle:T+PI+.44, penche:.0, x:0,  y:0,  large:[1.9,.72,.52],  haut:[1.75,.5,.42], ecran:'film', dos:true },     // le dos allume
];
const doux = t => { t = min(1,max(0,(t-.12)/.66)); return t*t*(3-2*t); };
const entre = (a,b,e) => a+(b-a)*e;

// avancee : 0 sur le premier ecran, puis 1 par chapitre
export function pose(avancee, large){
  const i = min(CHAPITRES.length-1,Math.floor(avancee)), e = doux(avancee-i), a = CHAPITRES[i-1], b = CHAPITRES[i], depart = { angle:0, penche:.1 };
  const vue = (c,base) => { if(!c) return base; const [zoom,tx,ty] = large?c.large:c.haut; return { zoom, x:c.x, y:c.y, tx, ty }; };
  const proche = e>.5?b:a||depart;
  return { ecran:proche.ecran, plein:entre((a||depart).plein??(a?1:0),b.plein??1,e), dos:!!b.dos&&e>.8, ouvert:entre((a||depart).ouvert||0,b.ouvert||0,e), angle:entre((a||depart).angle,b.angle,e), penche:entre((a||depart).penche,b.penche,e),
    vue(base){ const u = vue(a,base), v = vue(b,base); return { zoom:u.zoom*pow(v.zoom/u.zoom,e), x:entre(u.x,v.x,e), y:entre(u.y,v.y,e), tx:entre(u.tx,v.tx,e), ty:entre(u.ty,v.ty,e) }; } };
}
