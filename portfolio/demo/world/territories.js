import { MinHeap } from "./heap.js";
import { BIOMES, indexOf, neighbors } from "./world.js";
export function territoryColor(owner) {
    return `hsl(${(33 + owner * 137.508) % 360} 69% 66%)`;
}
export function assignTerritories(cells, size, settlements) {
    const centers = [
        ...settlements
    ].sort((a, b)=>a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const counts = centers.map(()=>0);
    const owners = new Int32Array(cells.length).fill(-1);
    const cost = new Float64Array(cells.length).fill(Infinity);
    const frontier = new MinHeap();
    centers.forEach((settlement, owner)=>{
        const index = indexOf(settlement, size);
        owners[index] = owner;
        cost[index] = 0;
        frontier.push({
            index,
            owner,
            priority: 0
        });
    });
    for(let entry = frontier.pop(); entry; entry = frontier.pop()){
        if (owners[entry.index] !== entry.owner || cost[entry.index] !== entry.priority) continue;
        for (const point of neighbors(cells[entry.index], size)){
            const index = indexOf(point, size);
            const weight = BIOMES[cells[index].biome].cost;
            if (weight === null) continue;
            const next = entry.priority + weight;
            if (next > cost[index] || next === cost[index] && owners[index] <= entry.owner) continue;
            owners[index] = entry.owner;
            cost[index] = next;
            frontier.push({
                index,
                owner: entry.owner,
                priority: next
            });
        }
    }
    for (const owner of owners)if (owner >= 0) counts[owner]++;
    return {
        centers,
        owners,
        counts
    };
}
