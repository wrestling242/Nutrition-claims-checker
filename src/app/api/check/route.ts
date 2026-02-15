import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limiter';
import { normalizeNutrients, ProductContext, NutrientInputs } from '@/lib/normalization';
import { evaluateClaims } from '@/lib/evaluator';

export async function POST(req: NextRequest) {
    const ip = req.headers.get('x-forwarded-for') || 'anonymous';
    const rl = rateLimit(ip);

    if (!rl.success) {
        return NextResponse.json(
            { error: 'Too Many Requests', request_id: Math.random().toString(36).substring(7) },
            {
                status: 429,
                headers: {
                    'Retry-After': rl.reset.toString()
                }
            }
        );
    }

    try {
        const body = await req.json();
        const { product_context, nutrient_inputs, basis } = body;

        if (!product_context?.serving_size_g || product_context.serving_size_g <= 0) {
            return NextResponse.json(
                { error: 'serving_size_g is required and must be greater than zero' },
                { status: 400 }
            );
        }

        const normalized = normalizeNutrients(
            nutrient_inputs as NutrientInputs,
            basis as 'per_100g' | 'per_serving',
            product_context as ProductContext
        );

        const results = evaluateClaims(normalized);

        return NextResponse.json({
            results,
            normalized,
            request_id: Math.random().toString(36).substring(7)
        });
    } catch (error) {
        console.error('API Error:', error);
        return NextResponse.json(
            { error: 'Internal Server Error', request_id: Math.random().toString(36).substring(7) },
            { status: 500 }
        );
    }
}
