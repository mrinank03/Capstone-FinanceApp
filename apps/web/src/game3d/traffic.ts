// Shared tile occupancy for the wandering agents (pedestrians + driving cars).
//
// Every agent reserves the tile it is walking into, so two of them never share a
// cell and therefore never pass through each other. The player is deliberately
// NOT part of this: they walk through crowds and traffic freely, which keeps the
// city feeling busy without ever trapping the person actually playing.
//
// A plain Map keyed by "col,row" is enough — there are ~21 agents, so the cost
// of an exact check is far below the cost of any spatial index.

type AgentId = string;

const occupied = new Map<string, AgentId>();

const key = (col: number, row: number) => `${col},${row}`;

/** Is this tile taken by an agent other than `self`? */
export function isTileTaken(col: number, row: number, self: AgentId): boolean {
    const holder = occupied.get(key(col, row));
    return holder !== undefined && holder !== self;
}

/**
 * Try to reserve a tile. Returns false when another agent already holds it, in
 * which case the caller should stay put this step.
 */
export function claimTile(col: number, row: number, self: AgentId): boolean {
    const k = key(col, row);
    const holder = occupied.get(k);
    if (holder !== undefined && holder !== self) return false;
    occupied.set(k, self);
    return true;
}

/** Give up a tile previously claimed by `self`. */
export function releaseTile(col: number, row: number, self: AgentId): void {
    const k = key(col, row);
    if (occupied.get(k) === self) occupied.delete(k);
}

/** Drop every reservation held by an agent (used on unmount). */
export function releaseAll(self: AgentId): void {
    for (const [k, holder] of occupied) {
        if (holder === self) occupied.delete(k);
    }
}
