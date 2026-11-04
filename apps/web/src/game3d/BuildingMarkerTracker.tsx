// Publishes screen-space bearings for the interactive buildings each frame.
// Lives inside the R3F <Canvas> because it needs the live camera; the HUD
// compass reads the results out of the buildingMarkers singleton.

import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BUILDING_CONFIG, plotFor } from './config';
import { playerPosition } from './playerPosition';
import { buildingMarkers, BuildingMarker } from './buildingMarkers';

const INTERACTIVE = BUILDING_CONFIG.filter((b) => b.type === 'interactive');

// Precompute world positions — buildings never move.
const TARGETS = INTERACTIVE.map((b) => {
    // Buildings stand at the centre of their plot rather than of their tile, so
    // the marker has to use the same anchor or the compass points half a unit
    // off every landmark.
    const { cx: x, cz: z } = plotFor(b.col, b.row);
    return {
        id: b.id,
        name: b.name,
        color: b.color,
        minLevel: b.minLevel ?? 1,
        x,
        z,
    };
});

const _v = new THREE.Vector3();

export default function BuildingMarkerTracker() {
    useFrame(({ camera }) => {
        const out: BuildingMarker[] = [];

        for (const t of TARGETS) {
            // Project the building to normalised device coordinates. Aim a little
            // above ground so the marker tracks the building's mass rather than
            // the pavement in front of it.
            _v.set(t.x, 1.5, t.z);
            _v.project(camera);

            // NDC z > 1 means the point is behind the camera; three.js mirrors x/y
            // in that case, so the raw value would point the arrow backwards.
            const behind = _v.z > 1;
            const ndcX = behind ? -_v.x : _v.x;

            const screenX = (ndcX + 1) / 2;
            const onScreen = !behind && ndcX >= -1 && ndcX <= 1 && _v.y >= -1 && _v.y <= 1;

            const dx = t.x - playerPosition.x;
            const dz = t.z - playerPosition.z;

            out.push({
                id: t.id,
                name: t.name,
                color: t.color,
                minLevel: t.minLevel,
                screenX: Math.min(1, Math.max(0, screenX)),
                onScreen,
                // Screen-space bearing: atan2 over the world delta, rotated so 0
                // points up the screen (the camera looks down -Z with no yaw).
                bearing: Math.atan2(dx, -dz),
                distance: Math.hypot(dx, dz),
            });
        }

        buildingMarkers.list = out;
    });

    return null;
}
