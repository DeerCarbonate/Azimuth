// hell yeah i love const ... and smth
const PLANET = "azimut-gelion";
const SEED = 6;
const HEX = 5;
const SEA = 0.51;
const CAP = 0.75;
const ICE_WALL = 0.02; 
const POLE_STEP = 0.19;
const POLE = 0.86;       
const COAST = 0.08;   
const NORTH_PULL = 0.25; 
const MIN_ISLAND = 35;    
const ICEBERGS = true;    
const BERG_COUNT = 5;     
const BERG_HEIGHT = 0.07; 
const BERG_TOP = 0.12;
Events.on(ContentInitEvent, e => {
    const planet = Vars.content.planet(PLANET);
    const grid = PlanetGrid.create(HEX);

    const block = name => {
        return Vars.content.block("azimut-" + name);
    };

    const biome = (floor, wall, color) => {
        return {
            floor: block(floor),
            wall: wall == null ? null : block(wall),
            color: Color.valueOf(color)
        };
    };
    const sea = biome("isobutane-shallow-liquid", null, "472b2bb0");
    const carbon = biome("bargo-floor", "bargo-wall", "a48577ff");
    const venerium = biome("venerium-floor", "venerium-env-wall", "a49567ff");
    const ferrite = biome("ferrite-floor", "ferrite-wall", "5b6765ff");
    const cribalt = biome("cribalt-floor", "cribalt-wall", "7c7780ff");
    const snow = biome("snowdrift-floor", "red-snow-wall", "ede1e820");
    const redSnow = biome("red-snow-floor", "red-snow-wall", "ede1e820");
    const oreCobalt = block("ore-cobalt");
    const oreVenerium = block("ore-venerium");
    const noise = (offset, octaves, freq, x, y, z) => {
        return Simplex.noise3d(SEED + offset, octaves, 0.55, freq, x + 5, y + 5, z + 5);
    };
    const result = (type, height) => {
        return {
            biome: type,
            height: height
        };
    };
    let lastCell = grid.tiles[0];

    const nearest = (x, y, z) => {
        let best = lastCell;
        let bestDst = best.v.dst2(x, y, z);
        let moved = true;
        while(moved){
            moved = false;
            var around = best.tiles;

            for(var j = 0; j < around.length; j++){
                var dst = around[j].v.dst2(x, y, z);
                if(dst < bestDst){
                    bestDst = dst;
                    best = around[j];
                    moved = true;
                }
            }
        }
        lastCell = best;
        return best;
    };
    const anchors = new Array();
    const count = 34;
    for(var i = 0; i < count; i++){
        var ay = 1 - (i + 0.5) * 2 / count;
        var ar = Math.sqrt(1 - ay * ay);
        var angle = i * 2.39996;
        var type = venerium;
        if(i % 3 == 1){
            type = ferrite;
        }
        if(i % 3 == 2){
            type = cribalt;
        }
        anchors.push({
            x: Math.cos(angle) * ar,
            y: ay,
            z: Math.sin(angle) * ar,
            biome: type
        });
    }
    const region = (x, y, z) => {
        let wx = x + (noise(1, 2, 2.5, x, y, z) - 0.5) * 0.65;
        let wy = y + (noise(2, 2, 2.5, x, y, z) - 0.5) * 0.65;
        let wz = z + (noise(3, 2, 2.5, x, y, z) - 0.5) * 0.65;
        let best = venerium;
        let bestDst = 100;
        anchors.forEach(a => {
            let dx = wx - a.x;
            let dy = wy - a.y;
            let dz = wz - a.z;
            let dst = dx * dx + dy * dy + dz * dz;
            if(dst < bestDst){
                bestDst = dst;
                best = a.biome;
            }
        });
        return best;
    };
    const landValue = (x, y, z) => {
        let wx = x + (noise(1, 3, 2, x, y, z) - 0.5) * 0.45;
        let wy = y + (noise(2, 3, 2, x, y, z) - 0.5) * 0.45;
        let wz = z + (noise(3, 3, 2, x, y, z) - 0.5) * 0.45;
        let north = Math.max(y - 0.4, 0) * NORTH_PULL;
        return noise(0, 4, 1.15, wx, wy, wz) - SEA + north;
    };
    const isCap = (x, y, z) => {
        return Math.abs(y) + (noise(4, 3, 3, x, y, z) - 0.5) * 0.2 > CAP;
    };
    const state = new Array();
    for(var s = 0; s < grid.tiles.length; s++){
        var v = grid.tiles[s].v;

        if(isCap(v.x, v.y, v.z)){
            state[grid.tiles[s].id] = 2;
        }else if(landValue(v.x, v.y, v.z) > 0){
            state[grid.tiles[s].id] = 1;
        }else{
            state[grid.tiles[s].id] = 0;
        }
    }
    const removed = new Array();
    const visited = new Array();
    for(var f = 0; f < grid.tiles.length; f++){
        var first = grid.tiles[f];
        if(visited[first.id] || state[first.id] != 1){
            continue;
        }
        var group = new Array();
        var touchesIce = false;
        group.push(first);
        visited[first.id] = true;
        for(var k = 0; k < group.length; k++){
            var links = group[k].tiles;
            for(var m = 0; m < links.length; m++){
                var n = links[m];

                if(state[n.id] == 2){
                    touchesIce = true;
                }else if(state[n.id] == 1 && !visited[n.id]){
                    visited[n.id] = true;
                    group.push(n);
                }
            }
        }
        if(!touchesIce && group.length < MIN_ISLAND){
            group.forEach(t => {
                removed[t.id] = true;
                state[t.id] = 0;
                for(var j = 0; j < t.tiles.length; j++){
                    if(state[t.tiles[j].id] == 0){
                        removed[t.tiles[j].id] = true;
                    }
                }
            });
        }
    }
    const isWater = (x, y, z) => {
        if(landValue(x, y, z) < 0){
            return true;
        }
        return removed[nearest(x, y, z).id] == true;
    };
    const nearSea = (x, y, z) => {
        let len = Math.sqrt(x * x + z * z);
        let ax = -z / len * COAST;
        let az = x / len * COAST;
        let bx = y * az / len;
        let by = (z * ax - x * az) / len;
        let bz = -y * ax / len;

        return isWater(x + ax, y, z + az)
            || isWater(x - ax, y, z - az)
            || isWater(x + bx, y + by, z + bz)
            || isWater(x - bx, y - by, z - bz);
    };
    const sample = pos => {
        let len = pos.len();
        let x = pos.x / len;
        let y = pos.y / len;
        let z = pos.z / len;
        if(isCap(x, y, z)){
            let top = ICE_WALL;
            if(Math.abs(y) > POLE){
                top += POLE_STEP;
            }

            if(noise(14, 2, 3.5, x, y, z) > 0.52){
                return result(redSnow, top);
            }
            return result(snow, top);
        }
        let land = landValue(x, y, z);
        if(land < 0 || removed[nearest(x, y, z).id] == true){
            return result(sea, 0);
        }
        if(land < 0.1 && nearSea(x, y, z)){
            return result(carbon, 0.02);
        }
        let type = region(x, y, z);
        let fade = Math.min(land / 0.08, 1);
        let base = 0.05;
        if(type == venerium){
            base = 0.08;
        }
        if(type == ferrite){
            base = 0.07;
        }
        let mask = Math.min(Math.max((noise(16, 2, 2, x, y, z) - 0.47) * 8, 0), 1);
        let ridge = Math.max(1 - Math.abs(noise(15, 3, 3, x, y, z) - 0.5) * 9, 0);
        let mountain = ridge * ridge * mask * 0.36;

        let h = 0.02 + (base - 0.02 + mountain) * fade;

        return result(type, h);
    };
    const berg = new Array();
    const centers = new Array();
    const isOpen = t => {
        if(state[t.id] != 0){
            return false;
        }
        for(var j = 0; j < t.tiles.length; j++){
            var near = t.tiles[j];
            if(state[near.id] != 0){
                return false;
            }
            for(var q = 0; q < near.tiles.length; q++){
                if(state[near.tiles[q].id] != 0){
                    return false;
                }
            }
        }
        return true;
    };
    if(ICEBERGS){
        let rand = new Rand(SEED);
        for(var attempt = 0; attempt < 3000; attempt++){
            if(centers.length >= BERG_COUNT){
                break;
            }
            var start = grid.tiles[rand.nextInt(grid.tiles.length)];
            var tooClose = centers.some(c => {
                return c.dst2(start.v) < 0.36;
            });
            if(Math.abs(start.v.y) > 0.6 || tooClose || !isOpen(start)){
                continue;
            }
            centers.push(start.v);
            berg[start.id] = 2;
            for(var r = 0; r < start.tiles.length; r++){
                berg[start.tiles[r].id] = 1;
            }
        }
    }
    const bergMesher = (level, minKind) => {
        return extend(HexMesher, {
            getHeight: function(position){
                return level;
            },
            getColor: function(position, out){
                out.set(snow.color);
                out.a = snow.color.a;
            },
            getEmissiveColor: function(position, out){
            },
            isEmissive: function(){
                return false;
            },
            skip: function(position){
                let cell = nearest(position.x, position.y, position.z);
                return !(berg[cell.id] >= minKind);
            }
        });
    };
    const clearArea = (tiles, cx, cy, r) => {
        for(var dx = -r; dx <= r; dx++){
            for(var dy = -r; dy <= r; dy++){
                var t = tiles.getn(cx + dx, cy + dy);
                t.setBlock(Blocks.air);
                if(t.floor().isLiquid){
                    t.setFloor(carbon.floor);
                }
            }
        }
    };
    const gen = extend(PlanetGenerator, {
        getHeight: function(position){
            return sample(position).height;
        },
        getColor: function(position, out){
            let b = sample(position).biome;
            let shade = 0.97 + noise(7, 2, 5, position.x, position.y, position.z) * 0.06;

            out.set(b.color).mul(shade);
            out.a = b.color.a;
        },
        isEmissive: function(){
            return false;
        },
        getSectorSize: function(sector){
            return 400;
        },
        genTile: function(position, tile){
            let len = position.len();
            let cell = nearest(position.x / len, position.y / len, position.z / len);

            if(berg[cell.id] >= 1){
                tile.floor = snow.floor;
                return;
            }
            let b = sample(position).biome;
            tile.floor = b.floor;
            if(b == sea){
                return;
            }
            let x = position.x;
            let y = position.y;
            let z = position.z;

            if(noise(8, 3, 40, x, y, z) > 0.62){
                tile.block = b.wall;
            }else if(noise(9, 2, 60, x, y, z) > 0.74){
                tile.overlay = oreCobalt;
            }else if(noise(10, 2, 60, x, y, z) > 0.74){
                tile.overlay = oreVenerium;
            }
        },
        postGenerate: function(tiles){
            let cx = Math.floor(tiles.width / 2);
            let cy = Math.floor(tiles.height / 2);
            let sx = cx + Math.floor(tiles.width * 0.35);
            for(var x = cx; x <= sx; x++){
                clearArea(tiles, x, cy, 4);
            }
            clearArea(tiles, cx, cy, 8);
            clearArea(tiles, sx, cy, 8);
            tiles.getn(cx, cy).setBlock(planet.defaultCore, Vars.state.rules.defaultTeam);
            tiles.getn(sx, cy).setOverlay(Blocks.spawn);
            let rules = Vars.state.rules;
            rules.waves = true;
            rules.winWave = 15;
            rules.waveSpacing = 60 * 120;
            rules.spawns = Waves.generate(0.3, new Rand(rules.sector.id), false);
            rules.sector.info.waves = true;
            rules.sector.info.winWave = 15;
        }
    });
    planet.generator = gen;
    planet.meshLoader = () => {
        let parts = new Array();
        parts.push(new HexMesh(planet, HEX));
        if(ICEBERGS){
            for(var a = 1; a <= 8; a++){
                var low = bergMesher(BERG_HEIGHT * a / 8, 1);
                parts.push(new HexMesh(planet, low, HEX, Shaders.planet));
            }
            for(var c = 1; c <= 5; c++){
                var high = bergMesher(BERG_HEIGHT + (BERG_TOP - BERG_HEIGHT) * c / 5, 2);
                parts.push(new HexMesh(planet, high, HEX, Shaders.planet));
            }
        }
        return extend(GenericMesh, {
            render: function(params, projection, transform){
                parts.forEach(p => {
                    p.render(params, projection, transform);
                });
            },
            dispose: function(){
                parts.forEach(p => {
                    p.dispose();
                });
            }
        });
    };
});