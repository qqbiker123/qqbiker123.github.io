import { BIOMES, indexOf, isWater, neighbors } from "./world.js";
export const RESOURCES = {
    grain: "Зерно",
    timber: "Древесина",
    ore: "Руда",
    fish: "Рыба"
};
export const RESOURCE_KEYS = Object.keys(RESOURCES);
export function calculateTrade({ parameters: { size }, settlements, cells, routes }) {
    const stocks = new Map();
    for (const settlement of settlements){
        const biome = cells[indexOf(settlement, size)].biome;
        const vicinity = neighbors(settlement, size).map((point)=>cells[indexOf(point, size)].biome);
        const scale = Math.ceil(settlement.population / 300);
        const production = {
            grain: biome === "plain" ? 7 : biome === "coast" ? 4 : 2,
            timber: biome === "forest" ? 6 : vicinity.includes("forest") ? 3 : 0,
            ore: vicinity.some((land)=>land === "mountain" || land === "snow") ? 5 : settlement.type === "trade" ? 2 : 0,
            fish: settlement.type === "port" ? 7 : vicinity.some(isWater) ? 4 : 0
        };
        const demand = {
            grain: 4,
            timber: 2,
            ore: settlement.type === "capital" ? 3 : 1,
            fish: 2
        };
        const stock = Object.fromEntries(RESOURCE_KEYS.map((resource)=>[
                resource,
                {
                    produced: production[resource] * scale,
                    needed: demand[resource] * scale,
                    sent: 0,
                    received: 0
                }
            ]));
        stocks.set(settlement.id, stock);
    }
    const links = new Map();
    function addLink(route, fromId, toId, unitCost) {
        const key = `${fromId}:${toId}`;
        const previous = links.get(key);
        if (!previous || previous.unitCost > unitCost) links.set(key, {
            routeId: route.id,
            fromId,
            toId,
            unitCost
        });
    }
    for (const route of routes){
        if (!route.isValid || !stocks.has(route.fromId) || !stocks.has(route.toId)) continue;
        addLink(route, route.fromId, route.toId, route.totalCost);
        const first = BIOMES[cells[indexOf(route.path[0], size)].biome].cost ?? 0;
        const last = BIOMES[cells[indexOf(route.path[route.path.length - 1], size)].biome].cost ?? 0;
        addLink(route, route.toId, route.fromId, route.totalCost + first - last);
    }
    const shipments = [];
    const cheapest = [
        ...links.values()
    ].sort((a, b)=>a.unitCost - b.unitCost || (a.fromId === b.fromId ? a.toId.localeCompare(b.toId, "en") : a.fromId.localeCompare(b.fromId, "en")));
    for (const link of cheapest){
        for (const resource of RESOURCE_KEYS){
            const origin = stocks.get(link.fromId)[resource];
            const destination = stocks.get(link.toId)[resource];
            const surplus = origin.produced - origin.needed - origin.sent;
            const deficit = destination.needed - destination.produced - destination.received;
            const quantity = Math.min(surplus, deficit);
            if (quantity <= 0) continue;
            origin.sent += quantity;
            destination.received += quantity;
            shipments.push({
                ...link,
                resource,
                quantity
            });
        }
    }
    return {
        stocks,
        shipments
    };
}
