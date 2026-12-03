import { useEffect, useState } from 'react';
import { onHudFrame } from './hudLoop';

// Which camera rig is active. Plain mutable singleton — same reasoning as
// playerPosition.ts. FollowCamera reads this every frame inside its render
// loop, so pushing the toggle through React/zustand state would force a
// re-render for a value that changes only on a keypress, not buy anything
// for the 60x-a-second read.
//
//   'fixed'     — 1: the original locked-angle rig, never rotates.
//   'chase'     — 2: rotates to stay behind the player/vehicle's own facing,
//                 but no manual look — the "previous version" of the chase
//                 cam, kept once free-look (below) turned out to feel too
//                 hands-off-able for some tastes and mode 3 was added instead
//                 of replacing this outright.
//   'chaseFree' — 3: GTA5-style pointer-locked mouse-look. The browser shows
//                 its own "press esc to show your cursor" banner for this and a
//                 page cannot hide it; the imitations without pointer lock all
//                 stopped at the window edge, which was worse. The view stays
//                 where you put it, on foot and standing still; only a moving
//                 vehicle eases it back, once the mouse goes quiet. See
//                 CityCanvas.tsx for both.
//   'photo'     — 4: a fixed wide aerial of the whole island for screenshots.
//                 Ignores the player, pushes the fog and far plane out, widens
//                 the sun's shadow box to the whole city, and hides the HUD.
export type CameraMode = 'fixed' | 'chase' | 'chaseFree' | 'photo';
// `cursor` is true once Escape has freed the mouse in mode 3. Browsers do not
// count Escape as a user gesture, so it cannot re-lock: a click on the city does.
export const cameraModeState: { mode: CameraMode; cursor: boolean } = { mode: 'fixed', cursor: false };

/** React-side view of photo mode, for the HUD to hide itself. Polled, like CameraModeHint. */
export function usePhotoMode(): boolean {
    const [photo, setPhoto] = useState(cameraModeState.mode === 'photo');
    useEffect(() => onHudFrame(() => setPhoto(cameraModeState.mode === 'photo')), []);
    return photo;
}
