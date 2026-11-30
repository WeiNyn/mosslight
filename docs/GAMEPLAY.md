# Gameplay and design

## Design direction

Mosslight combines a relaxed farming plot with a compact, vertical town builder. The island is the toy: every road, terrace, home, tree, and animal belongs to one readable diorama.

### Pillars

- **Quiet momentum.** Short chores produce visible growth, coins, discoveries, and town expansion.
- **Placement matters.** Adjacency creates merges, combos, linked roads, joined houses, and emergent Wonders.
- **A living snow globe.** Seasons, weather, lighting, animals, boats, and villagers make the same layout feel different over time.
- **Low-pressure play.** There is no account, combat, or hard game-over. Sandbox mode removes most costs.
- **Readable handcrafted world.** Procedural low-poly geometry, toon materials, ink edges, warm lighting, and a paper-like HUD.

### LittleCity inspiration

The compact building lots, floor stacking, neighbour relationships, and satisfaction of growing a dense little settlement inform Mosslight. Farming, terrain ecology, wildlife, and the seasonal diorama are its own focus.

## Core loop

1. Plant a crop on an empty tilled plot.
2. Water it; rain and nearby water can also keep plots damp.
3. Wait for growth while building, decorating, or tending animals.
4. Harvest for coins, then use compost to protect future yields.
5. Reinvest in farm buildings, town buildings, terrain, and automation.
6. Discover Wonders and complete letters for rewards.
7. Expand the island or reshape it into a new composition.

## Time and seasons

- One in-game day lasts four minutes at 1× speed.
- A season lasts three in-game days.
- Seasons cycle Spring → Summer → Autumn → Winter.
- Winter slows unprotected crop growth. A Scarecrow removes that penalty.
- Clear, Cloudy, and Rain weather are derived deterministically from the day unless overridden.
- Studio controls can pause, run at 2×, lock a time of day, or override weather.

## Farming

### Crops

Base values before bonuses:

| Crop | Seed cost | Base grow time | Base harvest value |
| --- | ---: | ---: | ---: |
| Carrot | 5◎ | 55s | 14◎ |
| Wheat | 10◎ | 90s | 26◎ |
| Berries | 14◎ | 130s | 38◎ |
| Pumpkin | 22◎ | 190s | 60◎ |
| Sunflower | 30◎ | 260s | 86◎ |

Crop growth requires water. Growth and value can change through soil fertility, building bonuses, neighbour combos, weather, season, and events. Harvesting consumes some fertility; compost restores it.

### Farm upgrades

- **Old Well:** watering also reaches surrounding plots.
- **Sprinkler:** plots stay damp longer.
- **Scarecrow:** removes Winter's crop-growth penalty.
- **Rain Barrel:** rain soaks plots more deeply.

### Ring buildings

Production buildings occupy sixteen slots around the field. They can be upgraded to level 3.

- Adjacent matching buildings can form **Twin Merges**.
- Specific neighbouring building pairs create **Neighbour Combos**.
- A Bell Gazebo boosts adjacent ring buildings.
- Hilltop, Lowland, damage, and building level can affect output.
- The Shop lists current costs, upgrades, merges, and combos.

## Town building

Town buildings sit directly on island tiles and earn morning income.

Current types cover housing, shops, food, civic buildings, tourism, and maritime trade:

- Cottage and Stack House
- Market Stall and Town Plaza
- Playground and Tea Café
- Village Shop and Seed Silo
- Feed Barn and Fire Station
- Cozy Inn and Harbor
- Hill Chapel and Town Church
- Clocktower, Town Hall, and Trade Port

Cottages and Stack Houses can stack floors. Hill Chapels stack to 3, Town Churches to 4, Clocktowers to 5, and Town Halls to 4. Each floor increases morning income and makes the landmark taller; stacked landmarks gain new base tiers, windows, and chapel buttresses.

Use **T**, the placement **Rotate** button, or the inspector **Rotate** action to turn buildings in 90° steps. Hovering with a building, decoration, or terrain tool shows a translucent preview; red previews mark invalid placements.

Place two matching landmarks — Chapel, Church, Clocktower, or Town Hall — on adjacent tiles at the same height and they auto-expand into one larger building block. The joined footprint replaces the separate meshes with a shared façade, wider roof, and a central steeple, clock, or civic dome. Mixed landmark types stay separate. Adjacent houses can join into rowhouses, while market stalls and plazas can form a bazaar. Some landmarks change appearance or behaviour on high terrain or at maximum level.

Settlement tier depends on total building count:

| Tier | Buildings required |
| --- | ---: |
| Homestead | 0 |
| Hamlet | 3 |
| Village | 7 |
| Market Town | 14 |
| Hillside Town | 24 |
| Island Port | 34 |
| Grand Isle | 48 |

## Terrain and Wonders

Terrain tools raise, lower, level, or restore meadow tiles. Height ranges from 0 to 10:

- 0: Lowland
- 1–2: Terrace
- 3–5: Hillside
- 6–8: Highland
- 9–10: Summit

Roads, fences, hedges, and brooks react to neighbouring tiles. Brooks can form ponds, feed waterfalls, and be crossed by bridges. Roads can form town squares and border gates.

The Almanac tracks Wonders, including:

- Terrace Waterfall and Timber Footbridge
- Lotus Pond and Town Square
- Orchard Grove and Open Fence Gate
- Lane Rowhouses and Market Bazaar
- Mountain Sanctuary and Summit Lighthouse
- Harvest Jack-o’-Lantern and Cloud Summit
- Island Skyline, Maritime Seaport, Grand Cathedral, and Automated Homestead

## Animals and automation

Farm animals include poultry, livestock, pets, and island livestock. Wildlife includes birds, rabbits, deer, foxes, turtles, and frogs. Animals and villagers react to feeding, buildings, time, weather, and player interaction. They follow A* paths across the island grid, route around buildings and blocking decor, and replan when the layout changes.

Blueprint scripts in Farm Studio queue a prebuilt set. Each script runs through named phases — Groundwork, lanes, buildings, gardens, harvest plots, and upgrades — placing 29–50 pieces one at a time as coins come in. Scripts wait when coins run short, clear plot clutter for new buildings, skip occupied ring slots, and can be previewed, paused, cancelled, or undone.

Automation comes from:

- **Seed Silo:** stores seeds and enables farmer auto-planting and auto-harvesting.
- **Feed Barn:** stores feed and can automatically feed animals.
- **Barn:** farmers tend and water crops.
- **Fire Station:** sends a firefighter and speeds repairs.

Feeding animals temporarily increases morning income and improves animal reactions.

## Events and hazards

Scheduled and Studio-triggered events include:

- Market Day and Harvest Festival
- Island Wedding and Village Party
- Island Storm and Fire Outbreak
- Harvest Rush and Market Order

Celebrations can improve harvest value. Storms may damage roofs. Fires can be clicked directly to extinguish them, or a Fire Station can send help. Hazards can be disabled in Farm Studio.

Harvest Rush asks for 6 harvested crops in 75 seconds and pays 45 coins. Market Order requests 3 of one nearly ripe crop in 120 seconds and pays 60 coins. Matching crops glow with gold rings, turning red during the final 15 seconds. The event banner shows progress, time left, reward, and miss penalty, and ticks during the final 5 seconds. Missing costs only 10–12 coins; Sandbox removes both rewards and penalties.

## Discovery and letters

Actions and layouts unlock Wonders. Letters provide goals and coin rewards, such as building a bridge, expanding the island, reaching a settlement size, meeting animals, taking a postcard, or constructing a harbor.

The Farm Almanac has four tabs:

- Wonders
- Critters
- Recipes
- Letters

## Studio and postcards

Farm Studio includes:

- Sandbox mode
- Island expansion
- Hazard toggle
- Event triggers
- Time and weather overrides
- Simulation speed
- Nine prepared farm presets
- Blueprint scripts that build prebuilt sets incrementally
- Share link/code import and export
- New-farm reset

Photo Mode hides interaction and exposes lighting, weather, pause, snapshot, and exit controls. Postcards support a custom caption and optional paper frame before PNG download.

## Current non-goals

- Multiplayer or shared live towns
- Accounts and cloud saves
- Native mobile applications
- Competitive play or failure states
- User-imported 3D models

These are boundaries for the current prototype, not permanent product commitments.
