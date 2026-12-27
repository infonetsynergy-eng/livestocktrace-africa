// The platform's modules in the order of the chain of custody, and which kinds of business each one serves.
// needs: 'admin' or 'operator' limits a module to those people. planned: agreed for later, listed in Settings only.
const LIVE = ['farm', 'market', 'vet', 'slaughterhouse', 'inspector', 'transport'], MEAT = ['slaughterhouse', 'processor', 'certifier', 'store', 'exporter'];
export const MODULES = [
  { k: 'overview', name: 'Executive overview', group: 'Command', operator: true, what: 'Stock, exceptions and activity along the whole chain' },
  { k: 'work', name: 'Work queue', group: 'Command', what: 'What is waiting for you, and every record you may make' },
  { k: 'registry', name: 'Livestock registry', group: 'Livestock', kinds: LIVE, what: 'Every animal, flock and herd you may see' },
  { k: 'identification', name: 'Identification', group: 'Livestock', kinds: ['farm', 'market', 'vet'], what: 'Passport codes, ear tags, official numbers and labels' },
  { k: 'farms', name: 'Farms and producers', group: 'Livestock', kinds: ['farm', 'market', 'vet', 'slaughterhouse'], what: 'Places, who runs them and what they hold' },
  { k: 'health', name: 'Animal health', group: 'Livestock', kinds: LIVE, what: 'Waiting periods, treatments, vaccinations and lab results' },
  { k: 'movement', name: 'Movement and custody', group: 'Livestock', kinds: ['farm', 'market', 'slaughterhouse', 'transport'], what: 'Trips, counts on arrival and handovers' },
  { k: 'centres', name: 'Collection centres', group: 'Livestock', kinds: ['farm', 'market', 'vet', 'transport'], what: 'Markets and aggregation points, their stock and what is on its way' },
  { k: 'abattoir', name: 'Abattoir', group: 'Processing', kinds: ['slaughterhouse', 'inspector', 'processor', 'certifier'], what: 'The line from arrival to inspected carcass' },
  { k: 'halal', name: 'Halal assurance', group: 'Processing', kinds: MEAT, what: 'Recorded halal steps and certificate references for each batch' },
  { k: 'meat', name: 'Meat batches', group: 'Processing', kinds: MEAT, what: 'Weight in, packed, sent and left' },
  { k: 'trace', name: 'Traceability', group: 'Market', kinds: [...LIVE, ...MEAT], what: 'From an animal to its packs, and from a pack back to its animals' },
  { k: 'distribution', name: 'Distribution', group: 'Market', kinds: ['slaughterhouse', 'processor', 'store', 'exporter', 'transport'], what: 'Deliveries, arrival temperatures and packs on the shelf' },
  { k: 'export', name: 'Export documents', group: 'Market', kinds: ['slaughterhouse', 'processor', 'exporter', 'certifier'], what: 'Destination and document fingerprints for each batch' },
  { k: 'audit', name: 'Audit trail', group: 'Assurance', operator: true, what: 'Signed records, seals and Bitcoin proofs' },
  { k: 'analytics', name: 'Analytics', group: 'Assurance', operator: true, what: 'Throughput, yield, losses and cold chain, worked out from records' },
  { k: 'reports', name: 'Reports', group: 'Assurance', what: 'Period reports to print or download' },
  { k: 'team', name: 'People and access', group: 'Administration', needs: 'admin', what: 'People, their jobs, partner access and records that wait for a decision' },
  { k: 'businesses', name: 'Businesses', group: 'Administration', needs: 'operator', what: 'Add, suspend and restore businesses' },
  { k: 'settings', name: 'Settings', group: 'Administration', operator: true, what: 'Your account, signing devices and platform status' },
];
export const PLANNED = [
  ['Required export documents for each country', 'The list stays empty until each entry has an official source.'],
  ['Checking official animal numbers with their issuer', 'No public service for this was found. Numbers are stored as recorded, not checked.'],
  ['Map of farms, routes and centres', 'Exact positions are kept private. A map needs an agreed rule on who may see them.'],
  ['Work screens in Hausa, Arabic and French', 'The public product page already has them.'],
];
const every = (m) => !m.kinds && !m.needs;
export const mine = (j) => MODULES.filter((m) => m.needs === 'admin' ? j.admin : m.needs === 'operator' ? j.operator : !j.org_id ? m.operator : every(m) || m.kinds.includes(j.kind));
