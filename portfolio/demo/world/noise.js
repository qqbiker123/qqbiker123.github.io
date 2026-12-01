export function seededRandom(seed) {
    let state = 2166136261;
    for(let i = 0; i < seed.length; i++){
        state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
    }
    return ()=>{
        state = state + 0x6d2b79f5 | 0;
        let value = Math.imul(state ^ state >>> 15, state | 1);
        value ^= value + Math.imul(value ^ value >>> 7, value | 61);
        return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
}
export function noise(random, frequency) {
    const stride = frequency + 1;
    const grid = Array.from({
        length: stride * stride
    }, random);
    const smooth = (t)=>t * t * (3 - 2 * t);
    const lerp = (a, b, t)=>a + (b - a) * t;
    return (x, y)=>{
        const gx = Math.min(frequency - 1, Math.floor(x * frequency));
        const gy = Math.min(frequency - 1, Math.floor(y * frequency));
        const u = smooth(x * frequency - gx);
        const v = smooth(y * frequency - gy);
        const i = gy * stride + gx;
        return lerp(lerp(grid[i], grid[i + 1], u), lerp(grid[i + stride], grid[i + stride + 1], u), v);
    };
}
