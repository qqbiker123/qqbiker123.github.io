import { indexOf, isWater, neighbors, settlementError } from "./world.js";
import { noise, seededRandom } from "./noise.js";
import { generateClimate } from "./climate.js";
import { newSimulation } from "./simulation.js";
function ranked(values, count, descending = true) {
    return new Set(values.map((_, i)=>i).sort((a, b)=>descending ? values[b] - values[a] : values[a] - values[b]).slice(0, count));
}
const placeNames = [
    "Тихая гавань",
    "Северный брод",
    "Каменный мыс",
    "Зелёный тракт",
    "Белые ключи",
    "Вереск",
    "Дальняя падь",
    "Сосновый дол",
    "Малая бухта",
    "Старый перевал",
    "Высокий берег",
    "Ивовый стан",
    "Ольховка",
    "Заречье"
];
export function generateWorld(parameters) {
    const { size, seed, waterPercent, forestDensity, mountainDensity, settlementCount } = parameters;
    const random = seededRandom(seed);
    const broad = noise(random, 4);
    const hills = noise(random, 8);
    const detail = noise(random, 18);
    const tiltX = (random() - 0.5) * 0.24;
    const tiltY = (random() - 0.5) * 0.24;
    const heights = Array.from({
        length: size * size
    }, (_, i)=>{
        const x = i % size / (size - 1);
        const y = Math.floor(i / size) / (size - 1);
        const dx = x - 0.5;
        const dy = y - 0.5;
        const edge = Math.pow(Math.hypot(dx * 1.04, dy), 1.7);
        const height = broad(x, y) * 0.50 + hills(x, y) * 0.24 + detail(x, y) * 0.11 + 0.21 - edge * 0.45 + dx * tiltX + dy * tiltY;
        return Math.round(Math.max(0, Math.min(1, height)) * 10000) / 10000;
    });
    const water = ranked(heights, Math.round(heights.length * waterPercent / 100), false);
    const deep = ranked(heights, Math.round(water.size * 0.65), false);
    const cells = heights.map((height, i)=>({
            x: i % size,
            y: Math.floor(i / size),
            height,
            biome: water.has(i) ? deep.has(i) ? "deep" : "shallow" : "plain"
        }));
    const land = [];
    for (const cell of cells){
        if (isWater(cell.biome)) continue;
        if (neighbors(cell, size).some((point)=>water.has(indexOf(point, size)))) {
            cell.biome = "coast";
        } else {
            land.push(cell);
        }
    }
    const climate = generateClimate(seed, cells, size);
    const mountains = ranked(land.map((cell)=>cell.height), Math.round(land.length * mountainDensity / 260));
    const mountainCells = [
        ...mountains
    ].map((index)=>land[index]);
    const peaks = ranked(mountainCells.map((cell)=>{
        const weather = climate[indexOf(cell, size)];
        return cell.height - weather.temperature / 45 + weather.humidity * 0.2;
    }), Math.floor(mountains.size * 0.19));
    mountainCells.forEach((cell, i)=>{
        cell.biome = peaks.has(i) ? "snow" : "mountain";
    });
    const plateau = land.filter((cell)=>cell.biome === "plain");
    const forest = ranked(plateau.map((cell)=>{
        const weather = climate[indexOf(cell, size)];
        return weather.humidity - Math.abs(weather.temperature - 18) / 100 - cell.height * 0.14;
    }), Math.round(plateau.length * forestDensity / 100));
    for (const i of forest)plateau[i].biome = "forest";
    const eligibleBiomes = [
        "plain",
        "coast",
        "forest"
    ];
    const candidates = cells.filter((cell)=>eligibleBiomes.includes(cell.biome)).map((cell)=>({
            cell,
            rank: random()
        })).sort((a, b)=>a.rank - b.rank);
    const settlements = [];
    const nameOffset = Math.floor(random() * placeNames.length);
    for (const { cell } of candidates){
        if (settlements.length >= settlementCount) break;
        const i = settlements.length;
        const name = placeNames[(i + nameOffset) % placeNames.length];
        const settlement = {
            id: `auto-${i + 1}`,
            x: cell.x,
            y: cell.y,
            name: i < placeNames.length ? name : `${name} ${1 + Math.floor(i / placeNames.length)}`,
            population: i === 0 ? 6000 + Math.floor(random() * 12000) : 120 + Math.floor(random() * 3600),
            type: i === 0 ? "capital" : cell.biome === "coast" ? "port" : i % 3 === 1 ? "trade" : "village"
        };
        if (!settlementError(settlement, cells, size, settlements)) settlements.push(settlement);
    }
    return {
        parameters,
        cells,
        settlements,
        routes: [],
        simulation: newSimulation()
    };
}
