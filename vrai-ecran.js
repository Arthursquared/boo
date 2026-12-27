// Les vrais ecrans de Boo, pour le site : quatre moments a essayer, dessines dans un canvas de 244 x 180 points.
//   const ecran = await creerVraiEcran({ base: new URL('./vrais-ecrans/', import.meta.url) });   // la page a deja charge la police Geist
//   await ecran.montrer('message');      // 'message', 'question', 'repas' ou 'paquet'
//   ecran.peindre(ctx, secondes);        // a chaque image, par le moteur de la page : aucune boucle ici
//   ecran.secouer(); ecran.jaune(); ecran.rose(); ecran.tourner(1);   // rendent vrai si le geste a servi
//   ecran.cliquer();                     // le clic de la molette : coupe ou remet le son (une cloche le dit a l'ecran), et rend vrai si le son est coupe
//   ecran.boutons = ['#FFD21C', '#F551C2'];   // les couleurs, gauche et droite, de ce Boo-la
// JAUNE (gauche) : ouvre, passe la phrase, la rejoue quand elle est finie, dit oui, choisit. ROSE (droite) : ferme, dit non, recule ; il ne rejoue jamais rien.
//   ecran.quand = (etat) => {};          // a chaque changement ; ecran.etat donne la meme chose
//   ecran.liberer('message');            // rend la memoire d'un moment qu'on ne montre plus
// etat : { moment, phase, attend, phrase, choix, muet }. attend : 'secousse', 'jaune', 'reponse' (jaune oui, rose non), 'molette', 'choix' (molette puis jaune) ou null.
// Apres une phrase (phase 'fini'), attend vaut 'encore' : jaune la rejoue, une secousse en donne une autre, rose range le rappel.
// Pour un dessin plus net, agrandir le contexte avant d'appeler peindre : ctx.setTransform(2, 0, 0, 2, 0, 0).
import { pourSoi } from './ecran.js';
export const PX = 244, PY = 180, MOMENTS = ['message', 'question', 'repas', 'paquet'];

const JAUNE = '#FFD21C', ROSE = '#F551C2', TAU = Math.PI * 2, U = PX / 502, HAUT = PY / U; // les textes gardent les mesures de la demo : 502 points de large
const { min, max, sin, cos, exp, floor, abs } = Math;
const borne = (v) => min(1, max(0, v)), mel = (a, b, k) => a + (b - a) * k, passe = (t, a, b) => { const k = borne((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const toile = (l, h) => Object.assign(document.createElement('canvas'), { width: l, height: h });

// Ce qu'elle dit et ce qu'on lui propose : des phrases inventees
const PHRASES = ['I made two coffees again. Yours is the one with too much milk and a tiny kiss.', 'I just told a stranger about your laugh. They want to meet you now.', 'The waiter asked if I was waiting for someone. I said yes, always you.'];
// Pour soi, personne n'ecrit : la secousse donne tout de suite une petite phrase, et la bouche reste fermee (regles C9 et D4). Phrases de phrases/phrases.json
const PENSEES = ['I\u2019m drinking tea. Very elegant. Look at my finger.', 'They spelled my name wrong. I\u2019m Bob now.', 'Shall we stay for one more? I\u2019m already sitting.'];
const QUESTION = 'Shall I look for your star?', REPONSES = { oui: ['Found it! It just winked.', 4.4], non: ['Let\u2019s look at all of them, then.', 2.6] }; // la phrase, et quand elle vient dans le film
const PLATS = [{ cle: 'frites', nom: 'French fries', dit: 'I only came for the fries.' }, { cle: 'burger', nom: 'Burger', dit: 'It\u2019s bigger than my head. I accept.' }, { cle: 'milkshake', nom: 'Strawberry milkshake', dit: 'Two straws. Just in case.' }];
const PAQUETS = [{ cle: 'moities', nom: 'Two halves tee' }, { cle: 'mohair', nom: 'Fuzzy stripes' }];
const FICHIERS = {
  message: { d: ['cafe-fond', 'cafe-repos', 'cafe-tourne', 'cafe-parle', 'cafe-bouches'], puis: [] },
  question: { d: ['toit-fond', 'toit-repos', 'toit-tourne', 'toit-parle', 'toit-bouches'], puis: ['toit-oui', 'toit-oui-ciel', 'toit-non', 'toit-non-ciel'] },
  repas: { d: ['table-fond', 'table-repos', 'menu-frites', 'menu-burger', 'menu-milkshake'], puis: ['table-frites', 'table-burger', 'table-milkshake'] },
  paquet: { d: ['paquet-moities'], puis: ['paquet-mohair'] },
};

// La bouche suit les syllabes, puis se ferme : 24 formes par seconde, et le moment ou chaque mot est dit
const paroles = {};
function parole(texte) {
  if (paroles[texte]) return paroles[texte]; let bouche = ''; const mots = [];
  for (const m of texte.split(' ')) { mots.push(bouche.length / 24); const n = max(1, (m.match(/[aeiouy]+/gi) || []).length); for (let i = 0; i < n; i++) bouche += i % 2 ? '1221' : '1331'; bouche += '0'.repeat(/[.!?]$/.test(m) ? 7 : /,$/.test(m) ? 4 : 1); }
  return paroles[texte] = { bouche, mots, duree: bouche.length / 24 };
}

export async function creerVraiEcran({ base, police = 'Geist, sans-serif' } = {}) {
  const adresse = (f) => new URL(f, base || new URL('./images/', import.meta.url)), M = await (await fetch(adresse('moments.json'))).json();
  const IM = {}, enCours = {}, scene = toile(PX, PY), s = scene.getContext('2d'), avant = toile(PX, PY), flou1 = toile(126, 90), flou2 = toile(63, 45);
  const SOLO = pourSoi(), DITS = SOLO ? PENSEES : PHRASES; let moment = null, phase = '', depuis = 0, T = 0, fondu = -9, secousse = -9, nPhrase = 0, nPaquet = 0, dit = '', coupe = 0, reponse = '', plat = 0, vu = 0, muet = false, cloche = -9, rejouable = false, refuse = false;

  // ---- Les images
  const charger = (n) => IM[n] ? Promise.resolve() : enCours[n] = enCours[n] || (async () => { const i = new Image(); i.src = adresse(n + '.webp'); await i.decode(); if (enCours[n]) IM[n] = i; })().finally(() => { delete enCours[n]; });
  const preparer = async (nom) => { await Promise.all(FICHIERS[nom].d.map(charger)); FICHIERS[nom].puis.reduce((p, n) => p.then(() => charger(n)), Promise.resolve()).catch(() => {}); };
  const liberer = (nom) => { if (nom === moment) moment = null; for (const n of [...FICHIERS[nom].d, ...FICHIERS[nom].puis]) { delete IM[n]; delete enCours[n]; } };

  // ---- Dessiner une bande : la k-ieme image, a sa place sur le fond
  const fond = (lieu) => IM[lieu + '-fond'] && s.drawImage(IM[lieu + '-fond'], 0, 0);
  function image(lieu, nom, k) { const im = IM[`${lieu}-${nom.replace('Ciel', '-ciel')}`], b = M[lieu][nom]; if (!im) return; k = min(b.n - 1, max(0, floor(k))); const [x, y, l, h] = b.cadre; s.drawImage(im, k % b.colonnes * l, floor(k / b.colonnes) * h, l, h, x, y, l, h); }
  const repos = (lieu, t) => { fond(lieu); image(lieu, 'repos', t * 12 % M[lieu].repos.n); };
  function levres(lieu, k, forme) { const b = M[lieu].bouches, im = IM[lieu + '-bouches']; if (!forme || !im) return; k = floor(k) % b.pos.length; const [l, h] = b.taille; s.drawImage(im, k * l, (forme - 1) * h, l, h, b.pos[k][0], b.pos[k][1], l, h); }
  // elle se tourne, parle, puis retourne a ses affaires
  const VOIX = 1, tour = (lieu) => M[lieu].tourne.n / 12;
  function parler(lieu, d) { const p = parole(dit), fin = coupe || VOIX + p.duree + 1.6, a = tour(lieu), n = M[lieu].parle.n; fond(lieu);
    if (d < a) image(lieu, 'tourne', d * 12); else if (d < fin) { const k = (d - a) * 12 % n; image(lieu, 'parle', k); if (!SOLO) levres(lieu, k, +(p.bouche[floor((d - VOIX) * 24)] || 0)); } else image(lieu, 'tourne', (a - (d - fin)) * 12); return d > fin + a; }

  // ---- Le verre, la bulle et les pastilles, comme dans la demo
  const embuer = () => { const a = flou1.getContext('2d'), b = flou2.getContext('2d'); a.imageSmoothingQuality = b.imageSmoothingQuality = 'high'; a.drawImage(scene, 0, 0, 126, 90); for (let i = 0; i < 3; i++) { b.drawImage(flou1, 0, 0, 63, 45); a.drawImage(flou2, 0, 0, 126, 90); } };
  function verre(c, X, Y, l, h, r) { c.save(); c.beginPath(); c.roundRect(X, Y, l, h, r); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(flou2, 0, 0, 502, HAUT); c.fillStyle = 'rgba(28,20,44,.54)'; c.fillRect(X, Y, l, h); c.restore(); c.beginPath(); c.roundRect(X + .75, Y + .75, l - 1.5, h - 1.5, r - .6); c.strokeStyle = 'rgba(255,255,255,.32)'; c.lineWidth = 1.5; c.stroke(); }
  const coupes = {};
  function couper(c, texte, large) { // des lignes de longueurs voisines, jamais un mot seul a la fin
    const net = document.fonts.check(c.font), cle = c.font + texte; if (net && coupes[cle]) return coupes[cle]; const mots = texte.split(' '), esp = c.measureText(' ').width;
    const essai = (q) => { const L = [[]]; let x = 0; mots.forEach((m, n) => { const l = c.measureText(m).width; if (x && x + l > q) { L.push([]); x = 0; } L[L.length - 1].push({ m, x, l, n }); x += l + esp; }); return L; }, finDe = (g) => g[g.length - 1].x + g[g.length - 1].l;
    const L0 = essai(large); let bon = L0; for (let q = large - 4; q > large * .6; q -= 4) { const L = essai(q); if (L.length > L0.length) break; bon = L; if (finDe(L[L.length - 1]) > q * .55) break; } bon.large = max(...bon.map(finDe)); if (net) coupes[cle] = bon; return bon;
  }
  function bulle(c, texte, t, fin, enHaut = false) { // t : depuis son arrivee ; elle eclot d'en bas, et les mots s'eclairent quand ils sont dits
    if (t <= 0 || t >= fin) return; const i = borne(t / .5), f = passe(t, fin - .25, fin), z = mel(.55, 1, 1 - (1 - i) ** 3 * cos(i * 5.2)) * (1 - f * .06), BAS = enHaut ? 14 : HAUT - 14; c.save(); c.globalAlpha *= borne(t / .16) * (1 - f); c.translate(251, BAS); c.scale(z, z); c.translate(-251, -BAS); c.font = `31px ${police}`; c.textBaseline = 'alphabetic';
    const L = couper(c, texte, 414), l = L.large + 56, h = L.length * 41 + 30, X = 251 - l / 2, Y = enHaut ? BAS : BAS - h, base = c.globalAlpha, { mots } = parole(texte); verre(c, X, Y, l, h, 40); c.fillStyle = '#FFF'; L.forEach((g, j) => { for (const w of g) { c.globalAlpha = base * mel(.42, 1, passe(t, mots[w.n] + .34, mots[w.n] + .56)); c.fillText(w.m, X + 28 + w.x, Y + 15 + j * 41 + 31.5); } }); c.restore();
  }
  function pastille(c, k, texte, { point, roue, haut = HAUT - 66, X } = {}) { if (k <= 0) return 0; c.save(); c.globalAlpha *= k; c.font = `500 25px ${police}`; c.textBaseline = 'alphabetic'; const m = point || roue !== undefined ? 62 : 24, l = c.measureText(texte).width + m + 26, x = X ?? 251 - l / 2, y = haut + 14 * (1 - k); verre(c, x, y, l, 52, 26);
    if (point) { c.fillStyle = point; c.beginPath(); c.arc(x + 32, y + 26, 12, 0, TAU); c.fill(); }
    if (roue !== undefined) { c.save(); c.translate(x + 33, y + 26); c.rotate(roue); c.fillStyle = '#C9CDD6'; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill(); c.fillStyle = '#8D93A1'; for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.fillRect(-1, -14, 2, 5); } c.fillStyle = '#F4F5F8'; c.beginPath(); c.arc(0, 0, 7.5, 0, TAU); c.fill(); c.restore(); }
    c.fillStyle = '#FFF'; c.fillText(texte, x + m, y + 34.5); c.restore(); return l; }
  function menu(c, k) { // l'etagere de verre : le plat choisi au milieu, un peu plus grand
    if (k <= 0) return; vu += (plat - vu) * .3; const Y = HAUT - 128 + 40 * (1 - k); c.save(); c.globalAlpha *= k; verre(c, 16, Y, 470, 114, 34); c.beginPath(); c.roundRect(16, Y, 470, 114, 34); c.clip(); const base = c.globalAlpha;
    PLATS.forEach((o, i) => { const e = i - vu, q = max(0, 1 - abs(e)), im = IM['menu-' + o.cle]; if (!im) return; const r = (56 + 26 * q) / max(im.width, im.height), l = im.width * r, h = im.height * r; c.globalAlpha = base * (.55 + .45 * q); c.drawImage(im, 251 + e * 98 - l / 2, Y + 47 - 5 * q - h / 2, l, h); });
    c.globalAlpha = base; c.fillStyle = '#FFF'; c.font = `500 23px ${police}`; c.textAlign = 'center'; c.fillText(PLATS[plat].nom, 251, Y + 103); c.restore(); }
  function sonnette(c, k) { // en haut a droite : barree tant que le son est coupe, entiere un instant quand il revient
    if (k <= 0) return; c.save(); c.globalAlpha *= k; c.translate(452, 48); c.fillStyle = 'rgba(14,22,32,.72)'; c.beginPath(); c.arc(0, 0, 21, 0, TAU); c.fill(); c.strokeStyle = c.fillStyle = '#FFF'; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-9, 6); c.quadraticCurveTo(-6, 3, -6, -2); c.arc(0, -3, 6, Math.PI, 0); c.quadraticCurveTo(6, 3, 9, 6); c.closePath(); c.stroke(); c.beginPath(); c.arc(0, 10, 2, 0, TAU); c.fill(); if (muet) { c.strokeStyle = '#FFCE2E'; c.beginPath(); c.moveTo(-11, -11); c.lineTo(11, 11); c.stroke(); } c.restore(); }
  function onde(t) { // la secousse est recue : une petite vague part du centre, la scene reste visible
    const k = t / 1.05; if (k <= 0 || k >= 1) return; const r = 200 * (1 - (1 - k) ** 1.7), a = .5 * passe(r, 30, 85) * (1 - passe(k, .7, 1)), g = s.createRadialGradient(PX / 2, PY / 2, max(0, r - 16), PX / 2, PY / 2, r + 16); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); s.fillStyle = g; s.fillRect(0, 0, PX, PY); }
  function iris(k) { if (k >= 1) return; s.fillStyle = '#08080A'; s.beginPath(); s.rect(0, 0, PX, PY); s.arc(PX / 2, 92, 155 * k, 0, TAU, true); s.fill(); }

  // ---- Le deroule
  const ATTEND = { attente: 'secousse', recu: 'jaune', choix: 'reponse', faim: 'molette', menu: 'choix', fini: 'secousse', calme: null };
  const etat = () => ({ moment, phase, attend: phase === 'fini' && moment === 'message' ? 'encore' : ATTEND[phase] || null, phrase: ['parle', 'demande', 'film', 'mange'].includes(phase) ? dit : null, choix: phase === 'menu' ? PLATS[plat].nom : null, muet });
  const ici = { quand: null, boutons: [JAUNE, ROSE] }; // les deux couleurs, gauche et droite, de ce Boo-la
  function aller(p, doux = true) { if (doux) { avant.getContext('2d').drawImage(scene, 0, 0); fondu = T; } phase = p; depuis = T; if (ici.quand) ici.quand(etat()); }
  const debuter = () => ({ message: 'attente', question: 'demande', repas: 'faim', paquet: 'attente' })[moment];
  async function montrer(nom) { await preparer(nom); moment = nom; dit = nom === 'question' ? QUESTION : ''; coupe = 0; secousse = -9; rejouable = refuse = false; aller(debuter(), false); return etat(); }

  function secouer() { if (!['attente', 'fini'].includes(phase) || !moment || T - depuis < .2) return false;
    if (moment === 'paquet') { if (phase === 'fini') { nPaquet = (nPaquet + 1) % PAQUETS.length; aller('attente'); return true; } if (!IM['paquet-' + PAQUETS[nPaquet].cle]) return false; }
    secousse = T; aller('secoue', false); return true; }
  const passer = () => { coupe = max(tour(moment === 'message' ? 'cafe' : 'toit'), T - depuis); return true; }; // la phrase s'arrete la, elle retourne a la scene
  const dire = () => { dit = DITS[nPhrase++ % DITS.length]; coupe = 0; rejouable = true; aller('parle'); return true; };
  function jaune() {
    if (phase === 'recu') return dire();
    if ((phase === 'parle' || phase === 'demande') && !coupe && T - depuis > .6) return passer();
    if (moment === 'message' && rejouable && ['fini', 'attente'].includes(phase)) { coupe = 0; aller('parle'); return true; } // reecouter
    if (phase === 'choix') return repondre('oui'); if (phase === 'menu') { const p = PLATS[plat]; if (!IM['table-' + p.cle]) return false; dit = p.dit; aller('mange', false); return true; } return false; }
  function rose() { // toujours un pas en arriere
    if (phase === 'parle' && !coupe) return passer(); if (phase === 'demande' && !coupe) { passer(); refuse = true; return true; } if (phase === 'choix') return repondre('non');
    if (phase === 'recu' || (phase === 'fini' && moment === 'message')) { aller('attente'); return true; } if (phase === 'menu') { aller('faim'); return true; } return false; }
  function cliquer() { muet = !muet; cloche = T; if (ici.quand) ici.quand(etat()); return muet; }
  function repondre(r) { if (!IM['toit-' + r]) return false; reponse = r; [dit] = REPONSES[r]; aller('film'); return true; }
  function tourner(sens) { if (phase === 'faim') { aller('menu', false); return true; } if (phase !== 'menu') return false; const p = min(PLATS.length - 1, max(0, plat + Math.sign(sens))); if (p === plat) return false; plat = p; if (ici.quand) ici.quand(etat()); return true; }

  // ---- Une image. d : depuis le debut de la phase
  const OUVRE = .5; // l'iris se ferme, puis s'ouvre
  function decor(d) {
    if (moment === 'message') { if (phase === 'parle') { if (parler('cafe', d)) aller('fini'); } else repos('cafe', T); }
    else if (moment === 'question') {
      if (phase === 'demande') { if (parler('toit', d)) { aller('choix'); if (refuse) { refuse = false; repondre('non'); } } }
      else if (phase === 'film') { const n = M.toit[reponse].n / 10; fond('toit'); image('toit', reponse, d * 10); image('toit', reponse + 'Ciel', d * 10); if (d > n) { aller('calme'); } }
      else { repos('toit', T); if (phase === 'calme' && d > 5) { dit = QUESTION; coupe = 0; aller('demande'); } } }
    else if (moment === 'repas') {
      if (phase === 'mange') { const c = PLATS[plat].cle, b = M.table[c], n = b.n / 10, e = d - OUVRE, z = OUVRE * 2 + n; if (e < 0 || d > z) repos('table', T); else { fond('table'); image('table', c, (e - .1) * 10); }
        iris(d < OUVRE ? 1 - passe(d, 0, OUVRE) : d < OUVRE + .5 ? passe(d, OUVRE, OUVRE + .5) : d < z ? 1 - passe(d, z - OUVRE, z) : passe(d, z, z + .5)); if (d > z + .5) aller('faim', false); }
      else repos('table', T); }
    else { const b = M.paquet[PAQUETS[nPaquet].cle], n = b.n; image('paquet', PAQUETS[nPaquet].cle, phase === 'ouvre' ? d * 10 : phase === 'fini' ? n - 1 : 0); if (phase === 'ouvre' && d > n / 10) aller('fini', false); }
  }
  function peindre(c, t) {
    T = t; if (!moment) { c.fillStyle = '#000'; c.fillRect(0, 0, PX, PY); return; }
    if (phase === 'secoue' && T - depuis > (moment === 'paquet' ? .7 : 1)) { if (moment === 'message' && SOLO) dire(); else aller(moment === 'paquet' ? 'ouvre' : 'recu', false); }
    let d = T - depuis; s.setTransform(1, 0, 0, 1, 0, 0); s.globalAlpha = 1; s.fillStyle = '#000'; s.fillRect(0, 0, PX, PY);
    const q = T - secousse, f = phase === 'secoue' ? 1 - passe(q, .55, .8) : 0, r = moment === 'paquet' && phase === 'attente' ? max(0, 1 - (d % 2.6) / .6) * .35 : 0, g = max(f, r); // elle balance le decor, tout doucement ; le paquet remue de temps en temps
    if (g > .01) { s.translate(PX / 2 + sin(T * 23) * 4.4 * g, PY / 2); s.rotate(sin(T * 27) * .016 * g); s.scale(1 + .06 * g, 1 + .06 * g); s.translate(-PX / 2, -PY / 2); }
    s.imageSmoothingQuality = 'high'; decor(d); d = T - depuis; s.setTransform(1, 0, 0, 1, 0, 0);
    if (moment === 'message') onde(q - .1); const k = (T - fondu) / .25; if (k < 1 && k >= 0) { s.globalAlpha = 1 - k; s.drawImage(avant, 0, 0); s.globalAlpha = 1; }
    c.save(); c.drawImage(scene, 0, 0); embuer(); c.scale(U, U); // l'image, puis ce qui s'ecrit par-dessus
    if (phase === 'attente') pastille(c, passe(d, .1, .4), moment === 'paquet' ? 'Shake it' : 'Shake me', { haut: moment === 'paquet' ? 14 : HAUT - 66 - 3 * abs(sin(T * 3)) });
    else if (phase === 'recu') pastille(c, passe(d, .05, .35), 'Open', { point: ici.boutons[0] });
    else if (phase === 'parle' || phase === 'demande') { const fin = coupe ? coupe + .2 : VOIX + parole(dit).duree + 1.7; bulle(c, dit, d - VOIX + .4, fin - VOIX + .4); }
    else if (phase === 'choix') { const a = passe(d, .1, .4); let X = 251 - 118; X += pastille(c, a, 'Yes', { point: ici.boutons[0], X }) + 14; pastille(c, a, 'No', { point: ici.boutons[1], X }); }
    else if (phase === 'film') { const a = d - REPONSES[reponse][1]; bulle(c, dit, a, min(parole(dit).duree + 2, M.toit[reponse].n / 10 - REPONSES[reponse][1]), reponse === 'non'); } // assise, son visage est en bas : la bulle passe en haut
    else if (phase === 'faim') pastille(c, passe(d, .3, .6), 'Pick my lunch', { roue: sin(T * 1.6) * 1.2 });
    else if (phase === 'menu') menu(c, passe(d, 0, .25));
    else if (phase === 'mange') bulle(c, dit, d - OUVRE - .9, parole(dit).duree + 2.2);
    else if (phase === 'ouvre') pastille(c, passe(d, 2.1, 2.35) * (1 - passe(d, 3.5, 3.75)), PAQUETS[nPaquet].nom, { haut: HAUT - 66 });
    else if (phase === 'fini' && moment === 'message') { const a = passe(d, .3, .6) * (1 - passe(d, 4, 4.3)); pastille(c, a, 'Again', { point: ici.boutons[0] }); if (d > 4.6) aller('attente', false); }
    sonnette(c, muet ? passe(T - cloche, 0, .15) : 1 - passe(T - cloche, 1.3, 1.6)); c.restore();
  }
  Object.defineProperty(ici, 'etat', { get: etat }); return Object.assign(ici, { peindre, montrer, preparer, liberer, secouer, jaune, rose, tourner, cliquer });
}
