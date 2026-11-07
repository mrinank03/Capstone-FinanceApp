import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { playerPosition } from './playerPosition';

// A crowd of blocky people as one InstancedMesh per colour slot, rather than
// eight meshes a person. A slot is every body part sharing a colour (shirt =
// torso + arms), so a person keeps their own colours and a crowd of any size
// costs one draw call per slot. All slots share a single instance-matrix buffer,
// which is what lets the parts of one body move as one.

/** Box size, then position within the body. */
export type BodyPart = [size: [number, number, number], position: [number, number, number]];

export function mergeParts(parts: BodyPart[]): THREE.BufferGeometry {
    return mergeGeometries(parts.map(([[w, h, d], [x, y, z]]) =>
        new THREE.BoxGeometry(w, h, d).translate(x, y, z)));
}

export interface CrowdSlot {
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    /** One colour per person. Omit for a part everyone shares, like eyes. */
    colors?: string[];
    castShadow?: boolean;
}

/** Writes person `i` into `dummy` for this frame. */
export type PlacePerson = (i: number, dummy: THREE.Object3D, t: number, dt: number) => void;

// People are small, so past this they are a few pixels of fog. Walkers keep
// walking while hidden; only the drawing stops.
const DRAW_RADIUS = 45;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const _dummy = new THREE.Object3D();

export default function Crowd({ count, slots, place }: { count: number; slots: CrowdSlot[]; place: PlacePerson }) {
    const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
    const matrices = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(count * 16), 16), [count]);
    const hidden = useMemo(() => new Array<boolean>(count).fill(false), [count]);

    useLayoutEffect(() => {
        const color = new THREE.Color();
        slots.forEach((slot, s) => {
            const mesh = meshes.current[s];
            if (!mesh) return;
            mesh.instanceMatrix = matrices;
            slot.colors?.forEach((c, i) => mesh.setColorAt(i, color.set(c)));
        });
    }, [slots, matrices]);

    useFrame(({ clock }, dt) => {
        const t = clock.getElapsedTime();
        let dirty = false;
        for (let i = 0; i < count; i++) {
            place(i, _dummy, t, dt);
            const dx = _dummy.position.x - playerPosition.x;
            const dz = _dummy.position.z - playerPosition.z;
            const far = dx * dx + dz * dz > DRAW_RADIUS * DRAW_RADIUS;
            if (far && hidden[i]) continue;
            hidden[i] = far;
            if (far) {
                HIDDEN.toArray(matrices.array, i * 16);
            } else {
                _dummy.updateMatrix();
                _dummy.matrix.toArray(matrices.array, i * 16);
            }
            dirty = true;
        }
        if (dirty) matrices.needsUpdate = true;
    });

    // frustumCulled off: three computes an instanced bounding sphere once, and
    // these people move.
    return (
        <group>
            {slots.map((slot, s) => (
                <instancedMesh
                    key={s}
                    ref={(m) => { meshes.current[s] = m; }}
                    args={[slot.geometry, slot.material, count]}
                    castShadow={slot.castShadow}
                    frustumCulled={false}
                    dispose={null}
                />
            ))}
        </group>
    );
}
