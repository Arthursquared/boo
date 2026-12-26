// La cadence : quand l'appareil peine, on calcule un peu moins de points, jusqu'a retrouver une image fluide.
//   const c = creerCadence(finesse => ..., { de:2, plancher:1.25 });   c.passer(ms) a chaque image, ms = le temps depuis la precedente
// Si deux baisses ne gagnent rien, ce n'est pas la finesse qui ralentit (un telephone en economie d'energie reste a 30 images par seconde) : on rend la nettete et on n'y touche plus.
const RODAGE = 15, MESURE = 45, LENT = 21, PAS = .8;
export function creerCadence(changer, { de, plancher }){
  let finesse = de, n = 0, somme = 0, reference = 0, baisses = 0, fini = false;
  const mettre = f => { if(f===finesse) return; finesse = f; changer(f); };
  return { get finesse(){ return finesse; }, oublier(){ n = somme = 0; },
    passer(ms){ if(fini||ms>400||++n<=RODAGE) return; somme += ms; if(n<RODAGE+MESURE) return; const m = somme/MESURE; n = somme = 0;
      if(m<=LENT){ baisses = 0; reference = 0; return; }
      if(!reference) reference = m; else if(m<reference*.9){ reference = m; baisses = 0; } else if(baisses>=2){ fini = true; mettre(de); return; }
      if(finesse<=plancher){ return; } baisses++; mettre(Math.max(plancher,finesse*PAS)); } };
}
