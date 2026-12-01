import { BIOMES, distance, inBounds, indexOf, neighbors } from "./world.js";
import { MinHeap } from "./heap.js";
export function findPath(cells, size, from, to) {
    if (!inBounds(from, size) || !inBounds(to, size)) return null;
    const start = indexOf(from, size);
    const goal = indexOf(to, size);
    if (BIOMES[cells[start].biome].cost === null || BIOMES[cells[goal].biome].cost === null) return null;
    const costs = new Float64Array(cells.length).fill(Infinity);
    const parents = new Int32Array(cells.length).fill(-1);
    const frontier = new MinHeap();
    costs[start] = 0;
    frontier.push({
        index: start,
        cost: 0,
        priority: distance(from, to)
    });
    for(let entry = frontier.pop(); entry; entry = frontier.pop()){
        if (entry.cost !== costs[entry.index]) continue;
        if (entry.index === goal) {
            const path = [];
            for(let i = goal; i !== -1; i = parents[i])path.push({
                x: i % size,
                y: Math.floor(i / size)
            });
            return {
                path: path.reverse(),
                totalCost: entry.cost
            };
        }
        for (const point of neighbors(cells[entry.index], size)){
            const next = indexOf(point, size);
            const weight = BIOMES[cells[next].biome].cost;
            if (weight === null || entry.cost + weight >= costs[next]) continue;
            const cost = entry.cost + weight;
            costs[next] = cost;
            parents[next] = entry.index;
            frontier.push({
                index: next,
                cost,
                priority: cost + distance(point, to)
            });
        }
    }
    return null;
}
