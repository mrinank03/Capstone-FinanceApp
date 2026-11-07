// Lightweight module singleton holding the player's current world position and
// facing. PlayerCharacter writes it every frame; Building3D reads the position
// (in its own frame loop) to decide whether to expand its label as the player
// walks near, and CityCanvas's chase camera reads `rot` to stay behind
// whichever way the player/vehicle is currently facing.
// Plain mutable object — intentionally NOT React state to avoid per-frame renders.
// `y` is only the walk bob (the player never leaves the ground); JobWorld adds
// it to the hand height so the dog's lead stays in the player's hand.
export const playerPosition = { x: 0, y: 0, z: 0, rot: 0 };
