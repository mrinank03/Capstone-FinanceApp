// TEMPORARY — debug aid. See mouseCoords.ts.
//
// Lives inside the Canvas because it needs the camera. Each frame it intersects
// the pointer ray with the ground plane and publishes the result; the on-screen
// readout is plain DOM outside the canvas, so nothing here renders anything.

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { worldToGrid } from './config';
import { mouseCoords } from './mouseCoords';

export default function MouseCoordsProbe() {
    const { camera, raycaster, pointer, gl } = useThree();

    // y = 0 is the ground everything else is placed on.
    const ground = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
    const hit = useMemo(() => new THREE.Vector3(), []);

    // R3F's `pointer` keeps its last value when the cursor leaves the canvas,
    // which would leave the readout showing a stale position.
    useEffect(() => {
        const el = gl.domElement;
        const enter = () => { mouseCoords.over = true; };
        const leave = () => { mouseCoords.over = false; };
        el.addEventListener('pointerenter', enter);
        el.addEventListener('pointerleave', leave);
        return () => {
            el.removeEventListener('pointerenter', enter);
            el.removeEventListener('pointerleave', leave);
        };
    }, [gl]);

    useFrame(() => {
        if (!mouseCoords.over) return;
        raycaster.setFromCamera(pointer, camera);

        // Aiming above the horizon gives no intersection at all.
        if (!raycaster.ray.intersectPlane(ground, hit)) {
            mouseCoords.over = false;
            return;
        }

        mouseCoords.x = hit.x;
        mouseCoords.z = hit.z;
        const [col, row] = worldToGrid(hit.x, hit.z);
        mouseCoords.col = col;
        mouseCoords.row = row;
    });

    return null;
}
