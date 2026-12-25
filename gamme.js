// La gamme : tout ce qu'on peut choisir, a un seul endroit. Ajouter une couleur ici suffit pour qu'elle existe partout.
// pastille : le rond de la page produit ; coque : la teinte que prend la lumiere en traversant ; masse : la teinte de surface.
// touches : les duos de boutons qui vont avec cette coque, et eux seuls sont proposes. Le premier est celui d'origine.
export const COQUES = {
  blue:   { nom:'Blue',       pastille:'#2f8af0', coque:'#1f97ff', masse:'#4aa8f7', touches:['green-pink','red-green','orange-violet','pink-orange','orange-green','red-turquoise'], corde:'red' },
  neon:   { nom:'Neon green', pastille:'#8df02a', coque:'#8cff1f', masse:'#96f52c', touches:['violet-orange','pink-cobalt','red-cobalt','violet-pink','cobalt-orange','pink-turquoise'], corde:'blue' },
  yellow: { nom:'Yellow',     pastille:'#ffd42a', coque:'#ffdd3a', masse:'#ffd52e', touches:['pink-cobalt','violet-green','turquoise-pink','cobalt-green','violet-turquoise','cobalt-orange'], corde:'red' },
  orange: { nom:'Orange',     pastille:'#ff7f1f', coque:'#ff8a1c', masse:'#ff8b26', touches:['violet-turquoise','cobalt-green','pink-cobalt','emerald-pink','violet-green','turquoise-pink'], corde:'blue' },
  red:    { nom:'Red',        pastille:'#ee2b2b', coque:'#ff3a30', masse:'#fb3f38', touches:['cobalt-green','turquoise-pink','violet-green','cobalt-pink','turquoise-violet','green-pink'], corde:'yellow' },
  pink:   { nom:'Pink',       pastille:'#f955a8', coque:'#ff52ac', masse:'#ff74bb', touches:['red-cobalt','green-orange','cobalt-green','orange-turquoise','violet-green','red-emerald'], corde:'green' },
  violet: { nom:'Violet',     pastille:'#7d3cf0', coque:'#8a3dff', masse:'#9a62f5', touches:['green-orange','orange-pink','red-turquoise','green-pink','turquoise-orange','red-green'], corde:'yellow' },
  clear:  { nom:'Clear',      pastille:'#f3f5f5', coque:'#eef6f8', masse:'#f1f6f7', touches:['turquoise-red','cobalt-red','green-violet','pink-cobalt','orange-violet','green-pink'], corde:'red' },
};
// Les teintes de bouton : franches. Un duo = deux couleurs differentes, jamais de blanc, de noir, de jaune ni deux nuances de la meme.
const TEINTES = {
  red:['Red','#e4002b'], orange:['Orange','#fe5000'], pink:['Pink','#ff3eb5'], green:['Green','#44d62c'],
  emerald:['Emerald','#00a651'], turquoise:['Aqua','#00c1d4'], cobalt:['Blue','#0047bb'], violet:['Violet','#7a1fd1'],
};
// Les duos, tires des listes de COQUES
export const TOUCHES = Object.fromEntries(Object.values(COQUES).flatMap(c=>c.touches).map(duo=>{ const [a,b] = duo.split('-').map(t=>TEINTES[t]); return [duo,{ nom:`${a[0]}, ${b[0].toLowerCase()}`, a:a[1], b:b[1] }]; }));
// temoin : le petit fil d'une autre couleur dans la tresse
export const CORDES = {
  red:    { nom:'Red',    teinte:'#d0101b', temoin:'#ffc000' },
  blue:   { nom:'Blue',   teinte:'#1238d8', temoin:'#ff4f9a' },
  yellow: { nom:'Yellow', teinte:'#ffc000', temoin:'#1b1c1f' },
  green:  { nom:'Green',  teinte:'#00873a', temoin:'#ffc000' },
};
// Une tenue = une coque, deux boutons, une corde. Chaque coque a son accord d'origine.
export const tenue = coque => ({ coque, touches:COQUES[coque].touches[0], corde:COQUES[coque].corde });
// Les prix, en euros. un : un seul Boo ; deux : chacun, si on en prend deux ; corde et cordes : une corde en plus, ou deux
export const PRIX = { un:119, deux:100, corde:12, cordes:20 };
export const total = (boos,cordes) => (boos>1?boos*PRIX.deux:PRIX.un)+Math.floor(cordes/2)*PRIX.cordes+cordes%2*PRIX.corde;
