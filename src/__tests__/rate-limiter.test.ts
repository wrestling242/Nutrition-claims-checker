import { rateLimit } from '../lib/rate-limiter';

describe('Rate Limiter', () => {
    it('allows requests within capacity', () => {
        const ip = 'test-ip-1';
        for (let i = 0; i < 5; i++) {
            const result = rateLimit(ip);
            expect(result.success).toBe(true);
        }
    });

    it('blocks requests exceeding capacity', () => {
        const ip = 'test-ip-2';
        // Capacity is 10
        for (let i = 0; i < 10; i++) {
            rateLimit(ip);
        }
        const result = rateLimit(ip);
        expect(result.success).toBe(false);
        expect(result.remaining).toBe(0);
    });
});
