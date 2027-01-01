// Personvernet for appen sto tidligere på denne siden, med ett avsnitt per del. Det er flyttet til appens egen side
// (beslutning 0015). Gamle lenker med ankrene til de avsnittene sendes videre dit, til samme anker. Andre besøk merker
// ingenting.
const MOVED = ['felles', 'flylogg', 'vaeret', 'luftrom', 'status', 'kunnskap'];
const id = location.hash.slice(1);
if (MOVED.includes(id)) {
  // Appen har bare norsk personvernside, også for lenker fra den engelske siden her
  location.replace(`https://app.hofstad.net/personvern/#${id}`);
}
