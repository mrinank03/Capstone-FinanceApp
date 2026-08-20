/**
 * Lane geometry for the wandering agents (pedestrians + driving cars).
 *
 * Agents pass through one another rather than reserving tiles. There used to be a
 * lane-occupancy map here that made them queue, but it deadlocked: claims were
 * taken in a useRef initialiser during render while the matching release ran in
 * an effect cleanup, and StrictMode's mount/unmount/remount cycle left that state
 * drifting out of step, so agents ended up waiting on tiles nobody was really in.
 * A frozen city is a far worse artefact than a moment of overlap.
 *
 * What keeps the overlap out of sight is lane discipline: everything drives and
 * walks on the left of its own heading, so oncoming traffic passes on opposite
 * sides of the road the way real traffic does.
 *
 * The player was never part of this and still is not — they walk through crowds
 * and traffic freely.
 */

/**
 * Road cross-section.
 *
 * The kit's road model is 2.0 units wide even though tiles are spaced 1 unit
 * apart, so the drivable surface is twice the grid pitch — worth stating,
 * because assuming a 1-unit road makes two cars look impossible to fit when
 * there is in fact plenty of room.
 *
 * The lane layout was specified as a ratio of car width x:
 *
 *     0.2x | car (1x) | 0.4x | car (1x) | 0.2x   =  2.8x
 *
 * The carriageway has since been widened by half a unit on each side. The two
 * lanes and the 0.4x gap between them are unchanged and stay centred; the extra
 * width becomes verge, so the margins grow from 0.2x to 0.9x a side:
 *
 *     0.9x | car (1x) | 0.4x | car (1x) | 0.9x   =  4.2x
 *
 * Everything downstream — CAR_SCALE, and the human scales that follow from car
 * height — is derived from these constants rather than tuned by eye.
 */
/**
 * The kit's road model is 2.0 wide unscaled. It is stretched laterally to
 * ROAD_WIDTH by Road3D — see ROAD_LATERAL_SCALE — giving half a unit of extra
 * carriageway on each side of every road.
 */
export const ROAD_MODEL_RAW_WIDTH = 2.0;
export const ROAD_WIDTH = 3.0;

/** How much Road3D stretches each road tile across its direction of travel. */
export const ROAD_LATERAL_SCALE = ROAD_WIDTH / ROAD_MODEL_RAW_WIDTH;

/**
 * Car width.
 *
 * Pinned to the value the 2.8x cross-section gave on the original 2.0 road,
 * rather than re-derived from the widened one. Re-deriving would have grown
 * every car — and every person, since people are specified to stand as tall as
 * a car — by half again, which is not what widening a road is usually for. The
 * extra width goes to the verges instead; see the margins below.
 */
export const CAR_WIDTH = ROAD_MODEL_RAW_WIDTH / 2.8;

/**
 * Distance from the centre line to a lane centre.
 *
 * The lane centre sits 0.2x (margin) + 0.5x (half a car) = 0.7x in from the
 * kerb, which is 0.7x out from the middle of the road.
 */
export const LANE_HALF_WIDTH = CAR_WIDTH * 0.7;

/**
 * The ring road is a dual carriageway: two lanes each way.
 *
 *   0.2x | car | 0.4x | car | 0.4x | car | 0.4x | car | 0.2x  =  5.6x
 *
 * Same margins and separations as a city street, with an extra lane either side,
 * which works out at exactly 4 units.
 */
export const RING_ROAD_WIDTH = CAR_WIDTH * 5.6;
export const RING_LATERAL_SCALE = RING_ROAD_WIDTH / ROAD_MODEL_RAW_WIDTH;

/** Lane centres on the ring, measured out from the middle of the road. */
export const RING_LANE_INNER = CAR_WIDTH * 0.7;
export const RING_LANE_OUTER = CAR_WIDTH * 2.1;

/**
 * Model dimensions, measured from the GLBs and from the procedural bodies
 * rather than guessed. Every scale below is derived from these, so the city
 * keeps its proportions when any one of them is retuned.
 */
export const CAR_MODEL_RAW_WIDTH = 2.0;    // roads/cars kit, unscaled
export const CAR_MODEL_RAW_HEIGHT = 2.15;  // sedan/van/truck; suv 2.10, taxi 2.35
export const NPC_BODY_RAW_HEIGHT = 1.13;   // NPCBody in NPCs.tsx, feet to hair
export const AVATAR_RAW_HEIGHT = 1.32;     // AvatarModel, feet to crown

/** Car scale that satisfies the road cross-section above. */
export const CAR_SCALE = CAR_WIDTH / CAR_MODEL_RAW_WIDTH;

/** Car height that falls out of it. */
export const CAR_HEIGHT = CAR_MODEL_RAW_HEIGHT * CAR_SCALE;

/**
 * People stand exactly as tall as a car.
 *
 * The two bodies are different heights unscaled — the player's avatar is 1.32
 * and a crowd NPC is 1.13 — so a single shared scale would leave the player a
 * head above everyone else. Each gets the scale that lands it on CAR_HEIGHT.
 */
export const NPC_SCALE = CAR_HEIGHT / NPC_BODY_RAW_HEIGHT;
export const PLAYER_SCALE = CAR_HEIGHT / AVATAR_RAW_HEIGHT;

export const PEDESTRIAN_HALF_WIDTH = ROAD_WIDTH / 2 - 0.15;

/**
 * Lateral offset that puts an agent on the left of its own heading.
 *
 * With +y up, the left of a heading (dx, dz) is (dz, -dx) — the cross product of
 * up and forward. Because that rotates with the heading, the *sign stays
 * constant*: opposing directions are pushed to genuinely opposite sides.
 *
 * The previous version applied a per-direction lane index on top of a
 * perpendicular that already flipped with the heading, so the two flips
 * cancelled and every pair of opposing agents was placed on precisely the same
 * side of the road. Head-on traffic overlapped every single time, which is the
 * exact opposite of what the lane offsets were there to achieve.
 */
export function leftOffset(
    dir: [number, number],
    halfWidth: number = LANE_HALF_WIDTH
): [number, number] {
    return [dir[1] * halfWidth, -dir[0] * halfWidth];
}

/**
 * Legacy two-lane table, kept because the compass and mini-map still import it.
 * New code should use `leftOffset`, which cannot be applied inconsistently.
 */
export const LANE_OFFSETS = [-LANE_HALF_WIDTH, LANE_HALF_WIDTH];

/** Which side of the centre line a heading belongs on. */
export function laneFor(dir: [number, number]): number {
    return dir[0] > 0 || dir[1] > 0 ? 1 : 0;
}
