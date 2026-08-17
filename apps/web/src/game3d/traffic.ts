// Shared road model for the wandering agents (pedestrians + driving cars).
//
// Two things live here: lane occupancy, and the traffic-light cycle.
//
// LANES
// Roads stay one tile wide on the grid — widening them would leave only 3-4
// tiles per block for buildings and wreck the city layout. Instead each road
// tile carries four lanes as lateral offsets across its width: two per travel
// direction. Occupancy is keyed by (tile, lane), so oncoming traffic never
// contends for the same slot and head-on deadlock is impossible by construction.
//
// The player is deliberately absent from all of this. They pass through crowds
// and traffic freely, which keeps the city busy without ever boxing them in.

import { AVENUE_COLS, STREET_ROWS } from './config';

// ---------------------------------------------------------------------------
// Lanes
// ---------------------------------------------------------------------------

// Lateral offsets, in world units, of the lanes across a road tile. Two lanes,
// one per direction of travel: a car is 0.675 wide once scaled realistically
// against people, so two side by side would not fit inside a one-tile road.
export const LANE_OFFSETS = [-0.22, 0.22];

/**
 * Which lanes an agent may use for a given heading. Positive headings (+x / +z)
 * keep to one side of the road, negative to the other — so the two directions
 * never share a lane, and oncoming traffic can never deadlock head-on.
 */
export function lanesFor(dir: [number, number]): number[] {
    const positive = dir[0] > 0 || dir[1] > 0;
    return positive ? [1] : [0];
}

type AgentId = string;

const occupied = new Map<string, AgentId>();

const key = (col: number, row: number, lane: number) => `${col},${row},${lane}`;

/**
 * Try to reserve a specific lane of a tile. Returns false when another agent
 * holds it, in which case the caller should try another lane or wait.
 */
export function claimLane(col: number, row: number, lane: number, self: AgentId): boolean {
    const k = key(col, row, lane);
    const holder = occupied.get(k);
    if (holder !== undefined && holder !== self) return false;
    occupied.set(k, self);
    return true;
}

export function releaseLane(col: number, row: number, lane: number, self: AgentId): void {
    const k = key(col, row, lane);
    if (occupied.get(k) === self) occupied.delete(k);
}

/** Drop every reservation held by an agent (used on unmount). */
export function releaseAll(self: AgentId): void {
    for (const [k, holder] of occupied) {
        if (holder === self) occupied.delete(k);
    }
}

// ---------------------------------------------------------------------------
// Traffic lights
// ---------------------------------------------------------------------------

/** Seconds each axis holds green before the signal flips. */
export const LIGHT_PERIOD = 5;

const AVENUE_SET = new Set(AVENUE_COLS);
const STREET_SET = new Set(STREET_ROWS);

/** Every avenue x street crossing is a signalled junction. */
export function isIntersection(col: number, row: number): boolean {
    return AVENUE_SET.has(col) && STREET_SET.has(row);
}

/**
 * Which axis currently has green, derived from the shared clock so every
 * junction in the city flips in step: 'v' lets north/south traffic through,
 * 'h' lets east/west through.
 */
export function greenAxis(elapsed: number): 'v' | 'h' {
    return Math.floor(elapsed / LIGHT_PERIOD) % 2 === 0 ? 'v' : 'h';
}

/**
 * May an agent travelling `dir` enter the junction at (col, row) right now?
 * Non-junction tiles are always open; at a junction the heading has to match
 * the axis currently showing green.
 */
export function canEnter(col: number, row: number, dir: [number, number], elapsed: number): boolean {
    if (!isIntersection(col, row)) return true;
    const movingVertically = dir[1] !== 0;
    return greenAxis(elapsed) === (movingVertically ? 'v' : 'h');
}
