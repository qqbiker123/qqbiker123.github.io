import { indexOf } from "./world.js";
export const MAX_YEAR = 1000;
export const MAX_POPULATION = 1_000_000_000;
export const COEFFICIENTS = {
    base: {
        label: "Базовый рост",
        min: -10,
        max: 15
    },
    terrain: {
        label: "Влияние местности",
        min: 0,
        max: 10
    },
    roads: {
        label: "Влияние дорог",
        min: 0,
        max: 10
    }
};
export function newSimulation() {
    return {
        year: 0,
        coefficients: {
            base: 2,
            terrain: 3,
            roads: 4
        },
        history: []
    };
}
export function runYear(state, coefficients) {
    const { simulation, settlements, routes, cells, parameters } = state;
    const connections = connectedNeighbors(routes);
    const evolved = settlements.map((settlement)=>{
        const biome = cells[indexOf(settlement, parameters.size)].biome;
        const fertility = biome === "plain" ? 1 : biome === "coast" ? 0.72 : 0.42;
        const access = Math.min(1, (connections.get(settlement.id)?.size ?? 0) / 3);
        const growth = (coefficients.base + fertility * coefficients.terrain + access * coefficients.roads) / 100;
        const population = Math.max(0, Math.min(MAX_POPULATION, Math.round(settlement.population * (1 + growth))));
        return {
            ...settlement,
            population
        };
    });
    const year = simulation.year + 1;
    const history = simulation.history.length ? simulation.history : [
        frame(0, settlements)
    ];
    return {
        settlements: evolved,
        simulation: {
            year,
            coefficients,
            history: [
                ...history,
                frame(year, evolved)
            ]
        }
    };
}
function frame(year, settlements) {
    return {
        year,
        populations: settlements.map(({ id, population })=>[
                id,
                population
            ])
    };
}
function connectedNeighbors(routes) {
    const links = new Map();
    for (const route of routes){
        if (!route.isValid) continue;
        const { fromId, toId } = route;
        if (!links.has(fromId)) links.set(fromId, new Set());
        if (!links.has(toId)) links.set(toId, new Set());
        links.get(fromId).add(toId);
        links.get(toId).add(fromId);
    }
    return links;
}
