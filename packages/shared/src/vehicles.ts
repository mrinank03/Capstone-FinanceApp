/**
 * The car dealership: the catalogue and the dealer's finance terms.
 *
 * Prices are in coins (x100), so $5,000 is 500000. The speed boost raises the
 * player's top driving speed while that car is equipped.
 *
 * The web client cannot import this package (see CLAUDE.md), so it receives the
 * catalogue from GET /api/dealership. Its 3D looks (paint and body style) live
 * in apps/web/src/game3d/cosmetics.ts, keyed by the same ids.
 */

export interface DealerCar {
    id: string;
    name: string;
    /** Price in coins. */
    price: number;
    /** Top-speed boost while driving it: 0.15 = +15%. */
    speedBoost: number;
    description: string;
}

export const DEALER_CARS: DealerCar[] = [
    { id: 'white-compact', name: 'White Compact Car', price: 500_000, speedBoost: 0.15, description: 'Small, frugal and easy to park.' },
    { id: 'red-hatchback', name: 'Red Hatchback', price: 750_000, speedBoost: 0.2, description: 'A practical runabout with a bit of zip.' },
    { id: 'blue-sedan', name: 'Blue Sedan', price: 1_100_000, speedBoost: 0.25, description: 'The comfortable everyday family car.' },
    { id: 'black-muscle', name: 'Black Muscle Car', price: 1_600_000, speedBoost: 0.35, description: 'Big engine, bigger noise.' },
    { id: 'silver-coupe', name: 'Silver Sports Coupe', price: 2_200_000, speedBoost: 0.4, description: 'Two doors, low roof, quick.' },
    { id: 'red-suv', name: 'Red SUV', price: 2_800_000, speedBoost: 0.45, description: 'Tall, roomy and ready for anything.' },
    { id: 'black-luxury', name: 'Black Luxury Sedan', price: 3_800_000, speedBoost: 0.5, description: 'Quiet, smooth and very expensive to run.' },
    { id: 'green-sports', name: 'Green Sports Car', price: 5_000_000, speedBoost: 0.6, description: 'Built to corner, not to carry shopping.' },
    { id: 'white-convertible', name: 'White Convertible', price: 6_500_000, speedBoost: 0.65, description: 'Roof down, sun out.' },
    { id: 'black-limo', name: 'Black Limousine', price: 8_500_000, speedBoost: 0.7, description: 'Arrive like a CEO.' },
    { id: 'yellow-supercar', name: 'Yellow Supercar', price: 12_000_000, speedBoost: 0.8, description: 'Turns every head on the street.' },
    { id: 'gold-hypercar', name: 'Gold Hypercar', price: 18_000_000, speedBoost: 0.9, description: 'The fastest thing in the city.' },
];

export const DEALER_CAR_BY_ID: Record<string, DealerCar> = Object.fromEntries(DEALER_CARS.map((c) => [c.id, c]));

/**
 * Dealer financing, modelled on a typical new-car loan:
 *  - at least 10% down (lenders rarely fund more than 90% of a car's price);
 *  - fixed APR that rises with the term, because a longer loan is riskier for
 *    the lender and the car is worth less by the end of it (about 6-9%,
 *    in line with real new-car loan rates);
 *  - the bank's usual affordability rule: all EMIs together must stay within
 *    MAX_EMI_TO_INCOME_RATIO of monthly income.
 */
export const CAR_FINANCE = {
    productId: 'CAR_FINANCE',
    minDownPaymentRatio: 0.1,
    terms: [
        { months: 12, apr: 0.059 },
        { months: 24, apr: 0.064 },
        { months: 36, apr: 0.069 },
        { months: 48, apr: 0.074 },
        { months: 60, apr: 0.079 },
        { months: 72, apr: 0.089 },
    ],
} as const;

export function carFinanceTerm(months: number) {
    return CAR_FINANCE.terms.find((t) => t.months === months);
}
