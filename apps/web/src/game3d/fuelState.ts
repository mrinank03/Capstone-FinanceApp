// Fuel level for the equipped vehicle. Plain mutable singleton, not React or
// zustand state — same reasoning as playerPosition.ts: PlayerCharacter writes
// this every frame the player is driving, and a value that changes that often
// forcing a re-render would cost more than the gauge is worth. The HUD gauge
// (FuelGauge.tsx) polls it on a rAF loop and writes straight into the DOM,
// the same way the old FPS monitor did.
export const FUEL_MAX = 100;

/** Fuel spent per world unit driven. At DRIVE_SPEED (15.6 u/s, see
 *  PlayerCharacter.tsx) a full tank is ~130s of continuous driving — long
 *  enough that a refuel is an occasional errand, not a constant nag. */
export const FUEL_PER_UNIT = 0.05;

/** Below this, the vehicle is running on fumes: DRIVE_SPEED is cut rather
 *  than stopped dead, so the player can always limp back to the pump instead
 *  of getting stranded out of reach of it. */
export const EMPTY_SPEED_FACTOR = 0.15;

export const fuelState = { fuel: FUEL_MAX };

export function depleteFuel(distance: number) {
    fuelState.fuel = Math.max(0, fuelState.fuel - distance * FUEL_PER_UNIT);
}

export function refillFuel() {
    fuelState.fuel = FUEL_MAX;
}
