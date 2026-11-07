/**
 * Player navigation helpers.
 *
 * The camera is a fixed rig that rides on the player (see CityCanvas), so moving
 * the player IS moving the view — there is no separate "focus the camera" path.
 * Everything that wants to send the user somewhere goes through here.
 */

import { BUILDING_CONFIG, nearestRoadTile } from './config';

export const TELEPORT_EVENT = 'fincraft:teleport';

/** Jump the player to the nearest walkable road tile to (col, row). */
export function goToTile(col: number, row: number): void {
    const [rc, rr] = nearestRoadTile(col, row);
    window.dispatchEvent(new CustomEvent(TELEPORT_EVENT, { detail: { col: rc, row: rr } }));
}

/** Jump the player to the road tile beside a building. Returns false if the id
 *  isn't in BUILDING_CONFIG, so callers can catch typos instead of failing mute. */
export function goToBuilding(buildingId: string): boolean {
    const building = BUILDING_CONFIG.find((b) => b.id === buildingId);
    if (!building) {
        console.warn(`[navigation] unknown building id: ${buildingId}`);
        return false;
    }
    goToTile(building.col, building.row);
    return true;
}

