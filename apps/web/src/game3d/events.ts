// Custom event names to match the old Phaser setup
export const GAME_EVENTS = {
    BUILDING_CLICKED: 'fincraft:building_clicked',
    BUILDING_HOVER: 'fincraft:building_hover',
    BUILDING_OUT: 'fincraft:building_out',
    FOCUS_BUILDING: 'fincraft:focus_building',
    GAME_STATE_UPDATE: 'fincraft:game_state_update',
};

// Event detail types
export interface BuildingClickedDetail {
    buildingId: string;
    buildingType: string;
    mechanic?: string;
}

export interface BuildingHoverDetail {
    buildingId: string;
    name: string;
    x: number;
    y: number;
}

// Helper to listen to events
export function listenGameEvent<T>(eventName: string, callback: (detail: T) => void) {
    const handler = (e: Event) => {
        const customEvent = e as CustomEvent<T>;
        callback(customEvent.detail);
    };
    window.addEventListener(eventName, handler);
    return () => window.removeEventListener(eventName, handler);
}

// Helper to dispatch events
export function dispatchGameEvent<T>(eventName: string, detail: T) {
    const event = new CustomEvent(eventName, { detail });
    window.dispatchEvent(event);
}

export interface GameStateUpdateDetail {
    level?: number;
    cash?: number;
    xp?: number;
    hearts?: number;
    netWorth?: number;
    monthlyIncome?: number;
    activeDays?: number;
    quizStreak?: number;
    unlockedBuildings?: string[];
}
