import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limiter';

export async function GET(req: NextRequest) {
    const ip = req.headers.get('x-forwarded-for') || 'anonymous';
    const rl = rateLimit(ip);

    if (!rl.success) {
        return NextResponse.json(
            { error: 'Too Many Requests' },
            {
                status: 429,
                headers: {
                    'Retry-After': rl.reset.toString()
                }
            }
        );
    }

    return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() });
}
