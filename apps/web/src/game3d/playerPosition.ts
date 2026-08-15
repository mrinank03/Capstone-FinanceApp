// Lightweight module singleton holding the player's current world position.
// PlayerCharacter writes it every frame; Building3D reads it (in its own frame
// loop) to decide whether to expand its label as the player walks near.
// Plain mutable object — intentionally NOT React state to avoid per-frame renders.
export const playerPosition = { x: 0, z: 0 };
