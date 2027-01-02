Events.on(ContentInitEvent, e => {
    const SEED = 65544;
    const HEX = 5;
    const CRATERS = 30;
    const BIG_CHANCE = 0.25;
    const CRATER_DEPTH = 0.08;
    const RAY_CHANCE = 0.7;
    const LIGHT_CHANCE = 0.5;
    const CAP = 0.92;
    const planet = Vars.content.planet("azimut-merid");
    const grid = PlanetGrid.create(HEX);
    const ground = Color.valueOf("8c8d98");
    const dust = Color.valueOf("7f808b");
    const biomeA = Color.valueOf("8f7e86");
    const biomeB = Color.valueOf("998a8f");
    const craterColor = Color.valueOf("74747a");
    const craterCore = Color.valueOf("6b6a6f");
    const craterLight = Color.valueOf("8c8d9890");
    const ice = Color.valueOf("fbfcfd15");
    const noise = (offset, octaves, freq, v) => {
        return Simplex.noise3d(SEED + offset, octaves, 0.55, freq, v.x + 5, v.y + 5, v.z + 5);
    };
    const level = new Array();
    const tint = new Array();
    let lastCell = grid.tiles[0];
    const nearest = pos => {
        let best = lastCell;
        let bestDst = best.v.dst2(pos);
        let moved = true;
        while(moved){
            moved = false;
            var around = best.tiles;
            for(var j = 0; j < around.length; j++){
                var dst = around[j].v.dst2(pos);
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
    const rings = (start, radius) => {
        let list = new Array();
        let seen = new Array();
        list.push({
            tile: start,
            depth: 0
        });
        seen[start.id] = true;
        for(var i = 0; i < list.length; i++){
            var item = list[i];
            if(item.depth >= radius){
                continue;
            }
            var links = item.tile.tiles;
            for(var j = 0; j < links.length; j++){
                var next = links[j];
                if(!seen[next.id]){
                    seen[next.id] = true;
                    list.push({
                        tile: next,
                        depth: item.depth + 1
                    });
                }
            }
        }
        return list;
    };
    const rand = new Rand(SEED);
    const rayCraters = new Array();
    let placed = 0;
    for(var attempt = 0; attempt < 3000; attempt++){
        if(placed >= CRATERS){
            break;
        }
        var start = grid.tiles[rand.nextInt(grid.tiles.length)];
        if(Math.abs(start.v.y) > 0.8){
            continue;
        }
        var big = rand.nextFloat() < BIG_CHANCE;
        var radius = big ? 2 : 1;
        var area = rings(start, radius + 1);
        var busy = area.some(item => {
            return level[item.tile.id] != undefined;
        });
        if(busy){
            continue;
        }
        var core = big && rand.nextFloat() < LIGHT_CHANCE ? 3 : 2;
        area.forEach(item => {
            let id = item.tile.id;
            if(item.depth == 0){
                level[id] = -CRATER_DEPTH;
                tint[id] = core;
            }else if(item.depth <= radius){
                level[id] = -CRATER_DEPTH * 0.8;
                tint[id] = 1;
            }else{
                level[id] = 0.02;
            }
        });
        if(big && rand.nextFloat() < RAY_CHANCE){
            rayCraters.push(start);
        }
        placed++;
    }
    rayCraters.forEach(center => {
        let edge = rings(center, 2).filter(item => {
            return item.depth == 2;
        });
        let dirs = new Array();
        let rays = 4 + rand.nextInt(3);
        for(var attempt = 0; attempt < 40 && dirs.length < rays; attempt++){
            var from = edge[rand.nextInt(edge.length)].tile;
            var dir = new Vec3(from.v).sub(center.v).nor();
            var close = dirs.some(other => {
                return other.dot(dir) > 0.6;
            });
            if(close){
                continue;
            }
            dirs.push(dir);
            var far = new Vec3(dir).scl(2).add(center.v).nor();
            var length = 2 + rand.nextInt(2);
            var cell = from;
            for(var step = 0; step < length; step++){
                var best = null;
                for(var j = 0; j < cell.tiles.length; j++){
                    var next = cell.tiles[j];
                    if(best == null || next.v.dst2(far) < best.v.dst2(far)){
                        best = next;
                    }
                }
                cell = best;
                if(!tint[cell.id]){
                    tint[cell.id] = 1;
                }
            }
        }
    });
    const levelOf = tile => {
        return level[tile.id] == undefined ? 0 : level[tile.id];
    };
    const craterHeight = pos => {
        let cell = nearest(pos);
        let first = null;
        let second = null;
        let firstDst = 100;
        let secondDst = 100;
        for(var j = 0; j < cell.tiles.length; j++){
            var next = cell.tiles[j];
            var dst = next.v.dst2(pos);
            if(dst < firstDst){
                second = first;
                secondDst = firstDst;
                first = next;
                firstDst = dst;
            }else if(dst < secondDst){
                second = next;
                secondDst = dst;
            }
        }
        return (levelOf(cell) + levelOf(first) + levelOf(second)) / 3;
    };
    const isCap = pos => {
        return Math.abs(pos.y) + (noise(1, 2, 5, pos) - 0.5) * 0.08 > CAP;
    };
    const mesher = extend(HexMesher, {
        getHeight: function(position){
            let base = (noise(0, 4, 2.5, position) - 0.5) * 0.08;
            if(isCap(position)){
                return base + 0.02;
            }
            return base + craterHeight(position);
        },
        getColor: function(position, out){
            if(isCap(position)){
                out.set(ice);
                return;
            }
            let kind = tint[nearest(position).id];
            if(kind == 1){
                out.set(craterColor);
            }else if(kind == 2){
                out.set(craterCore);
            }else if(kind == 3){
                out.set(craterLight);
            }else if(noise(3, 3, 1.6, position) > 0.55){
                out.set(biomeA);
            }else if(noise(4, 3, 1.8, position) > 0.55){
                out.set(biomeB);
            }else{
                out.set(ground).lerp(dust, noise(2, 3, 3, position));
            }
        },
        getEmissiveColor: function(position, out){
        },
        isEmissive: function(){
            return false;
        },
        skip: function(position){
            return false;
        }
    });
    planet.alwaysUnlocked = true;
    planet.generator = null;
    planet.sectors.add(new Sector(planet, planet.sectors.first().tile));
    planet.startSector = 1;
    planet.meshLoader = () => {
        return new HexMesh(planet, mesher, HEX, Shaders.planet);
    };
});