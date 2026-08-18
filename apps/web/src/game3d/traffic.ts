/**
 * Road lane geometry for the wandering agents (pedestrians + driving cars).
 *
 * Agents pass through one another rather than reserving tiles. There used to be a
 * lane-occupancy map here that made them queue, but it deadlocked: claims were
 * taken in a useRef initialiser during render while the matching release ran in
 * an effect cleanup, and StrictMode's mount/unmount/remount cycle left that state
 * drifting out of step, so agents ended up waiting on tiles nobody was really in.
 * Overlapping traffic is a far cheaper problem than a frozen city, and with the
 * two directions offset onto opposite sides of the road it is rarely visible.
 *
 * The player was never part of this and still is not — they walk through crowds
 * and traffic freely.
 */

/**
 * Lateral offsets, in world units, of the lanes across a road tile: one per
 * direction of travel. A car is 0.675 wide once scaled against people, so two
 * abreast would not fit inside a one-tile road.
 */
export const LANE_OFFSETS = [-0.22, 0.22];

/**
 * Which lane an agent travelling `dir` sits in. Positive headings (+x / +z) keep
 * to one side of the road and negative to the other, so oncoming traffic passes
 * on opposite sides the way real traffic does.
 */
export function laneFor(dir: [number, number]): number {
    return dir[0] > 0 || dir[1] > 0 ? 1 : 0;
}
