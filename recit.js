// Le recit, scene par scene. angle et penche en radians ; large (ordinateur) et haut (telephone) : agrandissement, point vise sur Boo en mm (x, y), puis sa place a l'ecran (0 a 1)
const { PI, min, max, floor } = Math, T = 2*PI, PRES = { large:[1.72,0,1,.71,.5], haut:[1.74,0,1,.5,.41], pres:1 };      // pres : au telephone, Boo laisse la place du texte (voir vue)
export const SCENES = [
  { nom:'ouverture', angle:0, penche:.1, ecran:'film' },
  { nom:'donner',   ...PRES, angle:.3,      penche:.1,  ecran:'maison' },                 // on reste appuye : la lumiere de la page passe dans Boo
  { nom:'offrir',   ...PRES, angle:PI+.3,   penche:.03, ecran:'maison', nuit:1, dos:true },// le noir, et son nom allume dans le dos
  { nom:'toquer',   ...PRES, angle:T+.44,   penche:.03, ecran:'porte',  nuit:1 },          // de la lumiere sous la porte ; trois coups, et le jour revient
  { nom:'secouer',  ...PRES, angle:T+.3,    penche:.09, ecran:'message' },
  { nom:'ouvrir',   angle:T-.5, penche:.16, ecran:'bonjour', ouvert:1, large:[1.25,-2,-1,.7,.43], haut:[.84,-2,-1,.47,.34] },
];
export const doux = t => { t = min(1,max(0,t)); return t*t*(3-2*t); };
const m = (a,b,e) => a+(b-a)*e;
// Les messages ordinaires, entre l'ouverture et l'histoire. l : 0 l'ouverture, 1 les bulles autour de Boo, 1.5 la nuit est tombee et sa corde l'a remonte hors de l'ecran
export function poseBulles(l, large){
  const k = doux(l), s = doux((l-1.02)/.5), but = large?{ zoom:.94, y:1, tx:.68, ty:.47 }:{ zoom:.92, y:1, tx:.5, ty:.325 };
  return { ecran:'film', plein:0, nuit:doux((l-1.04)/.42), dos:false, ouvert:0, angle:0, penche:.1, bulles:l, vue:b=>({ zoom:m(b.zoom,but.zoom,k), x:0, y:m(b.y,but.y,k), tx:m(b.tx,but.tx,k), ty:m(b.ty,but.ty,k)-1.1*s }) };
}
// sol : au telephone, la hauteur (0 a 1) ou le texte commence. mm : les millimetres que montre l'ecran, de haut en bas, sans agrandir
export function pose(p, large, sol=1, mm=150){
  const i = min(SCENES.length-2,floor(p)), e = doux((p-i-.05)/.9), a = SCENES[i], b = SCENES[i+1], proche = e>.5?b:a;
  const v = (c,base) => { const l = large?c.large:c.haut; if(!l) return base; const r = { zoom:l[0], x:l[1], y:l[2], tx:l[3], ty:l[4] };
    // Du bas de la coque (27,5 mm sous le centre) jusqu'au petit crochet (29 mm au-dessus), tout tient entre le haut de l'ecran et le texte
    if(!large&&c.pres){ r.zoom = min(r.zoom,(sol-.035)*mm/57); r.ty = min(r.ty,sol-.012-27.5*r.zoom/mm); } return r; };
  return { ecran:proche.ecran, plein:p>1.5?1:0, nuit:m(a.nuit||0,b.nuit||0,e), dos:!!b.dos&&e>.7||!!a.dos&&e<.3, ouvert:m(a.ouvert||0,b.ouvert||0,e), angle:m(a.angle,b.angle,e), penche:m(a.penche,b.penche,e),
    vue(base){ const u = v(a,base), w = v(b,base); return { zoom:u.zoom*(w.zoom/u.zoom)**e, x:m(u.x,w.x,e), y:m(u.y,w.y,e), tx:m(u.tx,w.tx,e), ty:m(u.ty,w.ty,e) }; } };
}
