// Screen-space bearings for the interactive buildings, published by the 3D scene
// and consumed by the HUD compass.
//
// Projecting world -> screen needs the live camera, which only exists inside the
// R3F <Canvas>. The compass, though, is plain DOM sitting above the canvas. So a
// component inside the scene (BuildingMarkerTracker) writes here every frame and
// the HUD reads it — the same plain-mutable-singleton trick playerPosition uses,
// deliberately not React state so a 60fps update doesn't re-render the tree.

export interface BuildingMarker {
    id: string;
    name: string;
    color: string;
    minLevel: number;
    /** Horizontal screen position of the building, 0 (left edge) .. 1 (right edge). */
    screenX: number;
    /** True while the building is within the camera frustum. */
    onScreen: boolean;
    /** Angle in radians from the player to the building, for the pointer arrow. */
    bearing: number;
    /** World-space distance from the player, in metres/units. */
    distance: number;
}

export const buildingMarkers: { list: BuildingMarker[] } = { list: [] };
