import { MinHeap } from "./heap.js";
import { distance, indexOf, isWater, neighbors } from "./world.js";
export function traceRivers(cells, size) {
    const water = cells.filter((cell)=>isWater(cell.biome));
    const outlets = water.length ? water : cells.filter((cell)=>cell.x === 0 || cell.y === 0 || cell.x === size - 1 || cell.y === size - 1);
    const drainage = new MinHeap();
    const downstream = new Int32Array(cells.length).fill(-2);
    const lengthToOutlet = new Uint16Array(cells.length);
    for (const outlet of outlets){
        const index = indexOf(outlet, size);
        downstream[index] = -1;
        drainage.push({
            index,
            priority: outlet.height
        });
    }
    for(let entry = drainage.pop(); entry; entry = drainage.pop()){
        for (const point of neighbors(cells[entry.index], size)){
            const index = indexOf(point, size);
            if (downstream[index] !== -2) continue;
            downstream[index] = entry.index;
            lengthToOutlet[index] = lengthToOutlet[entry.index] + 1;
            drainage.push({
                index,
                priority: Math.max(entry.priority, cells[index].height)
            });
        }
    }
    const land = cells.filter((cell)=>!isWater(cell.biome)).sort((a, b)=>b.height - a.height);
    const uplands = land.slice(0, Math.ceil(land.length * 0.32));
    const sources = [];
    const channel = new Set();
    const paths = [];
    for (const source of uplands){
        if (paths.length >= (size === 64 ? 5 : 9)) break;
        const start = indexOf(source, size);
        if (channel.has(start) || lengthToOutlet[start] < size / 12 || sources.some((other)=>distance(source, other) < size / 8)) continue;
        const path = [];
        for(let index = start; index >= 0; index = downstream[index]){
            path.push(index);
            if (channel.has(index)) break;
        }
        if (path.length < 3) continue;
        for (const index of path)channel.add(index);
        sources.push(source);
        paths.push(path.map((index)=>({
                x: cells[index].x,
                y: cells[index].y
            })));
    }
    return paths;
}
