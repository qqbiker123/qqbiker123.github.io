export const BIOMES = {
    deep: {
        label: "Глубокий океан",
        color: "#153d59",
        cost: null
    },
    shallow: {
        label: "Мелководье",
        color: "#28667b",
        cost: null
    },
    coast: {
        label: "Побережье",
        color: "#c8af77",
        cost: 1
    },
    plain: {
        label: "Равнина",
        color: "#89a365",
        cost: 1
    },
    forest: {
        label: "Лес",
        color: "#456d50",
        cost: 3
    },
    mountain: {
        label: "Горы",
        color: "#8a8470",
        cost: 8
    },
    snow: {
        label: "Снежные вершины",
        color: "#e4e8dc",
        cost: null
    }
};
export const SETTLEMENT_TYPES = {
    capital: "Столица",
    village: "Деревня",
    trade: "Торговый город",
    port: "Порт"
};
export const DEFAULTS = {
    title: "Новый мир",
    seed: "vesper-42",
    size: 64,
    waterPercent: 36,
    forestDensity: 48,
    mountainDensity: 32,
    settlementCount: 6
};
export const MAX_ROUTES = 32;
export const MAX_SNAPSHOT_BYTES = 4 * 1024 * 1024;
export const MIN_DISTANCE = 5;
export const isWater = (biome)=>biome === "deep" || biome === "shallow";
export const distance = (a, b)=>Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (p, size)=>Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < size && p.y < size;
export const indexOf = (p, size)=>p.y * size + p.x;
export function neighbors({ x, y }, size) {
    return [
        {
            x: x + 1,
            y
        },
        {
            x: x - 1,
            y
        },
        {
            x,
            y: y + 1
        },
        {
            x,
            y: y - 1
        }
    ].filter((point)=>inBounds(point, size));
}
export function settlementError(settlement, cells, size, others) {
    if (!inBounds(settlement, size)) return "Координаты поселения выходят за пределы карты.";
    const biome = cells[indexOf(settlement, size)].biome;
    if (biome !== "coast" && biome !== "plain" && biome !== "forest") {
        return "Поселение можно разместить на побережье, равнине или в лесу.";
    }
    if (settlement.type === "port" && !neighbors(settlement, size).some((p)=>isWater(cells[indexOf(p, size)].biome))) {
        return "Порт должен соседствовать с водой по стороне клетки.";
    }
    if (others.some((other)=>other.id !== settlement.id && distance(other, settlement) < MIN_DISTANCE)) {
        return `Между поселениями должно быть не менее ${MIN_DISTANCE} клеток по манхэттенской метрике.`;
    }
    return null;
}
