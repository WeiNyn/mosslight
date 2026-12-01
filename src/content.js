export const GRID = 10;
export const GRID_DEFAULT = 10;
export const GRID_SIZES = [10, 12, 14, 16];
export const GRID_MAX = 16;
export const LAND_EXPAND_COSTS = { 10: 140, 12: 260, 14: 420 };
export const MAX_HEIGHT = 10;
export const MAX_FLOORS = 5;
export const FLOOR_STACK_COST = 24;
export const REPAIR_COST = 15;
export const SEED_PACK_QTY = 5;
export const FEED_PACK_QTY = 5;
export const STACKABLE_TOWN_TYPES = ['block', 'cottage', 'cafe', 'shop', 'chapel', 'church', 'tower', 'townhall'];
export const ROAD_TYPES = ['path', 'road_cobble', 'road_dirt', 'road_boardwalk', 'road_brick'];

export const CROPS = {
  carrot: {
    name: 'Carrot', cost: 5, value: 14, growMs: 55000,
    fruit: '#e2823c', leaf: '#6d9b46', kind: 'root',
  },
  wheat: {
    name: 'Wheat', cost: 10, value: 26, growMs: 90000,
    fruit: '#dcc072', leaf: '#8aa85a', kind: 'stalk',
  },
  berry: {
    name: 'Berries', cost: 14, value: 38, growMs: 130000,
    fruit: '#d4535f', leaf: '#5d8f43', kind: 'bush',
  },
  pumpkin: {
    name: 'Pumpkin', cost: 22, value: 60, growMs: 190000,
    fruit: '#e78a2e', leaf: '#6b9946', kind: 'gourd',
  },
  sun: {
    name: 'Sunflower', cost: 30, value: 86, growMs: 260000,
    fruit: '#e9c34a', leaf: '#6a9a45', kind: 'flower',
  },
};

export const CROP_ORDER = ['carrot', 'wheat', 'berry', 'pumpkin', 'sun'];

export const UPGRADES = {
  well: { name: 'Old Well', cost: 120, desc: 'Watering also reaches the 8 plots around it.' },
  sprinkler: { name: 'Sprinkler', cost: 260, desc: 'Plots stay damp twice as long.' },
  scarecrow: { name: 'Scarecrow', cost: 420, desc: 'Winter no longer slows your crops down.' },
  barrel: { name: 'Rain Barrel', cost: 180, desc: 'Rain soaks plots twice as deep.' },
};

export const SEASONS = [
  { name: 'Spring', grass: ['#d2e2b2', '#c4d79f'], soil: '#bb9670', tint: null },
  { name: 'Summer', grass: ['#cadd9d', '#bfd491'], soil: '#c19872', tint: { c: '#ffcf7a', a: 0.07 } },
  { name: 'Autumn', grass: ['#d9cda2', '#cdbf94'], soil: '#b98c65', tint: { c: '#f0a862', a: 0.09 } },
  { name: 'Winter', grass: ['#e6e8e0', '#dbdfd7'], soil: '#a8a294', tint: { c: '#b7cfe0', a: 0.16 } },
];

export const WEATHER = [
  { name: 'Clear' }, { name: 'Cloudy' }, { name: 'Rain' },
];

export function slotsForGrid(gridSize = GRID_DEFAULT) {
  const n = gridSize;
  const span = (n - 1.6) / 3;
  const out = [];
  for (let i = 0; i < 4; i++) out.push([Number((i * span).toFixed(2)), -1.3]);
  for (let i = 0; i < 4; i++) out.push([n + 0.3, Number((0.8 + i * span).toFixed(2))]);
  for (let i = 0; i < 4; i++) out.push([Number(((3 - i) * span).toFixed(2)), n + 0.1]);
  for (let i = 0; i < 4; i++) out.push([-1.3, Number((0.8 + (3 - i) * span).toFixed(2))]);
  return out;
}

// Ring slots around the field, ordered clockwise. Neighbouring slots form combos & twin merges.
export const SLOTS = slotsForGrid(GRID_DEFAULT);

export const BUILDING_MAX_LEVEL = 3;

export const BUILDINGS = {
  barn: { name: 'Barn', cost: 90, desc: 'Farmer tends & waters plots. Earns 3◎ each morning.', swatch: '#c9795d' },
  mill: { name: 'Mill', cost: 140, desc: 'Crops grow 15% faster. Extra +5% on Hilltop.', swatch: '#d9c6ab' },
  bakery: { name: 'Bakery', cost: 180, desc: 'Harvest coins +20%.', swatch: '#e0b072' },
  coop: { name: 'Coop', cost: 110, desc: 'Chickens lay 6◎ each morning.', swatch: '#b98c65' },
  apiary: { name: 'Apiary', cost: 130, desc: 'Bees boost harvest coins +10% & lay 4◎ honey each morning.', swatch: '#e6be53' },
  greenhouse: { name: 'Greenhouse', cost: 220, desc: 'Crops grow 15% faster in Winter and Rain.', swatch: '#9bc9be' },
  dairy: { name: 'Dairy Shed', cost: 160, desc: 'Cows & sheep graze outside. Earns 7◎ each morning.', swatch: '#e8dfd1' },
  orchard: { name: 'Cider Press', cost: 200, desc: 'Harvest coins +15% & earns 5◎ each morning.', swatch: '#a95f4a' },
  boathouse: { name: 'Pond Shed', cost: 120, desc: 'Lowland plots hold water 20% longer & earns 4◎ each morning.', swatch: '#7fa4b5' },
  belltower: { name: 'Bell Gazebo', cost: 240, desc: 'Boosts neighbouring buildings +25% & harvests +10%.', swatch: '#d79b3f' },
};

export const BUILDING_ORDER = [
  'barn', 'coop', 'apiary', 'mill', 'dairy', 'boathouse', 'bakery', 'orchard', 'greenhouse', 'belltower',
];

export function upgradeCost(type, level) {
  const def = BUILDINGS[type];
  if (!def || level >= BUILDING_MAX_LEVEL) return 0;
  return Math.round(def.cost * (level === 1 ? 0.85 : 1.35));
}

export const TOWN_BUILDINGS = {
  cottage: {
    name: 'Cottage', cost: 30, income: 2, stackable: true, maxFloors: 3, swatch: '#d88464',
    desc: 'Cozy lane home (+2◎/floor). Links into Rowhouses, stacks up to 3 floors & gains a chalet balcony on hills.',
  },
  block: {
    name: 'Stack House', cost: 34, income: 3, stackable: true, maxFloors: 5, swatch: '#d99173',
    desc: 'LittleCity-style house (+3◎/floor). Click again to stack up to 5 floors; auto-joins & bridges neighbours.',
  },
  stall: {
    name: 'Market Stall', cost: 40, income: 3, coinBonus: 0.05, swatch: '#e8a84a',
    desc: 'Striped booth (+5% harvests & +3◎/morning). Links into a Market Bazaar.',
  },
  fountain: {
    name: 'Town Plaza', cost: 45, income: 2, swatch: '#98b8c4',
    desc: 'Stone fountain (+2◎/morning). Links paths, keeps nearby crops damp & gathers townsfolk.',
  },
  playground: {
    name: 'Playground', cost: 50, income: 4, swatch: '#e59d4a',
    desc: 'Swings, slide & carousel (+4◎/morning). Draws kids & sparks joyful village parties.',
  },
  cafe: {
    name: 'Tea Café', cost: 55, income: 5, stackable: true, maxFloors: 3, swatch: '#c98f6d',
    desc: 'Terrace café with awning (+5◎/morning/floor). Click again to stack up to 3 floors.',
  },
  shop: {
    name: 'Village Shop', cost: 65, income: 5, coinBonus: 0.08, stackable: true, maxFloors: 3, swatch: '#8aa478',
    desc: 'Bay-window general store (+8% harvests & +5◎/morning/floor). Stacks up to 3 floors.',
  },
  seedstore: {
    name: 'Seed Silo', cost: 75, income: 3, swatch: '#c7a465',
    desc: 'Store seeds inside; farmers auto-plant empty plots & auto-harvest ripe crops!',
  },
  feeder: {
    name: 'Feed Barn', cost: 70, income: 5, swatch: '#b88856',
    desc: 'Stock animal feed to auto-feed livestock (+30% morning coins) & attract pigs, ponies, goats & alpacas.',
  },
  firehouse: {
    name: 'Fire Station', cost: 85, income: 4, swatch: '#c95648',
    desc: 'Village firehouse (+4◎/morning). Sends a firefighter to extinguish fires & speeds repairs.',
  },
  inn: {
    name: 'Cozy Inn', cost: 85, income: 8, swatch: '#b86d58',
    desc: 'Half-timber inn (+8◎/morning). Brings extra townsfolk to your lanes.',
  },
  harbor: {
    name: 'Harbor', cost: 90, income: 8, swatch: '#6d9bb5',
    desc: 'Coastal quay (+8◎/morning). Launches fishing boats & sailboats around your island.',
  },
  chapel: {
    name: 'Hill Chapel', cost: 95, income: 7, stackable: true, maxFloors: 3, swatch: '#d5ccbc',
    desc: 'Stone chapel (+7◎/morning, +2◎ per nearby house). Becomes Mountain Sanctuary at h≥6. Stack up to 3 floors.',
  },
  church: {
    name: 'Town Church', cost: 115, income: 9, stackable: true, maxFloors: 4, swatch: '#e6dfd1',
    desc: 'Stone sanctuary (+9◎/morning, +2◎ per nearby house). Hosts weddings; stacks to 4 floors and becomes a Cathedral at Lv 3.',
  },
  tower: {
    name: 'Clocktower', cost: 110, income: 6, growthBonus: 0.10, stackable: true, maxFloors: 5, swatch: '#a79b8a',
    desc: 'Landmark (+10% crop growth & +6◎/morning). Becomes Summit Lighthouse at h≥6. Stack up to 5 floors.',
  },
  townhall: {
    name: 'Town Hall', cost: 130, income: 10, stackable: true, maxFloors: 4, swatch: '#c77c64',
    desc: 'Civic hall (+10◎/morning, boosts all town income +15%). Stack up to 4 floors.',
  },
  port: {
    name: 'Trade Port', cost: 145, income: 12, coinBonus: 0.10, swatch: '#587c94',
    desc: 'Island dockyard (+10% harvests & +12◎/morning). Welcomes Cargo Ships delivering trade bonuses.',
  },
};

export const TOWN_BUILDING_ORDER = [
  'cottage', 'block', 'stall', 'fountain', 'playground', 'cafe', 'shop',
  'seedstore', 'feeder', 'firehouse', 'inn', 'harbor', 'chapel', 'church',
  'tower', 'townhall', 'port',
];

export function townUpgradeCost(type, level) {
  const def = TOWN_BUILDINGS[type];
  if (!def || level >= BUILDING_MAX_LEVEL) return 0;
  return level === 1 ? Math.round(def.cost * 0.8) : Math.round(def.cost * 1.25);
}

export const SETTLEMENT_TIERS = [
  { min: 0, name: 'Homestead' },
  { min: 3, name: 'Hamlet' },
  { min: 7, name: 'Village' },
  { min: 14, name: 'Market Town' },
  { min: 24, name: 'Hillside Town' },
  { min: 34, name: 'Island Port' },
  { min: 48, name: 'Grand Isle' },
];

export const MERGES = {
  barn: { name: 'Grand Homestead', desc: 'Twin Barns share haylofts: +8◎ each morning & +5% growth.' },
  mill: { name: 'Twin Windmills', desc: 'Linked sails catch crosswinds: +12% crop growth.' },
  bakery: { name: 'Village Bakehouse', desc: 'Twin ovens double aroma: +18% harvest coins.' },
  coop: { name: 'Clucking Row', desc: 'Shared chicken run: +10◎ morning eggs.' },
  apiary: { name: 'Golden Apiary', desc: 'Twin hives hum in unison: +10◎ morning honey & +8% coins.' },
  greenhouse: { name: 'Botanical Conservatory', desc: 'Glass gallery: +12% growth in all seasons.' },
  dairy: { name: 'Pasture Creamery', desc: 'Extra cows & creamery cart: +12◎ each morning.' },
  orchard: { name: 'Cider Hall', desc: 'Twin presses: +15% harvest coins & +6◎ morning.' },
  boathouse: { name: 'Riverside Pier', desc: 'Twin docks: all plots hold water 15% longer.' },
  belltower: { name: 'Town Belfry', desc: 'Resonant chimes: +15% harvest coins & +10◎ morning.' },
};

export const COMBOS = {
  flour: { name: 'Flour & Crumb', needs: ['mill', 'bakery'], desc: 'Bakery bonus rises by +15%.' },
  grain: { name: 'Grain Route', needs: ['barn', 'mill'], desc: 'Mill growth bonus rises by +10%.' },
  flock: { name: 'Happy Flock', needs: ['barn', 'coop'], desc: 'Coops earn +6◎ extra each morning.' },
  nectar: { name: 'Sweet Nectar', needs: ['apiary', 'greenhouse'], desc: 'Apiaries earn +4◎ morning & +5% harvest coins.' },
  orchard: { name: 'Honey Loaves', needs: ['apiary', 'bakery'], desc: 'Bakery earns +8◎ extra each morning.' },
  pasture: { name: 'Pasture Meadow', needs: ['barn', 'dairy'], desc: 'Dairy earns +8◎ extra each morning.' },
  butter: { name: 'Butter & Bread', needs: ['dairy', 'bakery'], desc: 'Harvest coins +15% & +5◎ morning.' },
  cider: { name: 'Warm Cider', needs: ['orchard', 'bakery'], desc: 'Harvest coins +15% & +6◎ morning.' },
  chime: { name: 'Harvest Chime', needs: ['belltower', 'mill'], desc: 'Crops grow 12% faster.' },
};

export const DECORS = {
  path: { name: 'Stone Path', cost: 4, isRoad: true, swatch: '#d6c8ae', desc: 'Auto-links into stepping-stone lanes & stairs.' },
  road_cobble: { name: 'Cobble Street', cost: 6, isRoad: true, swatch: '#b8b2a6', desc: 'Curbed town cobblestone road. Auto-links lanes, stairs & bridges.' },
  road_dirt: { name: 'Dirt Trail', cost: 3, isRoad: true, swatch: '#b9936a', desc: 'Rustic packed-earth country trail for meadows & fields.' },
  road_boardwalk: { name: 'Boardwalk', cost: 7, isRoad: true, swatch: '#a67b52', desc: 'Timber plank walkway with bollards. Perfect for coasts & brooks.' },
  road_brick: { name: 'Brick Avenue', cost: 8, isRoad: true, swatch: '#b86a56', desc: 'Warm brick town avenue for rowhouses & plazas.' },
  flowerbed: { name: 'Flowerbed', cost: 8, desc: 'Pollinators boost adjacent crop harvests +8% (up to +24%).' },
  tree: { name: 'Fruit Tree', cost: 14, desc: 'Seasonal shade & blossoms. Invites deer & birds.' },
  pine: { name: 'Pine Tree', cost: 14, desc: 'Evergreen alpine pine dusted with snow in Winter.' },
  palm: { name: 'Palm Tree', cost: 16, desc: 'Coastal island palm swaying in the sea breeze.' },
  hedge: { name: 'Garden Hedge', cost: 7, desc: 'Manicured boxwood hedge that auto-links along lanes.' },
  fence_wood: { name: 'Picket Fence', cost: 5, desc: 'Charming wooden paddock fence that auto-links corners.' },
  lantern: { name: 'Lamp Post', cost: 10, desc: 'Casts a warm golden pool at dusk & night.' },
  campfire: { name: 'Campfire', cost: 14, desc: 'Crackling hearth fire that warms the night & gathers villagers.' },
  bench: { name: 'Bench', cost: 12, desc: 'A resting spot where villagers & cats linger.' },
  picnic: { name: 'Picnic Spot', cost: 16, desc: 'Checkered blanket & timber table where villagers gather.' },
  gazebo: { name: 'Flower Arch', cost: 18, desc: 'Vine-draped timber arch (+6% adjacent crop harvest bonus).' },
  statue: { name: 'Stone Statue', cost: 20, desc: 'Carved island birdbath & monument for town squares.' },
  well_decor: { name: 'Stone Well', cost: 18, desc: 'Village wishing well that keeps adjacent crops damp.' },
  boulder: { name: 'Mossy Rocks', cost: 6, desc: 'Coastal boulders & ferns for cliffs and shorelines.' },
  signpost: { name: 'Signpost', cost: 8, desc: 'Lantern-hung wooden trail signpost.' },
  haystack: { name: 'Haystack', cost: 9, desc: 'Stacked golden hay bales for rustic meadows.' },
  brook: { name: 'Brook', cost: 16, desc: 'Streams keep plots damp & tumble into waterfalls on cliffs.' },
  bridge: { name: 'Footbridge', cost: 16, desc: 'Arched timber bridge where a road crosses a brook.' },
};

export const ROAD_ORDER = ['path', 'road_cobble', 'road_dirt', 'road_boardwalk', 'road_brick'];

export const DECOR_ORDER = [
  'flowerbed', 'tree', 'pine', 'palm', 'hedge', 'fence_wood',
  'lantern', 'campfire', 'bench', 'picnic', 'gazebo', 'statue',
  'well_decor', 'boulder', 'signpost', 'haystack', 'brook',
];

export const WONDERS = {
  waterfall: { name: 'Terrace Waterfall', hint: 'Lead a Brook down a raised terrace step.', desc: 'Sparkling cascade tumbling over the stone lip.' },
  bridge: { name: 'Timber Footbridge', hint: 'Place any Road onto a Brook (or Brook onto a Road).', desc: 'Arched wooden crossing linking lanes over water.' },
  pond: { name: 'Lotus Pond', hint: 'Arrange 2×2 Brook tiles together.', desc: 'Moss-rimmed pool dotted with lily pads & blossoms.' },
  square: { name: 'Town Square', hint: 'Arrange 2×2 Road tiles together.', desc: 'Cobblestone courtyard where lanterns & market awnings appear.' },
  grove: { name: 'Orchard Grove', hint: 'Plant 2×2 Fruit Trees together.', desc: 'Shaded picnic clearing beneath seasonal boughs.' },
  gate: { name: 'Open Fence Gate', hint: 'Run any Road to the border of the field.', desc: 'A welcoming timber archway linking field and ring.' },
  rowhouse: { name: 'Lane Rowhouses', hint: 'Place 2 or more Cottages or Stack Houses side-by-side.', desc: 'Joined gables sharing cozy timber trim (+2◎/morning).' },
  bazaar: { name: 'Market Bazaar', hint: 'Place 2 Market Stalls together, or beside a Town Square.', desc: 'Festive pennants fluttering over bustling stalls.' },
  sanctuary: { name: 'Mountain Sanctuary', hint: 'Build a Hill Chapel at elevation 6 or higher.', desc: 'Highland chapel spire overlooking the valley.' },
  lighthouse: { name: 'Summit Lighthouse', hint: 'Build a Clocktower at elevation 6 or higher.', desc: 'Warm rotating lantern beacon sweeping the night sky.' },
  jackolantern: { name: "Harvest Jack-o'-Lantern", hint: 'Grow a 2×2 Pumpkin patch in Autumn evening or night.', desc: 'Glowing autumn gourd warming the dusk.' },
  summit: { name: 'Cloud Summit', hint: 'Raise any plot up to Summit height 9 or 10.', desc: 'Snow-kissed alpine terrace towering above the farm.' },
  skyline: { name: 'Island Skyline', hint: 'Stack a Stack House 4 or more floors high.', desc: 'Multi-story LittleCity block rising above the lanes.' },
  seaport: { name: 'Maritime Seaport', hint: 'Build both a Harbor and a Trade Port.', desc: 'Bustling island anchorage welcoming boats and cargo ships.' },
  cathedral: { name: 'Grand Cathedral', hint: 'Upgrade a Town Church or Hill Chapel to Lv 3.', desc: 'Twin-spired island sanctuary ringing across the waves.' },
  autofarm: { name: 'Automated Homestead', hint: 'Build both a Seed Silo and a Feed Barn.', desc: 'Farmers auto-plant & harvest while livestock stay fed.' },
};

export const WONDER_ORDER = [
  'waterfall', 'bridge', 'pond', 'square', 'grove', 'gate',
  'rowhouse', 'bazaar', 'sanctuary', 'lighthouse', 'jackolantern', 'summit',
  'skyline', 'seaport', 'cathedral', 'autofarm',
];

export const LETTERS = {
  first_bridge: { name: 'Crossing the Stream', from: 'Miller Pip', desc: 'Build a Footbridge where a Road meets a Brook.', reward: 40 },
  first_waterfall: { name: 'Sound of Falling Water', from: 'Gardener Fern', desc: 'Create a Terrace Waterfall by guiding a Brook off a raised step.', reward: 50 },
  build_village: { name: 'A Growing Village', from: 'Mayor Alder', desc: 'Reach 7 total buildings across your farm ring and town lanes.', reward: 75 },
  high_overlook: { name: 'Above the Clouds', from: 'Watchman Wren', desc: 'Place any building or road on a Highland terrace (height 6+).', reward: 60 },
  expand_island: { name: 'Wider Horizons', from: 'Cartographer Reed', desc: 'Expand your island land to 12×12 or larger.', reward: 80 },
  combo_craft: { name: 'Good Neighbours', from: 'Baker Oat', desc: 'Trigger any ring Neighbour Combo or Twin Merge.', reward: 65 },
  critter_friend: { name: 'Meadow Friends', from: 'Shepherd Clover', desc: 'Greet or feed at least 4 different animal species.', reward: 55 },
  sunset_card: { name: 'Wish You Were Here', from: 'Postmaster Finch', desc: 'Snap a farm postcard in Photo Mode.', reward: 45 },
  harbor_master: { name: 'Harbor Master', from: 'Captain Tide', desc: 'Build a Harbor or Trade Port to welcome boats and ships.', reward: 70 },
  sky_builder: { name: 'Upward Bound', from: 'Mason Lark', desc: 'Stack any Stack House or Cottage to 3 or more floors.', reward: 65 },
  auto_steward: { name: 'Helping Hands', from: 'Steward Oat', desc: 'Build a Seed Silo or Feed Barn to automate your farm.', reward: 60 },
};

export const LETTER_ORDER = [
  'first_bridge', 'first_waterfall', 'build_village', 'high_overlook',
  'expand_island', 'combo_craft', 'critter_friend', 'sunset_card',
  'harbor_master', 'sky_builder', 'auto_steward',
];

export const ANIMALS = {
  duck: { name: 'Pond Duck', kind: 'farm', desc: 'Loves splashing around the lily pads.' },
  chicken: { name: 'Coop Hen', kind: 'farm', desc: 'Pecks merrily outside the chicken coop.' },
  cow: { name: 'Pasture Cow', kind: 'farm', desc: 'Grazes peacefully around the Dairy Shed.' },
  sheep: { name: 'Woolly Sheep', kind: 'farm', desc: 'Fluffy friend roaming the barn meadow.' },
  pig: { name: 'Meadow Piggy', kind: 'farm', desc: 'Trots happily near the Barn & Feed Barn.' },
  horse: { name: 'Island Pony', kind: 'farm', desc: 'Canters along country lanes and meadows.' },
  goat: { name: 'Hillside Goat', kind: 'farm', desc: 'Sure-footed climber who loves high terraces.' },
  goose: { name: 'Harbor Goose', kind: 'farm', desc: 'Waddles between brooks, docks, and ponds.' },
  alpaca: { name: 'Woolly Alpaca', kind: 'farm', desc: 'Fluffy companion drawn to stocked Feed Barns.' },
  dog: { name: 'Farm Pup', kind: 'farm', desc: 'Follows the farmer and greets every click.' },
  cat: { name: 'Porch Cat', kind: 'farm', desc: 'Naps by the cottage and sunny benches.' },
  bird: { name: 'Fence Sparrow', kind: 'wild', desc: 'Flits along the wooden rails.' },
  seagull: { name: 'Island Gull', kind: 'wild', desc: 'Soars over the ocean shore and harbor docks.' },
  turtle: { name: 'Pond Turtle', kind: 'wild', desc: 'Suns on stones beside brooks and ponds.' },
  rabbit: { name: 'Meadow Bunny', kind: 'wild', desc: 'Wild rabbit nibbling near berries & flowers.' },
  deer: { name: 'Woodland Deer', kind: 'wild', desc: 'Visits quiet orchards at dawn and dusk.' },
  fox: { name: 'Autumn Fox', kind: 'wild', desc: 'Trots along the outer meadow at dusk.' },
  frog: { name: 'Lily Frog', kind: 'wild', desc: 'Rests on pond pads and leaps with a splash.' },
};

export const EVENTS = {
  market: { name: 'Market day', desc: 'Harvest coins +25%.' },
  festival: { name: 'Harvest festival', desc: 'Harvest coins +50%.' },
  wedding: { name: 'Island Wedding', desc: 'Joyful bells at the church! +35% harvest coins & gift bonus.', kind: 'celebration' },
  party: { name: 'Village Party', desc: 'Music, lanterns & dancing! +20% harvest coins.', kind: 'celebration' },
  storm: { name: 'Island Storm', desc: 'Heavy squalls & lightning! Watch for roof damage.', kind: 'hazard' },
  fire: { name: 'Fire Outbreak!', desc: 'Click the flames to douse them before damage spreads!', kind: 'hazard' },
  harvest_rush: {
    name: 'Harvest Rush', desc: 'Harvest 6 crops before the bell.', kind: 'challenge',
    goal: 6, duration: 75000, reward: 45, penalty: 10,
  },
  market_order: {
    name: 'Market Order', desc: 'Fill a local buyer’s crop order before the bell.', kind: 'challenge',
    goal: 3, duration: 120000, reward: 60, penalty: 12,
  },
};

export const PRESETS = {
  homestead: {
    name: 'Terraced Homestead',
    tag: 'Organic Farm',
    desc: 'Terraced riverside farmstead with automated barn & silo, waterfall footbridge, and garden gazebo.',
    gridSize: 10,
    day: 2,
    timeMode: 'day',
    weatherOverride: null,
    extend: [[-1, 3], [-1, 4], [-1, 5], [3, 10], [4, 10], [5, 10], [6, 10], [4, 11], [5, 11]],
    carve: [[0, 9], [9, 9], [9, 8]],
    upgrades: { well: true, barrel: true },
    heights: [
      [-1, 3, 2], [-1, 4, 2], [-1, 5, 2],
      [0, 0, 2], [1, 0, 2], [2, 0, 2], [3, 0, 2], [0, 1, 2], [1, 1, 2],
      [9, 1, 0], [9, 2, 0],
    ],
    farmBuildings: [
      [-1, 3, 'barn', 2, 90],
      [-1, 4, 'coop', 2, 90],
      [0, 3, 'dairy', 1, 90],
      [2, 0, 'mill', 2, 0],
      [3, 0, 'bakery', 2, 0],
      [9, 1, 'boathouse', 2, 270],
      [0, 6, 'orchard', 1, 90],
    ],
    townBuildings: [
      [0, 5, 'feeder', 1, 1, 90],
      [1, 5, 'seedstore', 1, 1, 0],
      [4, 1, 'cottage', 2, 2, 0],
      [5, 2, 'fountain', 2, 1, 0],
    ],
    decors: [
      [0, 2, 'path'], [1, 2, 'path'], [2, 2, 'path'], [3, 2, 'path'], [4, 2, 'path'],
      [6, 2, 'path'], [7, 2, 'bridge'], [8, 2, 'path'], [8, 1, 'path'],
      [3, 3, 'road_dirt'], [3, 4, 'road_dirt'], [3, 5, 'road_dirt'], [3, 6, 'road_dirt'],
      [3, 7, 'road_dirt'], [3, 8, 'road_dirt'], [4, 8, 'road_dirt'], [4, 9, 'road_dirt'],
      [6, 0, 'brook'], [7, 0, 'brook'], [7, 1, 'brook'], [7, 3, 'brook'], [8, 3, 'brook'],
      [0, 0, 'tree'], [1, 0, 'tree'], [0, 1, 'tree'], [8, 5, 'tree'], [3, 10, 'tree'], [6, 10, 'tree'],
      [-1, 5, 'flowerbed'], [1, 1, 'flowerbed'], [4, 0, 'flowerbed'], [4, 11, 'flowerbed'], [6, 5, 'flowerbed'],
      [2, 1, 'lantern'], [6, 3, 'lantern'], [8, 0, 'lantern'], [5, 9, 'lantern'], [5, 11, 'lantern'],
      [0, 4, 'well_decor'], [2, 5, 'haystack'], [0, 7, 'fence_wood'], [0, 8, 'fence_wood'],
      [5, 1, 'bench'], [6, 8, 'picnic'], [4, 10, 'gazebo'], [5, 10, 'bench'], [2, 9, 'signpost'],
    ],
    crops: [
      [1, 3, 'carrot', 1], [2, 3, 'carrot', 1], [1, 4, 'carrot', 0.85], [2, 4, 'carrot', 0.9],
      [4, 4, 'wheat', 1], [5, 4, 'wheat', 1], [4, 5, 'wheat', 0.85], [5, 5, 'wheat', 0.9],
      [1, 7, 'berry', 1], [2, 7, 'berry', 0.85], [1, 8, 'berry', 0.9], [2, 8, 'berry', 0.8],
    ],
  },
  clover: {
    name: 'Little Clover Meadow',
    tag: 'Clover Isle',
    desc: 'Four-petal clover meadow with twin golden apiaries, tea café plaza, lotus pond & garden gazebo.',
    gridSize: 10,
    day: 1,
    timeMode: 'day',
    weatherOverride: 0,
    extend: [[3, -1], [4, -1], [5, -1], [3, 10], [4, 10], [5, 10], [-1, 3], [-1, 4], [-1, 5], [10, 3], [10, 4], [10, 5]],
    carve: [[0, 0], [9, 0], [0, 9], [9, 9], [0, 8], [9, 8]],
    upgrades: { well: true, barrel: true },
    farmBuildings: [
      [-1, 4, 'barn', 2, 90],
      [-1, 5, 'coop', 2, 90],
      [0, 4, 'dairy', 1, 90],
      [3, -1, 'greenhouse', 2, 0],
      [4, -1, 'apiary', 2, 0],
      [5, -1, 'apiary', 2, 0],
    ],
    townBuildings: [
      [4, 4, 'fountain', 2, 1, 0],
      [5, 4, 'cafe', 1, 1, 270],
      [1, 5, 'feeder', 1, 1, 90],
      [4, 8, 'stall', 1, 1, 180],
    ],
    decors: [
      [4, 0, 'path'], [4, 1, 'path'], [4, 2, 'path'], [4, 3, 'path'],
      [1, 4, 'path'], [2, 4, 'path'], [3, 4, 'path'],
      [6, 4, 'path'], [7, 4, 'path'], [8, 4, 'path'], [9, 4, 'path'],
      [4, 5, 'path'], [4, 6, 'path'], [4, 7, 'path'], [4, 9, 'path'],
      [7, 6, 'brook'], [7, 7, 'brook'], [8, 6, 'brook'], [8, 7, 'brook'],
      [-1, 3, 'tree'], [2, 1, 'tree'], [7, 2, 'tree'], [10, 3, 'tree'], [3, 10, 'tree'], [6, 8, 'tree'],
      [5, 2, 'flowerbed'], [6, 2, 'flowerbed'], [10, 4, 'flowerbed'], [5, 10, 'flowerbed'], [7, 8, 'flowerbed'],
      [3, 3, 'lantern'], [5, 3, 'lantern'], [3, 5, 'lantern'], [5, 5, 'lantern'], [5, 8, 'lantern'], [9, 5, 'lantern'],
      [1, 7, 'fence_wood'], [2, 7, 'fence_wood'], [3, 7, 'fence_wood'], [5, 0, 'hedge'], [6, 0, 'hedge'],
      [0, 5, 'well_decor'], [10, 5, 'bench'], [7, 5, 'bench'], [6, 5, 'picnic'], [4, 10, 'gazebo'], [3, 6, 'signpost'],
    ],
    crops: [
      [1, 2, 'carrot', 1], [2, 2, 'carrot', 0.9], [1, 3, 'carrot', 0.95], [2, 3, 'carrot', 0.85],
      [5, 6, 'wheat', 1], [6, 6, 'wheat', 0.9], [5, 7, 'wheat', 0.95], [6, 7, 'wheat', 0.85],
    ],
  },
  autumn: {
    name: 'Autumn Pumpkin Hollow',
    tag: 'Sunset Cove',
    desc: 'Golden dusk cove with cider hall, market row, orchard grove, campfire square & glowing pumpkins.',
    gridSize: 10,
    day: 8,
    timeMode: 'sunset',
    weatherOverride: 0,
    extend: [[10, 3], [10, 4], [10, 5], [10, 6], [11, 4], [11, 5], [5, 10], [6, 10], [7, 10]],
    carve: [[0, 7], [0, 8], [0, 9], [1, 8], [1, 9], [2, 9]],
    upgrades: { well: true, sprinkler: true, barrel: true },
    heights: [
      [4, 1, 1], [5, 1, 1], [6, 1, 1],
    ],
    farmBuildings: [
      [10, 4, 'orchard', 2, 270],
      [10, 5, 'orchard', 2, 270],
      [10, 3, 'bakery', 2, 270],
      [1, 0, 'barn', 2, 0],
      [2, 0, 'dairy', 2, 0],
      [3, 0, 'mill', 2, 0],
    ],
    townBuildings: [
      [4, 1, 'inn', 2, 1, 0],
      [5, 1, 'cafe', 2, 1, 0],
      [6, 1, 'stall', 2, 1, 0],
      [5, 5, 'fountain', 2, 1, 0],
      [9, 6, 'seedstore', 1, 1, 270],
    ],
    decors: [
      [3, 2, 'road_dirt'], [4, 2, 'road_dirt'], [5, 2, 'road_dirt'], [6, 2, 'road_dirt'],
      [5, 3, 'road_dirt'], [5, 4, 'road_dirt'], [6, 4, 'path'], [7, 4, 'path'], [8, 4, 'path'], [9, 4, 'path'],
      [5, 6, 'road_dirt'], [5, 7, 'road_dirt'], [5, 8, 'road_dirt'], [5, 9, 'road_dirt'],
      [0, 0, 'tree'], [0, 1, 'tree'], [9, 0, 'tree'], [9, 1, 'tree'], [11, 4, 'tree'], [9, 9, 'tree'],
      [1, 5, 'tree'], [2, 5, 'tree'], [1, 6, 'tree'], [2, 6, 'tree'],
      [3, 4, 'lantern'], [6, 3, 'lantern'], [4, 6, 'lantern'], [6, 6, 'lantern'], [8, 5, 'lantern'], [6, 10, 'lantern'],
      [4, 4, 'campfire'], [4, 5, 'picnic'], [11, 5, 'bench'], [7, 10, 'bench'], [5, 10, 'flowerbed'], [10, 6, 'flowerbed'],
      [7, 5, 'flowerbed'], [8, 6, 'flowerbed'], [0, 2, 'haystack'], [0, 3, 'fence_wood'], [0, 4, 'fence_wood'], [6, 5, 'signpost'],
    ],
    crops: [
      [1, 2, 'pumpkin', 1], [2, 2, 'pumpkin', 1], [1, 3, 'pumpkin', 1], [2, 3, 'pumpkin', 1],
      [7, 2, 'pumpkin', 1], [8, 2, 'pumpkin', 1], [7, 3, 'pumpkin', 1], [8, 3, 'pumpkin', 1],
      [3, 7, 'wheat', 1], [4, 7, 'wheat', 1], [3, 8, 'wheat', 0.9], [4, 8, 'wheat', 0.9],
      [7, 7, 'sun', 1], [8, 7, 'sun', 1], [7, 8, 'sun', 0.85], [8, 8, 'sun', 0.85],
    ],
  },
  windmills: {
    name: 'Hilltop Windmills',
    tag: 'Ridge Farm',
    desc: 'Highland wind ridge with twin windmills, belltower, creamery cape, terrace waterfall & rowhouses.',
    gridSize: 10,
    day: 4,
    timeMode: 'auto',
    weatherOverride: null,
    extend: [[-1, 0], [-1, 1], [-1, 2], [0, -1], [1, -1], [2, -1], [10, 5], [10, 6], [10, 7], [7, 10], [8, 10]],
    carve: [[0, 9], [1, 9], [9, 9]],
    upgrades: { well: true, sprinkler: true, scarecrow: true },
    heights: [
      [-1, 0, 3], [-1, 1, 3], [-1, 2, 2], [0, -1, 3], [1, -1, 3], [2, -1, 3],
      [0, 0, 2], [1, 0, 2], [2, 0, 2], [3, 0, 2], [0, 1, 2], [1, 1, 2], [2, 1, 2],
      [7, 1, 0], [8, 1, 0], [9, 1, 0], [8, 2, 0], [9, 2, 0], [8, 3, 0], [9, 3, 0],
    ],
    farmBuildings: [
      [0, -1, 'mill', 3, 0],
      [1, -1, 'mill', 3, 0],
      [2, -1, 'belltower', 2, 0],
      [-1, 1, 'bakery', 2, 90],
      [10, 5, 'barn', 2, 270],
      [10, 6, 'dairy', 2, 270],
      [10, 7, 'dairy', 1, 270],
    ],
    townBuildings: [
      [5, 2, 'cottage', 2, 2, 0],
      [6, 2, 'cottage', 2, 2, 0],
      [3, 1, 'seedstore', 1, 1, 0],
      [9, 4, 'feeder', 2, 1, 270],
    ],
    decors: [
      [-1, 2, 'path'], [0, 2, 'path'], [1, 2, 'path'], [2, 2, 'path'], [3, 2, 'path'], [4, 2, 'path'],
      [4, 3, 'road_dirt'], [5, 3, 'road_dirt'], [6, 3, 'road_dirt'], [7, 3, 'road_dirt'],
      [8, 3, 'bridge'], [9, 3, 'road_dirt'], [9, 5, 'road_dirt'], [9, 6, 'road_dirt'],
      [8, 0, 'brook'], [8, 1, 'brook'], [8, 2, 'brook'], [8, 4, 'brook'], [8, 5, 'brook'],
      [6, 0, 'pine'], [7, 0, 'pine'], [9, 0, 'pine'], [6, 1, 'tree'], [3, 6, 'tree'], [6, 9, 'tree'],
      [4, 1, 'flowerbed'], [7, 2, 'flowerbed'], [5, 4, 'flowerbed'], [6, 4, 'flowerbed'],
      [3, 3, 'lantern'], [5, 1, 'lantern'], [7, 4, 'lantern'], [9, 7, 'lantern'], [5, 9, 'lantern'],
      [0, 3, 'haystack'], [7, 10, 'haystack'], [8, 10, 'fence_wood'], [9, 8, 'fence_wood'],
      [1, 1, 'well_decor'], [3, 0, 'bench'], [7, 6, 'bench'], [4, 4, 'signpost'], [5, 8, 'picnic'],
    ],
    crops: [
      [1, 4, 'wheat', 1], [2, 4, 'wheat', 1], [1, 5, 'wheat', 1], [2, 5, 'wheat', 1],
      [4, 5, 'wheat', 1], [5, 5, 'wheat', 1], [4, 6, 'wheat', 0.85], [5, 6, 'wheat', 0.85],
      [6, 7, 'sun', 1], [7, 7, 'sun', 0.9], [6, 8, 'carrot', 0.95], [7, 8, 'carrot', 0.85],
    ],
  },
  blossom: {
    name: 'Spring Blossom Garden',
    tag: 'Lagoon Garden',
    desc: 'Petal garden island around an inner lagoon with conservatory, golden apiaries, tea market & waterfall.',
    gridSize: 10,
    day: 1,
    timeMode: 'day',
    weatherOverride: 0,
    extend: [[3, 10], [4, 10], [5, 10], [6, 10], [-1, 4], [-1, 5], [10, 4], [10, 5]],
    carve: [[0, 9], [9, 9], [9, 0], [4, 6], [5, 6], [4, 7], [5, 7]],
    upgrades: { well: true, barrel: true },
    heights: [
      [2, 4, 1], [2, 5, 1],
    ],
    farmBuildings: [
      [2, 0, 'apiary', 2, 0],
      [3, 0, 'apiary', 2, 0],
      [4, 0, 'greenhouse', 2, 0],
      [5, 0, 'greenhouse', 2, 0],
      [-1, 4, 'bakery', 2, 90],
      [-1, 5, 'coop', 2, 90],
    ],
    townBuildings: [
      [2, 4, 'stall', 2, 1, 90],
      [2, 5, 'cafe', 2, 1, 90],
      [5, 5, 'fountain', 2, 1, 0],
      [8, 5, 'cottage', 2, 2, 270],
    ],
    decors: [
      [2, 3, 'path'], [3, 3, 'path'], [3, 4, 'path'], [3, 5, 'path'], [3, 6, 'road_boardwalk'], [3, 7, 'road_boardwalk'],
      [3, 8, 'road_boardwalk'], [4, 8, 'road_boardwalk'], [5, 8, 'road_boardwalk'], [6, 8, 'road_boardwalk'],
      [6, 7, 'road_boardwalk'], [6, 6, 'road_boardwalk'], [6, 5, 'path'], [6, 4, 'bridge'], [7, 4, 'path'],
      [5, 9, 'path'],
      [6, 0, 'brook'], [6, 1, 'brook'], [6, 2, 'brook'], [6, 3, 'brook'], [7, 3, 'brook'],
      [1, 1, 'tree'], [0, 2, 'tree'], [8, 2, 'tree'], [8, 8, 'tree'], [2, 8, 'tree'], [7, 9, 'tree'],
      [1, 3, 'flowerbed'], [1, 2, 'flowerbed'], [3, 1, 'flowerbed'], [4, 1, 'flowerbed'],
      [5, 1, 'flowerbed'], [7, 5, 'flowerbed'], [10, 4, 'flowerbed'], [5, 10, 'flowerbed'],
      [3, 2, 'hedge'], [5, 2, 'hedge'], [2, 6, 'hedge'], [2, 7, 'hedge'],
      [4, 2, 'lantern'], [9, 6, 'lantern'], [4, 9, 'lantern'], [6, 9, 'lantern'], [9, 5, 'lantern'],
      [4, 5, 'bench'], [7, 2, 'statue'], [10, 5, 'gazebo'], [4, 10, 'gazebo'], [1, 6, 'well_decor'], [7, 8, 'picnic'],
    ],
    crops: [
      [4, 3, 'berry', 1], [5, 3, 'berry', 1], [4, 4, 'berry', 0.9], [5, 4, 'berry', 0.95],
      [7, 6, 'sun', 1], [8, 6, 'sun', 0.95], [7, 7, 'sun', 1], [8, 7, 'sun', 0.9],
    ],
  },
  town: {
    name: 'Hillside Market Town',
    tag: 'Cliff Town',
    desc: 'Mountain ridge town with twin-tile sanctuary chapel, summit lighthouse, waterfall brook & market square.',
    gridSize: 12,
    day: 5,
    timeMode: 'sunset',
    weatherOverride: 0,
    extend: [[-1, 1], [-1, 2], [-1, 3], [1, -1], [2, -1], [3, -1], [4, 12], [5, 12], [6, 12], [7, 12]],
    carve: [[0, 11], [1, 11], [11, 11], [10, 11], [11, 10]],
    upgrades: { well: true, sprinkler: true, barrel: true },
    heights: [
      [-1, 1, 6], [-1, 2, 5], [-1, 3, 3], [1, -1, 6], [2, -1, 5], [3, -1, 4],
      [0, 0, 7], [1, 0, 7], [2, 0, 6], [3, 0, 5], [4, 0, 4], [5, 0, 2],
      [0, 1, 6], [1, 1, 6], [2, 1, 5], [3, 1, 4], [4, 1, 3], [5, 1, 2],
      [0, 2, 5], [1, 2, 5], [2, 2, 4], [3, 2, 3], [4, 2, 2],
      [0, 3, 4], [1, 3, 4], [2, 3, 3], [3, 3, 2],
      [0, 4, 3], [1, 4, 2], [2, 4, 2],
      [9, 0, 0], [10, 0, 0], [11, 0, 0], [10, 1, 0], [11, 1, 0], [10, 2, 0], [11, 2, 0],
    ],
    farmBuildings: [
      [-1, 3, 'barn', 2, 90],
      [0, 5, 'dairy', 1, 90],
      [0, 6, 'mill', 2, 90],
      [0, 7, 'bakery', 2, 90],
      [1, 6, 'belltower', 2, 90],
    ],
    townBuildings: [
      [0, 1, 'chapel', 2, 2, 0],
      [1, 1, 'chapel', 2, 2, 0],
      [1, 0, 'tower', 3, 1, 0],
      [4, 4, 'cottage', 2, 3, 0],
      [5, 4, 'cottage', 1, 2, 0],
      [6, 4, 'cafe', 2, 1, 0],
      [4, 6, 'cottage', 2, 2, 180],
      [5, 6, 'block', 1, 3, 180],
      [4, 7, 'stall', 2, 1, 90],
      [5, 7, 'stall', 1, 1, 180],
      [4, 8, 'stall', 1, 1, 90],
      [6, 6, 'stall', 1, 1, 0],
      [7, 6, 'shop', 2, 1, 180],
      [7, 5, 'inn', 2, 1, 270],
      [7, 7, 'cottage', 2, 2, 0],
      [8, 4, 'block', 2, 4, 270],
      [8, 5, 'block', 2, 3, 270],
      [8, 6, 'shop', 2, 1, 0],
      [5, 5, 'fountain', 2, 1, 0],
      [6, 3, 'townhall', 2, 1, 0],
      [2, 6, 'seedstore', 1, 1, 0],
      [9, 4, 'playground', 1, 1, 0],
      [9, 5, 'firehouse', 1, 1, 270],
    ],
    decors: [
      [2, 0, 'brook'], [3, 0, 'brook'], [3, 1, 'brook'], [3, 2, 'brook'],
      [3, 3, 'brook'], [3, 4, 'brook'], [3, 5, 'bridge'], [3, 6, 'brook'],
      [3, 7, 'brook'], [2, 7, 'brook'], [2, 8, 'brook'],
      [1, 5, 'path'], [2, 5, 'path'], [4, 5, 'road_cobble'], [6, 5, 'road_cobble'],
      [6, 7, 'road_cobble'], [7, 8, 'road_cobble'], [6, 8, 'road_cobble'], [6, 9, 'road_cobble'],
      [5, 10, 'road_cobble'], [6, 10, 'road_cobble'], [5, 11, 'road_cobble'], [6, 11, 'road_cobble'],
      [5, 12, 'path'], [6, 12, 'path'],
      [4, 3, 'lantern'], [7, 4, 'lantern'], [5, 9, 'lantern'], [7, 10, 'lantern'],
      [4, 11, 'lantern'], [7, 11, 'lantern'], [9, 3, 'lantern'], [2, 4, 'lantern'],
      [5, 8, 'flowerbed'], [4, 10, 'flowerbed'], [4, 12, 'flowerbed'], [2, 9, 'flowerbed'], [10, 7, 'flowerbed'], [7, 12, 'bench'],
      [0, 8, 'tree'], [1, 8, 'tree'], [0, 9, 'tree'], [1, 9, 'tree'], [9, 6, 'pine'], [4, 2, 'pine'],
      [4, 9, 'well_decor'], [7, 9, 'statue'], [2, 10, 'bench'], [10, 5, 'picnic'], [1, 7, 'haystack'],
    ],
    crops: [
      [8, 7, 'wheat', 1], [9, 7, 'wheat', 1], [8, 8, 'wheat', 0.9], [9, 8, 'wheat', 0.9],
      [8, 9, 'pumpkin', 1], [9, 9, 'pumpkin', 0.85], [8, 10, 'pumpkin', 1], [9, 10, 'pumpkin', 0.92],
    ],
  },
  island: {
    name: 'Coastal Harbor Isle',
    tag: 'Harbor Cape',
    desc: 'Pier harbor cape, expanded civic hall, cliff cathedral & lighthouse above a bustling town square.',
    gridSize: 12,
    day: 3,
    timeMode: 'day',
    weatherOverride: 0,
    extend: [[12, 2], [12, 3], [12, 4], [13, 2], [13, 3], [13, 4], [14, 3], [6, 12], [7, 12], [8, 12]],
    carve: [[0, 9], [0, 10], [0, 11], [1, 10], [1, 11], [2, 11]],
    upgrades: { well: true, sprinkler: true, barrel: true },
    heights: [
      [0, 0, 6], [1, 0, 6], [2, 0, 5], [3, 0, 4], [4, 0, 2],
      [0, 1, 6], [1, 1, 5], [2, 1, 4], [3, 1, 3], [4, 1, 2],
      [0, 2, 4], [1, 2, 4], [2, 2, 3], [3, 2, 2],
      [5, 6, 1], [6, 6, 1],
      [9, 0, 0], [10, 0, 0], [11, 0, 0], [9, 1, 0], [10, 1, 0], [11, 1, 0],
      [10, 2, 0], [11, 2, 0], [10, 3, 0], [11, 3, 0],
    ],
    farmBuildings: [
      [1, 8, 'barn', 3, 90],
      [1, 9, 'dairy', 2, 90],
      [2, 8, 'mill', 3, 0],
      [3, 8, 'bakery', 2, 0],
      [12, 2, 'boathouse', 3, 270],
      [0, 2, 'belltower', 2, 90],
    ],
    townBuildings: [
      [1, 1, 'tower', 3, 1, 0],
      [2, 1, 'church', 3, 1, 0],
      [4, 3, 'block', 2, 4, 0],
      [5, 3, 'block', 2, 3, 0],
      [6, 3, 'block', 1, 2, 0],
      [4, 5, 'block', 2, 3, 180],
      [5, 6, 'townhall', 2, 2, 180],
      [6, 6, 'townhall', 2, 2, 180],
      [7, 5, 'cafe', 2, 1, 180],
      [8, 5, 'shop', 2, 1, 180],
      [9, 5, 'inn', 2, 1, 180],
      [7, 6, 'playground', 2, 1, 0],
      [13, 2, 'port', 2, 1, 270],
      [13, 3, 'harbor', 2, 1, 270],
      [3, 6, 'firehouse', 2, 1, 90],
      [2, 7, 'seedstore', 2, 1, 0],
      [1, 7, 'feeder', 2, 1, 90],
      [5, 4, 'fountain', 2, 1, 0],
    ],
    decors: [
      [4, 4, 'road_cobble'], [6, 4, 'road_cobble'],
      [7, 4, 'road_cobble'], [8, 4, 'road_cobble'], [9, 4, 'road_boardwalk'],
      [10, 4, 'road_boardwalk'], [11, 4, 'road_boardwalk'], [12, 3, 'road_boardwalk'], [10, 3, 'road_boardwalk'],
      [11, 3, 'road_boardwalk'], [8, 3, 'bridge'], [12, 4, 'palm'], [13, 4, 'lantern'], [14, 3, 'bench'],
      [3, 4, 'road_brick'], [3, 5, 'road_brick'], [4, 6, 'road_brick'],
      [3, 7, 'road_dirt'], [4, 8, 'road_dirt'], [5, 7, 'road_brick'], [6, 7, 'road_brick'],
      [9, 2, 'road_boardwalk'], [9, 3, 'road_boardwalk'],
      [0, 3, 'pine'], [0, 4, 'pine'], [1, 3, 'pine'],
      [11, 5, 'palm'], [11, 7, 'palm'], [8, 12, 'palm'],
      [8, 6, 'campfire'], [8, 7, 'picnic'], [6, 8, 'gazebo'], [9, 6, 'statue'], [4, 7, 'bench'],
      [2, 4, 'lantern'], [6, 5, 'lantern'], [10, 5, 'lantern'], [7, 12, 'lantern'], [5, 2, 'lantern'],
      [0, 8, 'haystack'], [6, 12, 'flowerbed'], [7, 8, 'flowerbed'], [5, 8, 'flowerbed'], [2, 6, 'flowerbed'],
      [8, 1, 'brook'], [8, 2, 'brook'],
    ],
    crops: [
      [4, 9, 'wheat', 1], [5, 9, 'wheat', 1], [4, 10, 'wheat', 0.9], [5, 10, 'wheat', 0.9],
      [6, 9, 'sun', 1], [7, 9, 'sun', 0.9], [6, 10, 'sun', 1], [7, 10, 'sun', 0.95],
    ],
  },
  winter: {
    name: 'Lantern Winter Village',
    tag: 'Alpine Village',
    desc: 'Snowy alpine ridge above brick lantern square, warm cafés, winter greenhouse & expanded church.',
    gridSize: 12,
    day: 10,
    timeMode: 'sunset',
    weatherOverride: 1,
    extend: [[-1, 1], [-1, 2], [-1, 3], [2, -1], [3, -1], [4, -1], [4, 12], [5, 12], [6, 12]],
    carve: [[0, 10], [0, 11], [1, 11], [11, 10], [11, 11], [10, 11]],
    upgrades: { well: true, sprinkler: true, scarecrow: true },
    heights: [
      [-1, 1, 4], [-1, 2, 4], [-1, 3, 3], [2, -1, 4], [3, -1, 4], [4, -1, 3],
      [0, 0, 4], [1, 0, 4], [2, 0, 3], [3, 0, 2],
      [0, 1, 4], [1, 1, 3], [2, 1, 3], [3, 1, 2],
      [4, 8, 1], [5, 8, 1],
      [9, 0, 0], [10, 0, 0], [11, 0, 0], [10, 1, 0], [11, 1, 0],
    ],
    farmBuildings: [
      [2, -1, 'mill', 2, 0],
      [3, -1, 'bakery', 2, 0],
      [4, -1, 'belltower', 2, 0],
      [8, 8, 'barn', 2, 180],
      [9, 8, 'dairy', 2, 180],
      [10, 7, 'greenhouse', 2, 270],
    ],
    townBuildings: [
      [4, 4, 'cottage', 2, 3, 0], [5, 4, 'cottage', 1, 2, 0], [6, 4, 'block', 2, 3, 0],
      [4, 6, 'cafe', 2, 1, 180], [5, 6, 'stall', 2, 1, 180], [6, 6, 'shop', 2, 1, 180], [7, 6, 'inn', 2, 1, 180],
      [7, 5, 'firehouse', 2, 1, 270], [8, 5, 'fountain', 2, 1, 0],
      [4, 8, 'church', 2, 2, 180], [5, 8, 'church', 2, 2, 180],
      [3, 6, 'playground', 1, 1, 0], [7, 8, 'seedstore', 1, 1, 0], [10, 8, 'feeder', 1, 1, 270],
    ],
    decors: [
      [4, 5, 'road_brick'], [5, 5, 'road_brick'], [6, 5, 'road_brick'],
      [3, 5, 'road_brick'], [2, 5, 'road_brick'], [7, 4, 'road_brick'],
      [5, 7, 'road_brick'], [6, 7, 'road_brick'], [4, 7, 'road_brick'],
      [3, 8, 'road_brick'], [3, 9, 'bridge'], [3, 10, 'road_brick'], [4, 10, 'road_brick'],
      [4, 11, 'road_brick'], [5, 11, 'road_brick'],
      [3, 4, 'lantern'], [7, 3, 'lantern'], [6, 8, 'lantern'], [8, 6, 'lantern'],
      [4, 12, 'lantern'], [9, 6, 'lantern'], [1, 4, 'lantern'], [8, 4, 'lantern'],
      [9, 4, 'campfire'], [9, 5, 'picnic'], [6, 12, 'bench'], [7, 7, 'bench'],
      [0, 3, 'pine'], [0, 4, 'pine'], [1, 5, 'pine'], [11, 7, 'pine'],
      [5, 12, 'pine'], [0, 6, 'pine'], [1, 6, 'pine'], [11, 6, 'pine'],
      [9, 3, 'boulder'], [10, 3, 'boulder'],
      [2, 8, 'brook'], [2, 9, 'brook'], [4, 9, 'brook'], [5, 9, 'brook'],
      [6, 9, 'signpost'], [7, 9, 'haystack'], [1, 3, 'well_decor'],
      [5, 3, 'flowerbed'], [6, 3, 'flowerbed'], [8, 7, 'fence_wood'], [9, 7, 'fence_wood'],
    ],
    crops: [
      [8, 9, 'wheat', 1], [9, 9, 'wheat', 0.9], [8, 10, 'wheat', 1], [9, 10, 'wheat', 0.85],
      [6, 10, 'pumpkin', 1], [7, 10, 'pumpkin', 0.9], [6, 11, 'pumpkin', 0.95], [7, 11, 'pumpkin', 0.9],
    ],
  },
  lakeside: {
    name: 'Lakeside Promenade',
    tag: 'Waterfront Bay',
    desc: 'Carved bay with looping footbridge canal, expanded promenade clocktower, villas & harbor.',
    gridSize: 12,
    day: 6,
    timeMode: 'day',
    weatherOverride: 0,
    extend: [[12, 3], [12, 4], [12, 5], [13, 4], [-1, 4], [-1, 5], [-1, 6]],
    carve: [[9, 9], [10, 9], [11, 9], [9, 10], [10, 10], [11, 10], [10, 11], [11, 11], [0, 11], [1, 11]],
    upgrades: { well: true, barrel: true, sprinkler: true },
    heights: [
      [8, 3, 1], [9, 3, 1],
    ],
    farmBuildings: [
      [1, 4, 'barn', 2, 90],
      [1, 5, 'dairy', 2, 90],
      [1, 3, 'mill', 2, 90],
      [0, 3, 'bakery', 2, 90],
      [12, 3, 'boathouse', 2, 270],
    ],
    townBuildings: [
      [4, 3, 'cottage', 2, 2, 0], [5, 3, 'block', 2, 3, 0], [6, 3, 'cottage', 1, 2, 0],
      [4, 5, 'stall', 2, 1, 180], [5, 5, 'fountain', 2, 1, 0], [6, 5, 'cafe', 2, 1, 0],
      [4, 7, 'block', 2, 3, 180], [5, 7, 'shop', 2, 1, 180], [6, 7, 'inn', 2, 1, 180],
      [8, 5, 'playground', 2, 1, 0],
      [8, 3, 'tower', 2, 3, 0], [9, 3, 'tower', 2, 3, 0],
      [2, 7, 'seedstore', 1, 1, 90], [0, 5, 'feeder', 1, 1, 90],
      [13, 4, 'harbor', 2, 1, 270],
    ],
    decors: [
      [2, 2, 'brook'], [3, 2, 'brook'], [4, 2, 'brook'], [5, 2, 'brook'],
      [6, 2, 'brook'], [7, 2, 'brook'], [7, 3, 'brook'], [7, 4, 'brook'],
      [7, 5, 'bridge'], [7, 6, 'brook'], [7, 7, 'brook'], [6, 8, 'brook'],
      [5, 8, 'brook'], [4, 8, 'brook'], [3, 8, 'brook'], [3, 7, 'brook'],
      [3, 6, 'brook'], [3, 5, 'brook'], [3, 4, 'bridge'],
      [4, 4, 'road_cobble'], [5, 4, 'road_cobble'], [6, 4, 'road_cobble'],
      [4, 6, 'road_cobble'], [5, 6, 'road_cobble'], [6, 6, 'road_cobble'],
      [9, 4, 'road_boardwalk'], [10, 4, 'road_boardwalk'], [11, 4, 'road_boardwalk'], [12, 4, 'road_boardwalk'],
      [8, 4, 'road_boardwalk'], [2, 4, 'path'], [2, 5, 'path'],
      [2, 6, 'lantern'], [6, 1, 'lantern'], [8, 2, 'lantern'], [10, 5, 'lantern'], [12, 5, 'lantern'], [4, 9, 'lantern'],
      [-1, 4, 'tree'], [0, 8, 'tree'], [1, 8, 'tree'], [10, 2, 'tree'],
      [11, 7, 'palm'], [11, 6, 'palm'],
      [-1, 5, 'flowerbed'], [2, 3, 'flowerbed'], [5, 1, 'flowerbed'], [10, 6, 'flowerbed'],
      [-1, 6, 'bench'], [8, 6, 'bench'], [8, 7, 'picnic'], [9, 6, 'gazebo'], [4, 10, 'statue'], [0, 6, 'well_decor'],
    ],
    crops: [
      [7, 8, 'carrot', 1], [8, 8, 'carrot', 0.9], [7, 9, 'carrot', 0.95], [8, 9, 'carrot', 0.85],
      [5, 9, 'sun', 1], [6, 9, 'sun', 0.9], [5, 10, 'sun', 0.9], [6, 10, 'sun', 0.85],
    ],
  },
  atoll: {
    name: 'Crescent Lagoon Atoll',
    tag: 'Crescent Atoll',
    desc: 'Lagoon ring island with expanded ridge sanctuary, 5-combo farm arm, harbor town & palm beach cove.',
    gridSize: 12,
    day: 5,
    timeMode: 'day',
    weatherOverride: 0,
    extend: [
      [-1, 3], [-1, 4], [-1, 5], [-1, 6], [-1, 7],
      [12, 3], [12, 4], [12, 5], [12, 6], [12, 7],
      [3, -1], [4, -1], [5, -1], [6, -1], [7, -1], [8, -1],
    ],
    carve: [
      [0, 0], [11, 0], [0, 11], [11, 11],
      [4, 4], [5, 4], [6, 4],
      [4, 5], [5, 5], [6, 5],
      [4, 6], [5, 6], [6, 6],
      [5, 11], [6, 11],
    ],
    upgrades: { well: true, sprinkler: true, barrel: true },
    heights: [
      [3, -1, 3], [4, -1, 4], [5, -1, 4], [6, -1, 4], [7, -1, 3], [8, -1, 3],
      [4, 0, 3], [5, 0, 3], [6, 0, 3], [7, 0, 3], [5, 1, 2], [6, 1, 2],
    ],
    farmBuildings: [
      [-1, 4, 'apiary', 2, 90],
      [-1, 5, 'greenhouse', 2, 90],
      [0, 4, 'barn', 2, 90],
      [0, 5, 'dairy', 2, 90],
      [1, 4, 'mill', 2, 90],
      [1, 5, 'bakery', 2, 90],
      [2, 8, 'coop', 2, 0],
    ],
    townBuildings: [
      [4, 0, 'tower', 3, 4, 0],
      [5, 0, 'chapel', 2, 2, 0],
      [6, 0, 'chapel', 2, 2, 0],
      [5, 2, 'fountain', 2, 1, 0],
      [8, 4, 'cottage', 2, 3, 270],
      [8, 5, 'block', 2, 4, 270],
      [8, 6, 'cafe', 2, 1, 270],
      [9, 4, 'shop', 2, 2, 270],
      [9, 6, 'inn', 2, 1, 270],
      [12, 4, 'harbor', 2, 1, 270],
      [12, 5, 'port', 2, 1, 270],
      [10, 3, 'firehouse', 1, 1, 0],
      [0, 6, 'feeder', 1, 1, 90],
      [0, 7, 'seedstore', 1, 1, 90],
      [7, 7, 'playground', 1, 1, 0],
    ],
    decors: [
      [3, 2, 'path'], [4, 2, 'path'], [6, 2, 'path'], [7, 2, 'path'],
      [7, 3, 'road_cobble'], [8, 3, 'road_cobble'], [9, 3, 'road_cobble'],
      [10, 4, 'road_boardwalk'], [11, 4, 'road_boardwalk'], [11, 5, 'road_boardwalk'],
      [7, 4, 'road_boardwalk'], [7, 5, 'road_boardwalk'], [7, 6, 'road_boardwalk'],
      [2, 3, 'path'], [1, 3, 'path'], [0, 3, 'path'],
      [-1, 3, 'flowerbed'], [-1, 6, 'flowerbed'], [3, 1, 'flowerbed'], [6, 1, 'flowerbed'],
      [-1, 7, 'bench'], [12, 7, 'bench'], [5, 3, 'statue'], [0, 8, 'well_decor'],
      [3, 7, 'gazebo'], [10, 5, 'lantern'], [10, 6, 'campfire'], [2, 2, 'lantern'],
      [6, 3, 'lantern'], [8, 7, 'lantern'], [4, 7, 'lantern'], [11, 3, 'lantern'],
      [12, 3, 'palm'], [12, 6, 'palm'], [7, 8, 'palm'], [9, 8, 'palm'], [1, 2, 'tree'], [2, 1, 'tree'],
      [8, 8, 'picnic'], [5, 7, 'campfire'], [1, 8, 'haystack'], [11, 6, 'boulder'],
    ],
    crops: [
      [1, 6, 'carrot', 1], [2, 6, 'carrot', 0.9], [1, 7, 'carrot', 1], [2, 7, 'carrot', 0.95],
      [3, 8, 'berry', 1], [4, 8, 'berry', 0.9], [3, 9, 'berry', 0.95], [4, 9, 'berry', 0.85],
    ],
  },
  city_demo: {
    name: 'LittleCity Market District',
    desc: 'Dense flat-grid town demo with bright streets, stacked blocks, and compact shops.',
    gridSize: 12,
    flat: true,
    day: 1,
    timeMode: 'day',
    weatherOverride: 0,
    upgrades: { well: true, barrel: true },
    buildings: {
      0: { type: 'barn', level: 2 },
      1: { type: 'mill', level: 2 },
      2: { type: 'bakery', level: 2 },
      15: { type: 'coop', level: 1 },
    },
    townBuildings: [
      [1, 0, 'cottage', 2, 3], [4, 0, 'cafe', 2], [5, 0, 'shop', 2], [6, 0, 'inn', 2],
      [8, 0, 'cottage', 2, 3], [9, 0, 'block', 2, 4], [11, 0, 'tower', 2],
      [0, 1, 'shop', 2], [1, 1, 'stall', 2], [2, 1, 'cottage', 1, 2], [4, 1, 'cottage', 2, 3],
      [5, 1, 'block', 2, 4], [6, 1, 'cafe', 2], [8, 1, 'stall', 1], [9, 1, 'cottage', 1, 2], [11, 1, 'chapel', 2],
      [0, 2, 'cottage', 1, 2], [1, 2, 'cafe', 2], [2, 2, 'cottage', 2, 3], [4, 2, 'block', 2, 4],
      [5, 2, 'shop', 2], [6, 2, 'stall', 1], [8, 2, 'cottage', 2, 3], [9, 2, 'shop', 2], [11, 2, 'church', 2],
      [0, 4, 'cottage', 2, 3], [1, 4, 'block', 2, 4], [2, 4, 'shop', 2], [4, 4, 'cottage', 2, 3],
      [5, 4, 'townhall', 2], [6, 4, 'cafe', 2], [8, 4, 'cottage', 2, 3], [9, 4, 'inn', 2], [11, 4, 'firehouse', 2],
      [0, 5, 'stall', 1], [1, 5, 'cottage', 1, 2], [2, 5, 'cafe', 2], [4, 5, 'fountain', 2],
      [5, 5, 'playground', 2], [6, 5, 'shop', 2], [8, 5, 'cottage', 2, 3], [9, 5, 'cafe', 2], [11, 5, 'feeder', 1],
      [0, 7, 'block', 2, 4], [1, 7, 'cottage', 2, 3], [2, 7, 'inn', 2], [4, 7, 'cottage', 2, 3],
      [5, 7, 'church', 2], [6, 7, 'tower', 2], [8, 7, 'shop', 2], [9, 7, 'cottage', 2, 3], [11, 7, 'seedstore', 1],
      [0, 8, 'cottage', 1, 2], [1, 8, 'cottage', 2, 3], [2, 8, 'shop', 2], [4, 8, 'chapel', 2],
      [5, 8, 'cafe', 2], [6, 8, 'stall', 1], [8, 8, 'block', 2, 4], [9, 8, 'cottage', 2, 3], [11, 8, 'townhall', 1],
    ],
    decors: [
      [0, 3, 'road_cobble'], [1, 3, 'road_cobble'], [2, 3, 'road_cobble'], [4, 3, 'road_cobble'], [5, 3, 'road_cobble'], [6, 3, 'road_cobble'], [8, 3, 'road_cobble'], [9, 3, 'road_cobble'], [11, 3, 'road_cobble'],
      [0, 6, 'road_brick'], [1, 6, 'road_brick'], [2, 6, 'road_brick'], [4, 6, 'road_brick'], [5, 6, 'road_brick'], [6, 6, 'road_brick'], [8, 6, 'road_brick'], [9, 6, 'road_brick'], [11, 6, 'road_brick'],
      [0, 9, 'road_cobble'], [1, 9, 'road_cobble'], [2, 9, 'road_cobble'], [4, 9, 'road_cobble'], [5, 9, 'road_cobble'], [6, 9, 'road_cobble'], [8, 9, 'road_cobble'], [9, 9, 'road_cobble'], [11, 9, 'road_cobble'],
      [3, 0, 'road_cobble'], [3, 1, 'road_cobble'], [3, 2, 'road_cobble'], [3, 3, 'road_cobble'], [3, 4, 'road_cobble'], [3, 5, 'road_cobble'], [3, 6, 'road_cobble'], [3, 7, 'road_cobble'], [3, 8, 'road_cobble'], [3, 9, 'road_cobble'], [3, 10, 'road_cobble'], [3, 11, 'road_cobble'],
      [7, 0, 'road_brick'], [7, 1, 'road_brick'], [7, 2, 'road_brick'], [7, 3, 'road_brick'], [7, 4, 'road_brick'], [7, 5, 'road_brick'], [7, 6, 'road_brick'], [7, 7, 'road_brick'], [7, 8, 'road_brick'], [7, 9, 'road_brick'], [7, 10, 'road_brick'], [7, 11, 'road_brick'],
      [10, 0, 'road_cobble'], [10, 1, 'road_cobble'], [10, 2, 'road_cobble'], [10, 3, 'road_cobble'], [10, 4, 'road_cobble'], [10, 5, 'road_cobble'], [10, 6, 'road_cobble'], [10, 7, 'road_cobble'], [10, 8, 'road_cobble'], [10, 9, 'road_cobble'], [10, 10, 'road_cobble'], [10, 11, 'road_cobble'],
      [0, 11, 'flowerbed'], [1, 11, 'flowerbed'], [4, 11, 'flowerbed'], [5, 11, 'flowerbed'],
      [8, 11, 'tree'], [9, 11, 'tree'], [11, 11, 'tree'], [11, 10, 'bench'],
      [0, 0, 'tree'], [2, 0, 'flowerbed'], [3, 6, 'fountain'], [7, 3, 'fountain'], [10, 9, 'fountain'],
    ],
    crops: [
      [0, 10, 'carrot', 1], [1, 10, 'wheat', 1], [2, 11, 'berry', 1],
      [4, 10, 'pumpkin', 1], [5, 10, 'sun', 1], [6, 11, 'wheat', 1],
      [8, 10, 'carrot', 1], [9, 10, 'berry', 1],
    ],
  },
};

export const PRESET_ORDER = ['homestead', 'clover', 'autumn', 'windmills', 'blossom', 'town', 'island', 'winter', 'lakeside', 'atoll'];

export const BLUEPRINT_STEP_MS = 1100;

function bpLine(x0, y0, x1, y1, key, phase) {
  const steps = [];
  const sx = Math.sign(x1 - x0);
  const sy = Math.sign(y1 - y0);
  let x = x0;
  let y = y0;
  for (;;) {
    steps.push({ kind: 'decor', dx: x, dy: y, key, phase });
    if (x === x1 && y === y1) break;
    x += sx;
    y += sy;
  }
  return steps;
}

function bpPatch(x0, y0, w, h, key, phase) {
  const steps = [];
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      steps.push({ kind: 'crop', dx: x0 + dx, dy: y0 + dy, key, phase });
    }
  }
  return steps;
}

export const BLUEPRINTS = {
  cottage_lane: {
    name: 'Cottage Lane',
    desc: 'Terraced row with cobbles, gardens, crops, stacked homes, and an upgraded barn.',
    steps: [
      { kind: 'height', dx: -3, dy: -1, h: 2, phase: 'Groundwork' },
      { kind: 'height', dx: -1, dy: -1, h: 2, phase: 'Groundwork' },
      { kind: 'height', dx: 1, dy: -1, h: 2, phase: 'Groundwork' },
      ...bpLine(-4, 0, 3, 0, 'road_cobble', 'Lane'),
      ...bpLine(-3, 1, 1, 1, 'path', 'Lane'),
      { kind: 'town', dx: -3, dy: -1, key: 'cottage', level: 2, floors: 2, phase: 'Homes' },
      { kind: 'town', dx: -1, dy: -1, key: 'block', level: 2, floors: 3, phase: 'Homes' },
      { kind: 'town', dx: 1, dy: -1, key: 'cottage', level: 2, floors: 2, phase: 'Homes' },
      { kind: 'town', dx: 3, dy: -1, key: 'block', level: 1, floors: 4, phase: 'Homes' },
      { kind: 'slot', slot: 0, key: 'barn', level: 2, phase: 'Farmyard' },
      { kind: 'decor', dx: -4, dy: 1, key: 'lantern', phase: 'Gardens' },
      { kind: 'decor', dx: 3, dy: 1, key: 'lantern', phase: 'Gardens' },
      { kind: 'decor', dx: -2, dy: 2, key: 'flowerbed', phase: 'Gardens' },
      { kind: 'decor', dx: 0, dy: 2, key: 'flowerbed', phase: 'Gardens' },
      { kind: 'decor', dx: 2, dy: 2, key: 'bench', phase: 'Gardens' },
      ...bpLine(-4, -2, 0, -2, 'fence_wood', 'Gardens'),
      { kind: 'decor', dx: 4, dy: 1, key: 'tree', phase: 'Gardens' },
      ...bpPatch(-2, 3, 2, 2, 'wheat', 'Harvest'),
      ...bpPatch(1, 3, 2, 1, 'carrot', 'Harvest'),
      { kind: 'upgrade', dx: -1, dy: -1, level: 3, phase: 'Upgrades' },
      { kind: 'stack', dx: 3, dy: -1, floors: 5, phase: 'Upgrades' },
    ],
  },
  market_row: {
    name: 'Market Row',
    desc: 'Brick bazaar with stalls, café, inn, plaza, lamps, and market crops.',
    steps: [
      ...bpLine(-4, 0, 4, 0, 'road_brick', 'Avenue'),
      ...bpLine(0, -2, 0, 2, 'path', 'Avenue'),
      { kind: 'town', dx: -3, dy: -1, key: 'stall', level: 2, phase: 'Market' },
      { kind: 'town', dx: -1, dy: -1, key: 'stall', level: 2, phase: 'Market' },
      { kind: 'town', dx: 1, dy: -1, key: 'stall', level: 2, phase: 'Market' },
      { kind: 'town', dx: 3, dy: -1, key: 'stall', level: 2, phase: 'Market' },
      { kind: 'town', dx: 2, dy: -1, key: 'cafe', level: 2, floors: 2, phase: 'Market' },
      { kind: 'town', dx: 0, dy: -1, key: 'shop', level: 2, floors: 2, phase: 'Market' },
      { kind: 'town', dx: 4, dy: -1, key: 'inn', level: 2, phase: 'Market' },
      { kind: 'town', dx: 0, dy: 1, key: 'fountain', level: 2, phase: 'Market' },
      { kind: 'town', dx: -4, dy: -1, key: 'townhall', level: 2, floors: 2, phase: 'Market' },
      { kind: 'decor', dx: -2, dy: 1, key: 'lantern', phase: 'Details' },
      { kind: 'decor', dx: 2, dy: 1, key: 'lantern', phase: 'Details' },
      { kind: 'decor', dx: -1, dy: 2, key: 'flowerbed', phase: 'Details' },
      { kind: 'decor', dx: 1, dy: 2, key: 'flowerbed', phase: 'Details' },
      { kind: 'decor', dx: 3, dy: 2, key: 'bench', phase: 'Details' },
      { kind: 'decor', dx: -3, dy: 2, key: 'statue', phase: 'Details' },
      { kind: 'slot', slot: 2, key: 'bakery', level: 2, phase: 'Supply' },
      { kind: 'slot', slot: 1, key: 'mill', level: 2, phase: 'Supply' },
      ...bpPatch(-3, 3, 3, 1, 'sun', 'Harvest'),
      ...bpPatch(1, 3, 3, 1, 'carrot', 'Harvest'),
      { kind: 'stack', dx: -4, dy: -1, floors: 3, phase: 'Upgrades' },
      { kind: 'upgrade', dx: 0, dy: -1, level: 3, phase: 'Upgrades' },
      { kind: 'stack', dx: 2, dy: -1, floors: 3, phase: 'Upgrades' },
    ],
  },
  harbor_corner: {
    name: 'Harbor Corner',
    desc: 'Lowland quay with boardwalk, port, palms, brook, ring buildings, and crops.',
    steps: [
      { kind: 'height', dx: 2, dy: -2, h: 0, phase: 'Groundwork' },
      { kind: 'height', dx: 3, dy: -2, h: 0, phase: 'Groundwork' },
      { kind: 'height', dx: 4, dy: -2, h: 0, phase: 'Groundwork' },
      { kind: 'height', dx: 4, dy: 0, h: 0, phase: 'Groundwork' },
      ...bpLine(1, -1, 4, -1, 'road_boardwalk', 'Quay'),
      ...bpLine(0, 0, 1, 0, 'road_dirt', 'Quay'),
      { kind: 'town', dx: 4, dy: -2, key: 'harbor', level: 2, phase: 'Quay' },
      { kind: 'town', dx: 3, dy: -2, key: 'port', level: 2, phase: 'Quay' },
      { kind: 'town', dx: 1, dy: -2, key: 'cottage', level: 2, floors: 2, phase: 'Quay' },
      { kind: 'town', dx: 2, dy: -2, key: 'inn', level: 1, phase: 'Quay' },
      { kind: 'slot', slot: 4, key: 'boathouse', level: 2, phase: 'Fleet' },
      { kind: 'slot', slot: 14, key: 'dairy', level: 2, phase: 'Fleet' },
      { kind: 'decor', dx: 4, dy: 1, key: 'palm', phase: 'Shore' },
      { kind: 'decor', dx: 3, dy: 1, key: 'palm', phase: 'Shore' },
      { kind: 'decor', dx: 2, dy: 0, key: 'boulder', phase: 'Shore' },
      { kind: 'decor', dx: 2, dy: -2, key: 'lantern', phase: 'Shore' },
      { kind: 'decor', dx: 0, dy: -1, key: 'bench', phase: 'Shore' },
      { kind: 'decor', dx: 4, dy: 2, key: 'brook', phase: 'Shore' },
      { kind: 'decor', dx: 3, dy: 2, key: 'brook', phase: 'Shore' },
      { kind: 'decor', dx: 3, dy: 3, key: 'brook', phase: 'Shore' },
      ...bpPatch(1, 2, 2, 1, 'carrot', 'Harvest'),
      { kind: 'crop', dx: 2, dy: 3, key: 'wheat', phase: 'Harvest' },
      { kind: 'upgrade', dx: 4, dy: -2, level: 3, phase: 'Upgrades' },
      { kind: 'stack', dx: 1, dy: -2, floors: 3, phase: 'Upgrades' },
    ],
  },
  work_yard: {
    name: 'Farm Workyard',
    desc: 'Eight upgraded ring buildings, automation pair, dirt lanes, fences, and fields.',
    steps: [
      { kind: 'slot', slot: 0, key: 'barn', level: 2, phase: 'Ring' },
      { kind: 'slot', slot: 1, key: 'mill', level: 2, phase: 'Ring' },
      { kind: 'slot', slot: 2, key: 'bakery', level: 2, phase: 'Ring' },
      { kind: 'slot', slot: 3, key: 'belltower', level: 1, phase: 'Ring' },
      { kind: 'slot', slot: 4, key: 'boathouse', level: 1, phase: 'Ring' },
      { kind: 'slot', slot: 13, key: 'apiary', level: 2, phase: 'Ring' },
      { kind: 'slot', slot: 14, key: 'dairy', level: 2, phase: 'Ring' },
      { kind: 'slot', slot: 15, key: 'coop', level: 2, phase: 'Ring' },
      { kind: 'town', dx: -2, dy: -2, key: 'seedstore', level: 2, phase: 'Automation' },
      { kind: 'town', dx: 0, dy: -2, key: 'feeder', level: 2, phase: 'Automation' },
      { kind: 'town', dx: 2, dy: -2, key: 'firehouse', level: 1, phase: 'Automation' },
      ...bpLine(-4, 1, 4, 1, 'road_dirt', 'Yard'),
      ...bpLine(-2, 0, 2, 0, 'road_brick', 'Yard'),
      ...bpLine(-4, -1, -2, -1, 'fence_wood', 'Yard'),
      ...bpLine(2, -1, 4, -1, 'fence_wood', 'Yard'),
      { kind: 'decor', dx: -3, dy: 2, key: 'haystack', phase: 'Yard' },
      { kind: 'decor', dx: 3, dy: 2, key: 'haystack', phase: 'Yard' },
      { kind: 'decor', dx: -1, dy: 2, key: 'well_decor', phase: 'Yard' },
      { kind: 'decor', dx: 1, dy: 2, key: 'lantern', phase: 'Yard' },
      ...bpPatch(-2, 3, 2, 2, 'wheat', 'Harvest'),
      ...bpPatch(1, 3, 2, 2, 'carrot', 'Harvest'),
      { kind: 'upgrade', dx: -2, dy: -2, level: 3, phase: 'Upgrades' },
      { kind: 'upgrade', dx: 0, dy: -2, level: 3, phase: 'Upgrades' },
      { kind: 'slot', slot: 0, key: 'barn', level: 3, phase: 'Upgrades' },
    ],
  },
  orchard_nook: {
    name: 'Orchard Nook',
    desc: 'Terraced orchard with bees, cider press, brook, garden plots, and stacked café.',
    steps: [
      { kind: 'height', dx: -4, dy: -3, h: 2, phase: 'Groundwork' },
      { kind: 'height', dx: -3, dy: -3, h: 2, phase: 'Groundwork' },
      { kind: 'height', dx: -4, dy: -2, h: 2, phase: 'Groundwork' },
      { kind: 'decor', dx: -4, dy: -3, key: 'tree', phase: 'Orchard' },
      { kind: 'decor', dx: -3, dy: -3, key: 'tree', phase: 'Orchard' },
      { kind: 'decor', dx: -4, dy: -2, key: 'tree', phase: 'Orchard' },
      { kind: 'decor', dx: -3, dy: -1, key: 'tree', phase: 'Orchard' },
      { kind: 'decor', dx: -2, dy: -4, key: 'tree', phase: 'Orchard' },
      { kind: 'decor', dx: 4, dy: -3, key: 'tree', phase: 'Orchard' },
      { kind: 'slot', slot: 1, key: 'apiary', level: 2, phase: 'Orchard' },
      { kind: 'slot', slot: 2, key: 'orchard', level: 2, phase: 'Orchard' },
      { kind: 'slot', slot: 15, key: 'coop', level: 2, phase: 'Orchard' },
      { kind: 'town', dx: -1, dy: -1, key: 'cafe', level: 2, floors: 2, phase: 'Garden' },
      { kind: 'town', dx: 1, dy: -2, key: 'cottage', level: 2, floors: 2, phase: 'Garden' },
      { kind: 'decor', dx: -2, dy: -2, key: 'flowerbed', phase: 'Garden' },
      { kind: 'decor', dx: -1, dy: -2, key: 'flowerbed', phase: 'Garden' },
      { kind: 'decor', dx: 0, dy: -2, key: 'flowerbed', phase: 'Garden' },
      { kind: 'decor', dx: -2, dy: -3, key: 'fence_wood', phase: 'Garden' },
      { kind: 'decor', dx: -1, dy: -3, key: 'fence_wood', phase: 'Garden' },
      { kind: 'decor', dx: -1, dy: 0, key: 'bench', phase: 'Garden' },
      { kind: 'decor', dx: 0, dy: 0, key: 'lantern', phase: 'Garden' },
      { kind: 'decor', dx: 3, dy: 2, key: 'brook', phase: 'Brook' },
      { kind: 'decor', dx: 3, dy: 3, key: 'brook', phase: 'Brook' },
      { kind: 'decor', dx: 4, dy: 3, key: 'brook', phase: 'Brook' },
      { kind: 'decor', dx: 2, dy: 2, key: 'bridge', phase: 'Brook' },
      ...bpPatch(-1, 2, 2, 2, 'berry', 'Harvest'),
      ...bpPatch(1, 2, 2, 1, 'sun', 'Harvest'),
      { kind: 'upgrade', dx: -1, dy: -1, level: 3, phase: 'Upgrades' },
      { kind: 'stack', dx: 1, dy: -2, floors: 3, phase: 'Upgrades' },
    ],
  },
  civic_square: {
    name: 'Civic Square',
    desc: 'Full town centre: hall, tower, church, stacked blocks, gardens, crops, and upgrades.',
    steps: [
      { kind: 'height', dx: 0, dy: -2, h: 3, phase: 'Groundwork' },
      { kind: 'height', dx: 2, dy: -2, h: 2, phase: 'Groundwork' },
      ...bpLine(-4, 0, 4, 0, 'road_cobble', 'Square'),
      ...bpLine(0, -3, 0, 3, 'road_brick', 'Square'),
      ...bpLine(-3, 1, 3, 1, 'road_cobble', 'Square'),
      { kind: 'town', dx: -2, dy: -1, key: 'townhall', level: 2, floors: 2, phase: 'Civic' },
      { kind: 'town', dx: 0, dy: -2, key: 'tower', level: 3, floors: 3, phase: 'Civic' },
      { kind: 'town', dx: 2, dy: -2, key: 'church', level: 2, floors: 2, phase: 'Civic' },
      { kind: 'town', dx: 2, dy: -1, key: 'firehouse', level: 2, phase: 'Civic' },
      { kind: 'town', dx: -3, dy: -1, key: 'block', level: 2, floors: 4, phase: 'Civic' },
      { kind: 'town', dx: 3, dy: -1, key: 'cottage', level: 2, floors: 3, phase: 'Civic' },
      { kind: 'town', dx: 0, dy: 0, key: 'fountain', level: 2, phase: 'Civic' },
      { kind: 'town', dx: -2, dy: 1, key: 'stall', level: 2, phase: 'Civic' },
      { kind: 'town', dx: 2, dy: 1, key: 'cafe', level: 2, floors: 2, phase: 'Civic' },
      { kind: 'decor', dx: -1, dy: 1, key: 'statue', phase: 'Gardens' },
      { kind: 'decor', dx: 1, dy: 1, key: 'statue', phase: 'Gardens' },
      { kind: 'decor', dx: -3, dy: 2, key: 'lantern', phase: 'Gardens' },
      { kind: 'decor', dx: 3, dy: 2, key: 'lantern', phase: 'Gardens' },
      { kind: 'decor', dx: -1, dy: 2, key: 'flowerbed', phase: 'Gardens' },
      { kind: 'decor', dx: 1, dy: 2, key: 'flowerbed', phase: 'Gardens' },
      { kind: 'decor', dx: 0, dy: 3, key: 'bench', phase: 'Gardens' },
      { kind: 'slot', slot: 2, key: 'belltower', level: 2, phase: 'Supply' },
      { kind: 'slot', slot: 3, key: 'bakery', level: 2, phase: 'Supply' },
      ...bpPatch(-2, 3, 2, 1, 'wheat', 'Harvest'),
      ...bpPatch(1, 3, 2, 1, 'carrot', 'Harvest'),
      { kind: 'stack', dx: -2, dy: -1, floors: 4, phase: 'Upgrades' },
      { kind: 'stack', dx: 0, dy: -2, floors: 5, phase: 'Upgrades' },
      { kind: 'stack', dx: 2, dy: -2, floors: 4, phase: 'Upgrades' },
      { kind: 'upgrade', dx: -2, dy: -1, level: 3, phase: 'Upgrades' },
      { kind: 'stack', dx: -3, dy: -1, floors: 5, phase: 'Upgrades' },
      { kind: 'stack', dx: 2, dy: 1, floors: 3, phase: 'Upgrades' },
    ],
  },
};

export const BLUEPRINT_ORDER = ['cottage_lane', 'market_row', 'harbor_corner', 'work_yard', 'orchard_nook', 'civic_square'];

export const DAY_MS = 240000;
export const SEASON_DAYS = 3;
export const WATER_MS = 150000;
export const RAIN_PER_DAY = 2.4;
export const COMPOST_COST = 8;
export const COMPOST_GAIN = 0.45;
export const SCULPT_COST = 4;
export const FEED_COST = 4;
export const FEED_DURATION_MS = 180000;
export const HARVEST_FERT_COST = 0.28;
export const MIN_FERT = 0.25;
export const START_COINS = 40;

export const STEP_H = 0.34;

export const MAX_ISLAND_CELLS = 500;
export const SEA_MIN = -14;
export const SEA_MAX = 25;
export const CARVE_COST = SCULPT_COST;

export function landCellCost(currentCells = 100) {
  const extra = Math.max(0, Number(currentCells) - 100);
  return 12 + Math.floor(extra * 0.65) + Math.floor((extra * extra) / 1600);
}

export function tileHeight(x, y, gridSize = GRID_DEFAULT) {
  if (x + y <= 4) return 2;
  if (x >= gridSize - 3 && y <= 3) return 0;
  return 1;
}

export function slotHeight(slotId) {
  if (slotId === 0 || slotId === 1 || slotId === 14 || slotId === 15) return 2;
  if (slotId >= 3 && slotId <= 5) return 0;
  return 1;
}

export function heightLabel(h) {
  if (h <= 0) return 'Lowland';
  if (h <= 2) return 'Terrace';
  if (h <= 5) return 'Hillside';
  if (h <= 8) return 'Highland';
  return 'Summit';
}
