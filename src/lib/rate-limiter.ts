interface RateLimitStore {
    [ip: string]: {
        tokens: number;
        lastRefill: number;
    };
}

const store: RateLimitStore = {};

const CAPACITY = 10; // Max 10 requests
const REFILL_RATE = 1; // 1 request per second

export function rateLimit(ip: string): { success: boolean; limit: number; remaining: number; reset: number } {
    const now = Date.now();
    const entry = store[ip] || { tokens: CAPACITY, lastRefill: now };

    // Refill tokens
    const elapsed = (now - entry.lastRefill) / 1000;
    entry.tokens = Math.min(CAPACITY, entry.tokens + elapsed * REFILL_RATE);
    entry.lastRefill = now;

    if (entry.tokens >= 1) {
        entry.tokens -= 1;
        store[ip] = entry;
        return {
            success: true,
            limit: CAPACITY,
            remaining: Math.floor(entry.tokens),
            reset: Math.ceil((CAPACITY - entry.tokens) / REFILL_RATE),
        };
    }

    store[ip] = entry;
    return {
        success: false,
        limit: CAPACITY,
        remaining: 0,
        reset: Math.ceil((1 - entry.tokens) / REFILL_RATE),
    };
}
