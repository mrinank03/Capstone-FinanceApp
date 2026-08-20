// TEMPORARY — debug aid for map/layout work. Delete this file, MouseCoordsProbe
// and CoordReadout together when the layout is settled.
//
// Same pattern as playerPosition: a plain mutable singleton rather than React
// state, so tracking the pointer every frame costs no re-renders.
export const mouseCoords = {
    /** World position where the pointer ray meets the ground plane. */
    x: 0,
    z: 0,
    /** Grid tile under the pointer. */
    col: 0,
    row: 0,
    /** False when the pointer is off the canvas or aimed at the sky. */
    over: false,
};
