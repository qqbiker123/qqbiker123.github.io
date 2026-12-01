import { noise, seededRandom } from "./noise.js";
export const THEMES = {
    biome: "Биомы",
    temperature: "Температура",
    humidity: "Влажность"
};
export function generateClimate(seed, cells, size) {
    const random = seededRandom(`climate:${seed}`);
    const thermal = noise(random, 5);
    const moist = noise(random, 7);
    const regional = noise(random, 3);
    return cells.map(({ x, y, height })=>{
        const nx = x / (size - 1);
        const ny = y / (size - 1);
        const latitude = Math.abs(ny - 0.5) * 2;
        const temperature = 35 - 23 * latitude - 25 * height + (thermal(nx, ny) - 0.5) * 15;
        const humidity = moist(nx, ny) * 0.64 + regional(nx, ny) * 0.36 + 0.14 - height * 0.24;
        return {
            temperature,
            humidity: Math.max(0, Math.min(1, humidity))
        };
    });
}
const thermalColors = [
    [
        50,
        85,
        153
    ],
    [
        111,
        183,
        193
    ],
    [
        243,
        210,
        131
    ],
    [
        187,
        67,
        51
    ]
];
const humidityColors = [
    [
        171,
        114,
        64
    ],
    [
        202,
        174,
        108
    ],
    [
        105,
        158,
        121
    ],
    [
        43,
        110,
        148
    ]
];
export function climateColor(theme, climate) {
    const normalized = theme === "temperature" ? (climate.temperature + 20) / 65 : climate.humidity;
    const colors = theme === "temperature" ? thermalColors : humidityColors;
    const position = Math.max(0, Math.min(1, normalized)) * (colors.length - 1);
    const index = Math.min(colors.length - 2, Math.floor(position));
    const mix = position - index;
    const color = colors[index].map((value, channel)=>Math.round(value + (colors[index + 1][channel] - value) * mix));
    return `rgb(${color.join(",")})`;
}
