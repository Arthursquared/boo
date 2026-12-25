// La gamme : tout ce qu'on peut choisir, a un seul endroit. Ajouter une couleur ici suffit pour qu'elle existe partout.
// pastille : le rond de la page produit ; coque : la teinte que prend la lumiere en traversant ; masse : la teinte de surface.
// touches : les duos de boutons qui vont avec cette coque, et eux seuls sont proposes. Le premier est celui d'origine.
export const COQUES = {
  blue:   { nom:'Blue',       pastille:'#2f8af0', coque:'#1f97ff', masse:'#4aa8f7', touches:['pink-rose','pink-white','orange-white','lime-white'], corde:'red' },
  neon:   { nom:'Neon green', pastille:'#8df02a', coque:'#8cff1f', masse:'#96f52c', touches:['violet-lilac','black-white','cobalt-white','pink-white'], corde:'blue' },
  yellow: { nom:'Yellow',     pastille:'#ffd42a', coque:'#ffdd3a', masse:'#ffd52e', touches:['cobalt-white','black-white','violet-lilac','pink-white'], corde:'red' },
  orange: { nom:'Orange',     pastille:'#ff7f1f', coque:'#ff8a1c', masse:'#ff8b26', touches:['cobalt-sky','violet-lilac','pink-white','black-white'], corde:'blue' },
  red:    { nom:'Red',        pastille:'#ee2b2b', coque:'#ff3a30', masse:'#fb3f38', touches:['rose-white','sky-white','lilac-white','black-white'], corde:'yellow' },
  pink:   { nom:'Pink',       pastille:'#f955a8', coque:'#ff52ac', masse:'#ff74bb', touches:['orange-white','red-white','cobalt-white','violet-lilac'], corde:'green' },
  violet: { nom:'Violet',     pastille:'#7d3cf0', coque:'#8a3dff', masse:'#9a62f5', touches:['lime-white','orange-white','pink-white','mint-white'], corde:'yellow' },
  clear:  { nom:'Clear',      pastille:'#f3f5f5', coque:'#eef6f8', masse:'#f1f6f7', touches:['red-black','cobalt-sky','orange-black','pink-orange'], corde:'red' },
};
// Les teintes de bouton. Le second bouton est calme (blanc, noir) ou de la meme famille que le premier.
const TEINTES = {
  pink:['Pink','#ff4f9a'], rose:['Rose','#ffb3d0'], red:['Red','#e30f19'], orange:['Orange','#ff5a00'], lime:['Lime','#b4f52a'], mint:['Mint','#6fe3bd'],
  sky:['Sky','#6cc0ff'], cobalt:['Cobalt','#1238d8'], violet:['Violet','#6a22e0'], lilac:['Lilac','#b99bff'], white:['White','#f1f0ec'], black:['Black','#17181b'],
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
