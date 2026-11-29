/**
 * Lexique français -> anglais pour composer les prompts des calques.
 * Les clés sont en minuscules et sans accents (voir `fold`).
 * Un mot inconnu n'est pas perdu : il est envoyé tel quel au modèle.
 */

export const fold = (w: string) =>
  w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Mots qui décrivent le décor (fond de la scène). */
export const BACKGROUNDS: Record<string, string> = {
  foret: 'dense forest', bois: 'woods', jungle: 'tropical jungle', plage: 'sandy beach',
  mer: 'open sea', ocean: 'ocean', lac: 'calm lake', riviere: 'river', fleuve: 'wide river',
  montagne: 'mountains', montagnes: 'mountains', colline: 'rolling hills', collines: 'rolling hills',
  desert: 'desert dunes', dune: 'sand dunes', dunes: 'sand dunes', ville: 'city skyline',
  paris: 'Paris with the Eiffel Tower', londres: 'London', tokyo: 'Tokyo streets', venise: 'Venice canals',
  rue: 'city street', ruelle: 'narrow alley', campagne: 'countryside', champ: 'open field', champs: 'fields',
  prairie: 'green meadow', espace: 'outer space with planets', cosmos: 'cosmos nebula', ile: 'tropical island',
  grotte: 'cave interior', jardin: 'garden', parc: 'park', port: 'harbor', village: 'small village',
  marais: 'swamp', volcan: 'volcano', cascade: 'waterfall', canyon: 'canyon', glacier: 'glacier',
  savane: 'african savanna', banquise: 'arctic ice floe', route: 'country road', autoroute: 'highway',
  pont: 'bridge', ciel: 'wide sky', cuisine: 'kitchen interior', chambre: 'bedroom interior',
  salon: 'living room interior', bureau: 'office interior', restaurant: 'restaurant interior',
  bibliotheque: 'library interior', stade: 'stadium', gare: 'train station', aeroport: 'airport',
  ecole: 'school', falaise: 'cliffs', vallee: 'valley', lagon: 'lagoon', recif: 'coral reef',
  fond: '', horizon: '',
};

/** Ambiances : moment de la journée, météo, saison. */
export const MOODS: Record<string, string> = {
  coucher: 'sunset', couchant: 'sunset', crepuscule: 'sunset',
  aube: 'dawn', aurore: 'dawn', lever: 'dawn', leve: 'dawn', matin: 'dawn',
  nuit: 'night', minuit: 'night', soir: 'night', etoiles: 'night', etoile: 'night', etoilee: 'night', lune: 'night',
  midi: 'day', jour: 'day', ensoleille: 'day', soleil: 'sunny',
  pluie: 'rain', pluvieux: 'rain', pleut: 'rain',
  neige: 'snow', enneige: 'snow', enneigee: 'snow', enneiges: 'snow', enneigees: 'snow', hiver: 'snow', neigeux: 'snow',
  brume: 'fog', brouillard: 'fog', brumeux: 'fog',
  orage: 'storm', tempete: 'storm', eclair: 'storm', eclairs: 'storm',
  automne: 'autumn', printemps: 'spring', ete: 'summer',
};

export const MOOD_PROMPTS: Record<string, string> = {
  sunset: 'golden hour sunset, warm orange and purple sky',
  dawn: 'soft pink dawn light',
  night: 'night, starry sky, moonlight',
  day: 'bright daylight, blue sky',
  sunny: 'sunny day',
  rain: 'rainy weather, wet reflections',
  snow: 'snowy winter landscape',
  fog: 'misty fog',
  storm: 'dramatic storm clouds, lightning',
  autumn: 'autumn colors',
  spring: 'spring blossoms',
  summer: 'summer atmosphere',
};

/** Éclairage appliqué aux calques d'objets pour qu'ils collent à l'ambiance. */
export const MOOD_LIGHT: Record<string, string> = {
  sunset: 'warm sunset rim light', dawn: 'soft pink morning light', night: 'cool moonlight',
  storm: 'dramatic lighting', fog: 'soft diffuse light', snow: 'cold winter light',
};

export type Size = 'XS' | 'S' | 'M' | 'L' | 'XL';
export const SIZE_SCALE: Record<Size, number> = { XS: 0.12, S: 0.2, M: 0.32, L: 0.44, XL: 0.6 };

interface ObjectEntry { en: string; size: Size; sky?: boolean }

const o = (en: string, size: Size, sky = false): ObjectEntry => ({ en, size, sky });

/** Objets connus (taille relative, et s'ils vivent dans le ciel). */
export const OBJECTS: Record<string, ObjectEntry> = {
  loup: o('wolf', 'M'), chien: o('dog', 'S'), chat: o('cat', 'S'), renard: o('fox', 'S'), ours: o('bear', 'L'),
  cerf: o('deer', 'M'), biche: o('doe', 'M'), cheval: o('horse', 'L'), lion: o('lion', 'M'), tigre: o('tiger', 'M'),
  elephant: o('elephant', 'XL'), girafe: o('giraffe', 'XL'), lapin: o('rabbit', 'XS'), ecureuil: o('squirrel', 'XS'),
  oiseau: o('bird', 'XS', true), aigle: o('eagle', 'S', true), hibou: o('owl', 'S'), corbeau: o('raven', 'XS', true),
  mouette: o('seagull', 'XS', true), papillon: o('butterfly', 'XS', true), 'chauve-souris': o('bat', 'XS', true), chevaux: o('horses', 'L'), animaux: o('animals', 'M'),
  dragon: o('dragon', 'XL', true), licorne: o('unicorn', 'L'), dinosaure: o('dinosaur', 'XL'), requin: o('shark', 'L'),
  baleine: o('whale', 'XL'), dauphin: o('dolphin', 'M'), poisson: o('fish', 'XS'), serpent: o('snake', 'S'),
  vache: o('cow', 'L'), mouton: o('sheep', 'M'), cochon: o('pig', 'M'), poule: o('chicken', 'XS'), canard: o('duck', 'XS'),
  singe: o('monkey', 'S'), panda: o('panda', 'M'), pingouin: o('penguin', 'S'), manchot: o('penguin', 'S'),
  homme: o('man', 'M'), femme: o('woman', 'M'), enfant: o('child', 'S'), fille: o('girl', 'S'), garcon: o('boy', 'S'),
  personne: o('person', 'M'), bebe: o('baby', 'XS'), chevalier: o('knight', 'M'), princesse: o('princess', 'M'),
  prince: o('prince', 'M'), roi: o('king', 'M'), reine: o('queen', 'M'), sorcier: o('wizard', 'M'), sorciere: o('witch', 'M'),
  robot: o('robot', 'M'), astronaute: o('astronaut', 'M'), pirate: o('pirate', 'M'), soldat: o('soldier', 'M'),
  ninja: o('ninja', 'M'), samourai: o('samurai', 'M'), fantome: o('ghost', 'M'), zombie: o('zombie', 'M'),
  vampire: o('vampire', 'M'), fee: o('fairy', 'S', true), ange: o('angel', 'M', true), viking: o('viking', 'M'),
  voiture: o('car', 'L'), ferrari: o('Ferrari sports car', 'L'), moto: o('motorcycle', 'M'), velo: o('bicycle', 'M'),
  camion: o('truck', 'XL'), bus: o('bus', 'XL'), train: o('train', 'XL'), tracteur: o('tractor', 'L'),
  avion: o('airplane', 'L', true), helicoptere: o('helicopter', 'L', true), fusee: o('rocket', 'L'),
  soucoupe: o('flying saucer', 'L', true), bateau: o('boat', 'L'), voilier: o('sailboat', 'L'), navire: o('ship', 'XL'),
  barque: o('rowboat', 'M'), maison: o('house', 'XL'), cabane: o('wooden cabin', 'L'), chateau: o('castle', 'XL'),
  tour: o('tower', 'XL'), phare: o('lighthouse', 'XL'), eglise: o('church', 'XL'), immeuble: o('building', 'XL'),
  moulin: o('windmill', 'XL'), tente: o('tent', 'L'), arbre: o('tree', 'XL'), sapin: o('pine tree', 'XL'),
  palmier: o('palm tree', 'XL'), fleur: o('flower', 'XS'), fleurs: o('flowers', 'S'), rocher: o('rock', 'M'),
  pierre: o('stone', 'S'), feu: o('campfire', 'S'), lanterne: o('lantern', 'XS'), banc: o('bench', 'M'),
  table: o('table', 'M'), chaise: o('chair', 'S'), lampe: o('lamp', 'S'), guitare: o('guitar', 'S'), piano: o('piano', 'M'),
  livre: o('book', 'XS'), epee: o('sword', 'S'), tresor: o('treasure chest', 'S'), coffre: o('chest', 'S'),
  ballon: o('balloon', 'S', true), montgolfiere: o('hot air balloon', 'L', true), nuage: o('cloud', 'L', true),
  planete: o('planet', 'L', true), statue: o('statue', 'L'), fontaine: o('fountain', 'L'), pyramide: o('pyramid', 'XL'),
  cube: o('cube', 'S'), sphere: o('sphere', 'S'), boule: o('sphere', 'S'), cylindre: o('cylinder', 'S'),
  cone: o('cone', 'S'), tore: o('torus', 'S'), anneau: o('ring', 'S'), donut: o('donut', 'XS'),
  lampadaire: o('street lamp', 'L'), bonhomme: o('snowman', 'M'),
  champignon: o('mushroom', 'XS'), citrouille: o('pumpkin', 'S'), gateau: o('cake', 'XS'), pizza: o('pizza', 'XS'),
};

/** Verbes et adjectifs fréquents (le reste est envoyé tel quel). */
export const MODIFIERS: Record<string, string> = {
  hurle: 'howling', hurlant: 'howling', court: 'running', courant: 'running', dort: 'sleeping', endormi: 'sleeping',
  endormie: 'sleeping', vole: 'flying', volant: 'flying', nage: 'swimming', marche: 'walking', saute: 'jumping',
  mange: 'eating', danse: 'dancing', chante: 'singing', joue: 'playing', assis: 'sitting', assise: 'sitting',
  debout: 'standing', traverse: 'crossing', regarde: 'looking', rugit: 'roaring', galope: 'galloping', brule: 'burning',
  rouge: 'red', rouges: 'red', bleu: 'blue', bleue: 'blue', vert: 'green', verte: 'green', jaune: 'yellow',
  noir: 'black', noire: 'black', blanc: 'white', blanche: 'white', rose: 'pink', violet: 'purple', violette: 'purple',
  orange: 'orange', gris: 'grey', grise: 'grey', dore: 'golden', doree: 'golden', argente: 'silver', marron: 'brown',
  geant: 'giant', geante: 'giant', petit: 'small', petite: 'small', grand: 'large', grande: 'large', vieux: 'old',
  vieille: 'old', jeune: 'young', magique: 'magical', ancien: 'ancient', ancienne: 'ancient', mignon: 'cute',
  mignonne: 'cute', feroce: 'fierce', brillant: 'shining', lumineux: 'glowing', lumineuse: 'glowing', sombre: 'dark',
  mysterieux: 'mysterious', mysterieuse: 'mysterious', enorme: 'huge', minuscule: 'tiny', rapide: 'fast',
  armure: 'armor', combat: 'fighting', combattant: 'fighting', bois: 'wooden', metal: 'metal', cristal: 'crystal', or: 'gold', futuriste: 'futuristic', mecanique: 'mechanical',
};

export const DETERMINERS = new Set([
  'un', 'une', 'des', 'le', 'la', 'les', 'l', 'deux', 'trois', 'quatre', 'cinq', 'plusieurs', 'quelques',
  'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'votre', 'leur', 'leurs',
  'ce', 'cet', 'cette', 'ces', 'du', 'au', 'aux',
]);

export const COUNTS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, des: 3, plusieurs: 3, quelques: 3, les: 3, mes: 3, tes: 3, ses: 3, ces: 3, aux: 3,
};

/** Mots qui coupent un groupe nominal. */
export const BREAKERS = new Set([
  'et', 'avec', 'dans', 'sur', 'sous', 'pres', 'au', 'aux', 'a', 'de', 'd', 'du', 'des', 'en', 'vers', 'devant',
  'derriere', 'entre', 'par', 'pour', 'sans', 'chez', 'contre', 'que', 'ou', 'mais', 'puis', 'alors', 'pendant',
  'le', 'la', 'les', 'l', 'un', 'une', 'il', 'elle', 'ils', 'elles', 'on', 'se', 's', 'y', 'ne', 'pas', 'tres',
  'loin', 'autour', 'face', 'cote', 'pendant', 'quand', 'comme', 'tandis',
]);

/** Mots jamais pris pour des objets. */
export const IGNORED = new Set([
  'horizon', 'fond', 'gauche', 'droite', 'centre', 'milieu', 'premier', 'plan', 'cote', 'bord', 'haut', 'bas',
  'sol', 'scene', 'image', 'photo', 'moment', 'temps', 'fois', 'chose', 'lumiere', 'ombre', 'vent', 'air', 'eau',
  'monde', 'vie', 'idee', 'tombe', 'tombent', 'allume', 'allument', 'arrive', 'est', 'sont', 'a', 'ont',
]);
