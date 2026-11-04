/**
 * The in-game phone.
 *
 * The city is where the player *does* things; the phone is where they *look* at
 * things. Keeping that split is what stops the HUD growing a new readout every
 * time a financial system is added — anything information-heavy belongs here.
 *
 * Apps appear as their level unlocks them (see LevelDefinition.unlocksPhoneApps),
 * so a Level 0 player sees three apps rather than eleven.
 */

export interface PhoneApp {
    id: string;
    name: string;
    /** Emoji icon, matching the placeholder art style used elsewhere. */
    icon: string;
    /** Accent colour for the app tile. */
    color: string;
    description: string;
    /** Finance level at which this app appears. Mirrors PHONE_APP_UNLOCKS. */
    minLevel: number;
}

export const PHONE_APPS: PhoneApp[] = [
    {
        id: 'finances',
        name: 'Finances',
        icon: '💰',
        color: '#22c55e',
        description: 'Income, expenses, cash and net worth',
        minLevel: 0,
    },
    {
        id: 'quests',
        name: 'Quests',
        icon: '🎯',
        color: '#f97316',
        description: 'Your level objectives and side quests',
        minLevel: 0,
    },
    {
        id: 'jobs',
        name: 'Gigs',
        icon: '💼',
        color: '#eab308',
        description: 'Side jobs from employers around the city',
        minLevel: 0,
    },
    {
        id: 'banking',
        name: 'Banking',
        icon: '🏦',
        color: '#3b82f6',
        description: 'Savings, deposits, loans and cards',
        minLevel: 1,
    },
    {
        id: 'news',
        name: 'News',
        icon: '📰',
        color: '#64748b',
        description: 'What is moving the market and the city',
        minLevel: 1,
    },
    {
        id: 'realestate',
        name: 'Property',
        icon: '🏘️',
        color: '#a855f7',
        description: 'What you own, what it earns, what is for sale',
        minLevel: 3,
    },
    {
        id: 'tax',
        name: 'Tax',
        icon: '🧾',
        color: '#ef4444',
        description: 'Your slabs, your bill, your effective rate',
        minLevel: 4,
    },
    {
        id: 'stocks',
        name: 'Market',
        icon: '📈',
        color: '#f59e0b',
        description: 'Prices, holdings and charts',
        minLevel: 5,
    },
    {
        id: 'advisor',
        name: 'Advisor',
        icon: '🤖',
        color: '#06b6d4',
        description: 'Feedback on the decisions you actually made',
        minLevel: 7,
    },
];

export const PHONE_APP_BY_ID: Record<string, PhoneApp> = PHONE_APPS.reduce((acc, a) => {
    acc[a.id] = a;
    return acc;
}, {} as Record<string, PhoneApp>);

export function phoneAppsFor(financeLevel: number): PhoneApp[] {
    return PHONE_APPS.filter((a) => a.minLevel <= financeLevel);
}
