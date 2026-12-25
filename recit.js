// Le recit, scene par scene. angle et penche en radians ; large (ordinateur) et haut (telephone) : agrandissement, point vise sur Boo en mm (x, y), puis sa place a l'ecran (0 a 1)
const { PI, min, max, floor } = Math, T = 2*PI, PRES = { large:[2.05,0,-25.5,.5,.85], haut:[2.05,0,1,.5,.46] };
export const SCENES = [
  { nom:'ouverture', angle:0, penche:.1, ecran:'film' },
  { nom:'donner',   ...PRES, angle:.3,      penche:.1,  ecran:'maison' },                 // on reste appuye : la lumiere de la page passe dans Boo
  { nom:'offrir',   ...PRES, angle:PI+.3,   penche:.03, ecran:'maison', nuit:1, dos:true },// le noir, et son nom allume dans le dos
  { nom:'toquer',   ...PRES, angle:T+.44,   penche:.03, ecran:'porte',  nuit:1 },          // de la lumiere sous la porte ; trois coups, et le jour revient
  { nom:'secouer',  ...PRES, angle:T+.3,    penche:.09, ecran:'bonjour' },
  { nom:'ouvrir',   angle:T-.5, penche:.16, ecran:'bonjour', ouvert:1, large:[1.3,-2,-1,.5,.43], haut:[1,-2,-1,.5,.42] },
];
export const doux = t => { t = min(1,max(0,t)); return t*t*(3-2*t); };
const m = (a,b,e) => a+(b-a)*e;
export function pose(p, large){
  const i = min(SCENES.length-2,floor(p)), e = doux((p-i-.12)/.76), a = SCENES[i], b = SCENES[i+1], proche = e>.5?b:a;
  const v = (c,base) => { const l = large?c.large:c.haut; return l?{ zoom:l[0], x:l[1], y:l[2], tx:l[3], ty:l[4] }:base; };
  return { ecran:proche.ecran, plein:p>1.5?1:0, nuit:m(a.nuit||0,b.nuit||0,e), dos:!!b.dos&&e>.7||!!a.dos&&e<.3, ouvert:m(a.ouvert||0,b.ouvert||0,e), angle:m(a.angle,b.angle,e), penche:m(a.penche,b.penche,e),
    vue(base){ const u = v(a,base), w = v(b,base); return { zoom:u.zoom*(w.zoom/u.zoom)**e, x:m(u.x,w.x,e), y:m(u.y,w.y,e), tx:m(u.tx,w.tx,e), ty:m(u.ty,w.ty,e) }; } };
}
