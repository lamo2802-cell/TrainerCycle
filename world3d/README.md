# TrainerCycle World: Mallorca, Broughton, Blyton Park and Silverstone in 3D

A real-time WebGL2 world of the roads from Port de Pollença to Sa Calobra (47.6 km: Ma-2200, Ma-10 and Ma-2141), to Cap de Formentor
(19.4 km: Ma-2210) and round the bay of Alcúdia and the plain (57.6 km: Alcúdia, Can Picafort, Muro, Sa Pobla), used by `world.html`. There is no build step: the browser loads these modules directly. The page itself is `world-page.js`, the numbers over the
picture are `world-hud.js` and the trainer and heart rate strap are `world-trainer.js`. The small map over the ride is `world-map.js`: side streets come from the places files (`World.streets`), our own roads from `turns.js`.

| File | What it does |
| --- | --- |
| `ride.js` | `RideWorld`: speed from power and slope, other cyclists, cameras, even frame pacing |
| `turns.js` | junctions: found from the lines themselves, so a new road brings its own. What each way is called, and the ride that leaves the present one there (`plan`). `RideWorld.junction` offers the ways, `choose` picks one: `World.lay` gives its line at once, `World.extend` then builds only the new road next to what stands, and `fork` moves the rider onto it where both lines are the same. The rider never waits for the building: until it is done the road is there as a side road. Every line needs its own places and street files for this. The buttons are `../world-turn.js` |
| `turnback.js` | turning round in the road, at the end of a road, at home after a loop or with the button over the ride: brake, move over, half circle, back along the other side. `RideWorld.around/swing/face`; a group follows in single file (`group.js`) |
| `route.js` `route-info.js` | the line of a ride (position, slope, latitude and longitude); the roads (`LINES`) with their climbs, places and towns, the rides made by joining them (`RIDES`) and the parts of the world they are in (`PLACES`) |
| `world.js` | puts the scene together, quality presets (`basic`, `low`, `medium`, `high`, `ultra`; `basic` has shorter shaders of its own, `LITE` in glsl.js), `ready()` makes all shaders at once, `jump(s)` to any point |
| `photo.js` | a photograph of the rider from a camera of its own, 1080 x 1350, without disturbing the ride. When one is taken and what is written on it: `../world-photos.js`; keeping, showing and sharing them: `../ride-photos.js`. `photo` on a place says how many metres before it the picture is best, and `SEE` what has to be in it |
| `make-relief.mjs` | makes `data/relief-*.bin`, the small heights under each place's map picture, for the opening and the loading picture (`../world-intro.js`, plain WebGL2, no three.js). Run it again when the land or a map window changes; `west` on a map is how far the relief goes on beyond the picture |
| `pace.js` | how fast a rider goes for their power, and how long a ride takes (no 3D code) |
| `race.js` | the crit race: energy, shelter and tactics of all the riders (no 3D code, so it can be run in Node; the panel is `../world-race.js`) |
| `land.js` `decode.js` `tiles-worker.js` | loads and unpacks land tiles round the rider while riding, off the page's own thread where possible |
| `stream.js` | builds and drops the things beside the road a little at a time |
| `terrain.js` `road.js` `places.js` `plants.js` `skysea.js` `rider.js` | landscape; road, walls and bridges; houses, side roads, signs and landmarks; vegetation; sky and sea; riders and bikes |
| `signs.js` | road signs: limits, bends, steep hills, directions, bus stops; placed from the shape of the road and the lists in `route-info.js` |
| `street.js` | car parks, bus stops, viewpoints, the summer barriers on the Formentor road, the lighthouse; positions in `land/street.json` |
| `tt.js`, `tt-courses.js`, `tt-scene.js` | time trials: the clock, the other riders and the estimate (no 3D code, runs in Node), the four courses, and the lines, boards and people at the road. The panel, bests and result sheet are `../world-tt.js` |
| `riders.js` | who rides: skin, hair, beard, build and height from a number (`person`), twelve jersey designs (`DESIGN`, drawn in `rider.js`), kit out of a club's colours (`outfit`, `anyone`), and how somebody sits and looks round (`ways`: hands on the hoods or the drops). The clubs of the race and their designs are `CLUBS` and `LOOKS` in `race.js` |
| `goats.js` | the goats: where the herds are, how they behave when a rider comes, their shape (`data/goat.bin`) and coats |
| `junctions.js` | Mallorca's junctions: tarmac with rounded corners, who gives way, lines, words and signs; positions under `j` in the places files, made by `junc.py` and `junc2.py`; `level.py` then levels the ground |
| `town.js` | roundabouts, pavements, crossings, lamps, palms, cypresses, pools, beaches, piers and boats; positions in `land/places.json` |
| `plain.js` | the flat land: windmill towers, water tanks, the walls of Alcúdia, the big churches, the old towers against pirates (`fort`: x, z, kind, half width or width, height, turn); positions in the `land/places-*.json` files |
| `lakes.js` | the reservoirs by Puig Major (`lake` in `land/places-soller.json`), the dam, and the radar dome on the summit; the radar station on Puig de Randa (`dome` in `land/places-randa.json`) |
| `tram.js` | the tram of Sóller, its rails and wire (`rail` in `land/places-soller.json`), and today's railway beside the road to Inca, without a train (`track` in `land/places-orient.json`); `rail` on a line says which side of the road it is on, so that walls and signs leave room (`Route.railSide()`). Where a road crosses the rails (`crossings` on the line) they lie in the tarmac, and the tram waits for whoever is coming |
| `headland.js` | Sa Foradada, the headland with a hole through it: a mesh (`land/foradada.bin`, from `source/isl/rock.py`), because the land is a sheet of heights. Loaded when a places file has `rock` |
| `tunnel.js` | the road tunnels (`tunnels` on a line) and the rock gap above Sa Calobra |
| `*-britain.js` `route-info-broughton.js` | Broughton's versions of the ground, road, plants, places and signs, its landmarks (`landmarks-britain.js`), and its roads and rides; picked by `modules` in `PLACES`. A module may offer `steps`, the same work as a generator: `World.extend` then runs it a few milliseconds at a time (`drain` in `stream.js` runs it in one go). `redo` in `places-britain.js` marks side roads and pavements that are made again when a rider turns onto them |
| `sound.js` | everything you hear, made in code: freewheel, chain, tyres, wind, birds, sea, riders near you. The wind must stay under the bike, and nothing may beat evenly 20 to 200 times a second: that sounds like an engine |
| `cars.js` | parked cars: eight shapes drawn by instances. `Cars.free()` leaves out any car near a line somebody rides, or close to a junction |
| `junctions-britain.js` | every junction and roundabout on the Broughton roads: who gives way comes from the map (`land-broughton/junctions.json`), not from the way the ride goes |
| `replay.js` | the finish of a race again from the roadside: `Film` keeps the last metres while the race is on, `Replay` puts everybody back there and points the cameras. The ride goes on underneath. The words and buttons over it are in `../world-replay.js` |
| `circuits.js` | what the race and the crowd's signs know of each circuit: names of its parts, where it gets hard, the words with the bell |
| `blyton-park.js` | what stands round the Blyton Park circuit: corner boards, tyres, cones, control cabin, paddock, windsock. `track: true` on a ride makes the road a motor circuit (white edges, old concrete beside it, mown grass, no road signs or poles) |
| `silverstone.js` | what stands round Silverstone: kerbs, the other circuit's tarmac, barriers, debris fences, tyre walls, grandstands with people, the Wing, the hotel, bridges, boards. `track: 'grand'` on a ride gives clean laid tarmac and gravel traps |
| `lines-britain.js` | the white lines of the Broughton roads, for every point of a ride: which kind (centre, warning, double, edge, cycle lane) follows the speed limit, the view ahead and the next junction, as the Traffic Signs Manual chapter 5 lays down; double lines and roads with no line come from the map. Limits and road types are in `street-*.json`, from OpenStreetMap's own tags |
| `group.js` | the club riders who come along, changing places now and then: two abreast, one behind another when it is quick or something is coming |
| `tandem.js` | the tandem on the Broughton rides: overtakes or comes the other way every few minutes. Its frame is put together from the pieces of the ordinary one; the back rider is a second rider hung in the first one's group. Loaded through `modules.tandem` of a place |
| `glsl.js` | shared lighting, shadows, ground and haze; `cloudSun` is the shade of drifting clouds (`uCloud`: drift, and how dark; off in fog, at night and under a closed sky). It is part of `castShadow`; what is too far off for shadow maps calls it by itself |
| `shadows.js` `post.js` | sun shadow maps; contact shadows, bloom, tone curve, edge smoothing |
| `land/` | the land: `n/` detailed tiles (576 m, 2.25 m apart) along the road, `f/` wide tiles (3456 m, 13.5 m apart), the road and the places |
| `land-broughton/` | the same for Broughton, with `places-*.json` and `street-*.json` per ride |
| `data/` `tex/` | rider animation (`rider-*.bin` seated and standing on the hoods, `rider-*-drops.bin` the same on the drops for the same points; not loaded on Basic and Low), sky, cover picture, map for the start page (`mallorca.webp`, a window of it is shown round each ride); tiling surface textures |

World coordinates are metres: x east, y up, z south, with the origin at UTM 31N 494006, 4409196, the middle of the island. Tiles are
named by their place in one grid that covers all of Mallorca, so a new road means adding its tiles, its line and its climbs (`route-info.js`), then a ride that uses it.

## Broughton

Sunday rides of the Broughton Wheelers in North Lincolnshire, all starting and finishing at the Co-op by the Dog and Rat, with the detours to café stops
taken out. The files hold no recorded rides: the lines are the public roads. Coordinates start at UTM 30N 662000, 5935000. Riding is on the left (`left` in `PLACES`).
House, shop and church shapes are generated from the real outlines and heights; materials, doors, gardens, walls and parked cars are our own choice. Shops carry plain words
instead of their names, apart from the Co-op the rides start at; pubs keep their names. The middle of Broughton (Co-op, mini roundabout, Dog and Rat, St Mary's, white cottage) is `broughton-village.js`: plans and places from the map, shapes and colours modelled by hand to look like what is there, nothing measured or textured from photographs; bays, cars and small things made up. Garden plots share the land out between neighbouring houses; what stands between them is made up.
Glentham (line `glen`) shares the Cliff ride's road as far as Atterby and home from Kirton. Beside the shared road both rides have exactly the same houses and hedges, so change `places-cliff.json` and `places-glen.json` together there (`evenG.py`). Caenby Corner, with the old Moncks Arms hotel and the petrol station, is `caenby-corner.js`.

The scripts are in the project files under `broughton-world/source/`: dem, net, coop -w (after copying net.pkl to net0.pkl), near -f, things, shops, far.

## Blyton Park

The outer circuit on the old airfield near Gainsborough, clockwise as the crit goes: Twickers, Ushers, Port Froid, Bunga Bunga, Bishops, The Wiggler, Lancaster,
The Ump, Jochen. The road file runs the other way (anticlockwise from the line), and the ride takes it with direction -1. In `blyton-park.js` what is fixed to the
ground is in the road's metres, and what riders read is in the ride's; `COURSES` and `circuits.js` are in the ride's.
The line is drawn on Copernicus Sentinel-2 pictures (10 m, 2026) where runway, perimeter road and link stand out; it comes to 2,290 m, as does the lap on Strava,
while British Cycling's event page says 1.6 miles. Heights: Environment Agency LIDAR east of the circuit and Copernicus GLO-30, smoothed, on it. Buildings and field
edges from OpenStreetMap by way of Overture. The kerbs, wrapped bales, tyre rows, white wall, gravel, bushes and old concrete are set down by eye from drone
pictures, to a few metres; the kerbs at Bunga Bunga and Twickers, the arrow boards' places, name boards, tents, crowd barriers and parked cars are made up.
`land-blyton/` has its own land, as it lies outside the Broughton one, but shares the textures and herbs in `land-broughton/`.

## Silverstone

Two rides on one piece of land (`land-silverstone/`), both clockwise as in reality. `silverstone` is the Grand Prix lap, 5,876 m
here against 5,891 m in the rule book, with `race: false`: free laps and workouts, no crit race. `silverstone-crit` is the National circuit, 2,634 m (2,639 m), with the race.
Each ride draws the part of the other circuit that leaves it. Places in `silverstone.js` are metres along the Grand Prix line; those in `COURSES` and `circuits.js` are the ride's own.

- **Line:** the Grand Prix centre line and widths from the [TUMFTM racetrack database](https://github.com/TUMFTM/racetrack-database) (LGPL-3.0), laid on Copernicus Sentinel-2
  pictures (2026), its fast corners rounded a little. The link from Becketts to the Wellington Straight is drawn by eye on those pictures.
- **Heights:** under most of the track from the coarse filler (25 m) in Terrain Tiles, smoothed; Environment Agency laser heights only round it, as the finer service did not answer.
  Small rises may be missing: 1 m laser heights would be the first thing to improve.
- **From the map (OpenStreetMap by way of Overture):** buildings, roads, each grandstand's place, length and depth, the plan of the Wing and the hotel.
- **By eye or made up:** where gravel ends and so where barriers run, kerbs, grandstand roofs, the shape of the Wing's roof, garage doors, boards, marshals' posts and every advert.

## Time trials
A course in `tt-courses.js` is a stretch of a road that is already built: `parts` picks the stretch, `tt.go` is where the start line is and `tt.miles` how far to the finish, measured along the lane. Leave 350 m or more after the finish. `tt.lead` is the road in front of the start for the optional ten minute warm-up: `withLead` puts it before the course, `startOf` finds the same start line on the longer road, and `warmStart` works out where to begin so that the ten minutes end just short of the line. A stretch in `parts` is always written from lower to higher metres, also when it is ridden backwards. A ride with `tt` gets no traffic, group or turns, and the ride takes `tt: { bike, others, best }`. The body on the aero bars, the pointed helmet and the bike are `data/rider-*-tt.bin`, loaded only for a time trial. `BIKES` in `tt.js` holds what each bike does to the air drag. Results are kept in the saved ride, in `samples[0].tt`; bests are kept apart for each course and bike.

## Sources and licences

For Broughton: heights from the Environment Agency's LIDAR, (c) Environment Agency copyright and/or database right, Open Government Licence v3.0, by way of
[Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) where there is a survey and Copernicus GLO-30 (credit below) where there is none (`dem.py`); ground colour from Copernicus Sentinel-2 (2026); roads, buildings, field edges and names from OpenStreetMap through Overture Maps; Broughton also uses the building outlines Microsoft traced from satellite pictures (Google-Microsoft Open Buildings, combined by VIDA, ODbL) for what the map lacks.
tarmac from Poly Haven asphalt_pit_lane and asphalt_floor (CC0). The club jersey is drawn from the club's own kit. For Mallorca:

- **Heights:** laser-measured bare ground, MDT05 (c) Instituto Geográfico Nacional (scne.es), CC BY 4.0, with a little invented roughness on rock. Under the roads the heights are steadied: on a hillside the 5 m grid blurs the bank into the road, which gave bumps every 30 to 50 m, so points where the ground slopes across the road count for less and the rest is one smooth line (waves shorter than about 130 m go).
- **Terraces:** the aerial photo shows where a slope is striped along its contours; there the heights are stepped (4 m a step, our choice), and what is both paved and steep is drawn as a dry-stone wall (`terrain.js`).
- **Colour of the ground near the roads, and where woods, fields, lawns and paving are:** PNOA aerial photos (c) Instituto Geográfico Nacional (scne.es), CC BY 4.0, evened out to match the wider map.
- **Hills in the far distance:** Copernicus GLO-30 DEM. Produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and
  Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved.
- **Ground colour further away:** the same PNOA photos (IGN); how green the shaded slopes are, and Broughton, contain modified Copernicus Sentinel data 2026 (Sentinel-2 L2A).
- **Roads, houses, field walls, car parks, bus stops, speed limits and place names:** (c) OpenStreetMap contributors, ODbL, through Overture Maps (2026-12-16.0). The credit has to stay visible wherever the world is offered.
- **Rider body:** MakeHuman data (CC0), through the `anny` package. Skin pictures are MakeHuman's too (CC0), from the npm package
  `ara3d-data`, cut down to the parts that show. The bike, clothing, helmet and hair are our own.
- **People in the towns:** six MakeHuman bodies (CC0), with hair and clothes made by us; the clothes are hung on them by a cloth simulation in every pose. Baked into `data/folk.bin` (from afar) and `data/folk-fine.bin` (close by). `life.js` says where they walk and sit and how many there are; `traffic.js` drives the cars. How busy a road is, and who stands where, is made up.
- **Far mountains:** past about 5.8 km the heights are too coarse for gullies and ledges, so the cliff scan, stretched over hundreds of metres, stands in for them (`makeBackdrop` in `skysea.js`). That detail is made up; the shapes are real.
- **House fronts:** the plan of each house is real (map data); its colour, windows, doors and shops are made up in the manner of Mallorcan towns.
- **Behind the windows:** `ROOM` in `glsl.js` follows the view through the glass into a made-up room or shop; Basic shows flat stripes instead. In `places-britain.js` glass is kind 9, and its third number says what is inside: 0 nothing, 1 a shop, 2 a room.
- **Leaves drawn here:** the pine needles, holm oak and olive leaves in `tex/leaf*`, the cow parsley in `land-broughton/herbs.webp` and the oak, ash, hawthorn and bramble in `land-broughton/leaf*` (a place names its own leaf picture with `leaves`). With multisampling, leaf edges use alpha to coverage.
- **Leaves, twigs and grass:** photographed from Poly Haven plant scans (CC0): pine_sapling_small, island_tree_02,
  searsia_lucida, wild_rooibos_bush, grass_medium_02. `leaf` is the smaller set, `leaf-hi` is for High and Ultra; `_n` holds leaf directions.
- **Pine bark:** from ez-tree (MIT, (c) Daniel Greenheck); the picture is originally from texturecan.com.
- **three.js** 0.188 (MIT), bundled in `lib/`.
- **Rock, tarmac, stone wall, stony ground and leaf litter:** Poly Haven scans (CC0): marble_cliff_06, asphalt_04, rock_wall_10,
  dry_ground_rocks, forest_leaves_04. Packed and recoloured by `photo.py`.
- **Sky of a clear day** (`data/sky.webp`): a photograph from Poly Haven (CC0), kloofendal_48d_partly_cloudy_puresky, turned so that its sun stands where ours does and matched to the blue and the haze that were there before. The live sky of Broughton is drawn in `daylight.js`: heaps of cloud in a layer, stepped through from below, a strip of the sky at a time.
- **Flower pots and climbers on Mallorca's houses** are our own choice. `places.js` (`dress`) picks the spots when a house is built close by and hands them over in `world.potted`; the layers `potted` and `climber` in `plants.js` draw them. `grow.open` keeps them out of the house next door.
- Grass, wave texture, sea, sound, goats and road signs are generated by our own code.

The Repsol name on the garage at Coll de sa Batalla is there because the garage is a real landmark; the canopy and sign are our own simple shapes.
Heights on climbs come from the elevation data and can differ from the road signs by a few tens of metres (Coll dels Reis most of all).
The height of the lighthouse tower, the shape of the rock gap, shop names, planting on roundabouts and which moorings are taken are our own choice.
On the plain the windmill towers and water tanks stand where the map has them, but which mills still have a wheel, which fields are under crops, the outlines of many fields
and the trees in the orchards are made up. The church towers of Muro, Sa Pobla, Santa Margalida, Petra, Sineu, Llubí, Inca, Selva and Campanet stand where the photos show them; their heights are guesses.
Stone walls that hold back a bank beside a street are put there by the app where the ground rises steeply. Where an old street is narrower than our road, the houses step back a little.

The Formentor road is shown as it is in summer by day, closed to cars past the beach (15 May to 18 October 2026, 10 to 22 h). Signs stand where such signs
would, not at surveyed positions; the direction boards are at the real junctions.

The credits to OpenStreetMap, Copernicus and the Instituto Geográfico Nacional have to stay visible on the page.

## Roundabouts

`rounds` on a line lists them. `Route.lane()` follows the lane round each one; `Route.at()` is the straight line through the middle, which is what distances
are measured on. The road mesh stops at a roundabout and `town.js` draws it.

The scripts that made `land/`, `data/` and `tex/` are kept in the project files under `majorca-world/source/`.

A ride with `loop` ends where it starts and goes round again. `again` on its line marks the stretch it uses twice, which is drawn once.
A ride can use part of a line: `[line, direction, from, to]`. `plain` on a line marks farmland: no goats, fewer parapets.

## Climbs, signs and times

Each climb in `route-info.js` gets a brown board and a dotted line on the road at its foot and top (`signs.js`, `places.js`). `../world-climbs.js` times riders between those lines and reads earlier attempts out of saved rides, by the climb's name and end points, so changing either makes old attempts disappear from the list.

Progress shows the best time on every climb (`../climb-bests.js`). It doesn't load the roads: it uses `../world-climb-list.js`, so after adding or changing a climb run `node world3d/make-climb-list.mjs` and raise that file's `?v=` where it is imported.
