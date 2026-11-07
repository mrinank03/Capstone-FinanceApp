import { useMemo } from 'react';
import { Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import { PALM_CONFIG } from './config';
import Frozen from './Frozen';

/**
 * Palm trees on the beach-side grass outside the ring road (see PALM_CONFIG
 * in config.ts for where they're allowed to spawn).
 *
 * Built from primitives, not a kit model — there is no palm in the kit, and
 * this is the same approach the (now-removed) forest used for its trees: two
 * instanced meshes, trunk and fronds, rather than a GLB clone per tree.
 *
 * A frond's *direction* is computed as an explicit unit vector (spread evenly
 * around the trunk, tilted down into a droop) and turned into a rotation via
 * `setFromUnitVectors` rather than composed from Euler angles by hand — that
 * guarantees the frond's local +Z axis ends up pointing exactly where it was
 * aimed, sidestepping any ambiguity in which order X/Y/Z Euler rotations are
 * meant to combine.
 */

const TRUNK_HEIGHT = 1.7;
const TRUNK_RADIUS_TOP = 0.05;
const TRUNK_RADIUS_BOTTOM = 0.09;
const TRUNK_COLOR = '#8a6a43';

const FRONDS_PER_TREE = 6;
const FROND_LENGTH = 0.85;
const FROND_WIDTH = 0.1;
const FROND_THICKNESS = 0.02;
const FROND_DROOP = -0.55; // radians below horizontal
const FROND_GREENS = ['#4c8c3f', '#579c46', '#417a38'];

const _dir = new THREE.Vector3();
const _forward = new THREE.Vector3(0, 0, 1);
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

export default function PalmTrees() {
    const palms = PALM_CONFIG;

    const frondColours = useMemo(
        () => palms.map((_, i) => new THREE.Color(FROND_GREENS[i % FROND_GREENS.length])),
        [palms],
    );

    const fronds = useMemo(() => {
        const list: { position: [number, number, number]; rotation: [number, number, number]; scale: number; color: THREE.Color }[] = [];
        for (let p = 0; p < palms.length; p++) {
            const tree = palms[p];
            const top: [number, number, number] = [tree.x, TRUNK_HEIGHT * tree.scale, tree.z];
            for (let i = 0; i < FRONDS_PER_TREE; i++) {
                const yaw = tree.rot + (i / FRONDS_PER_TREE) * Math.PI * 2;
                const pitch = FROND_DROOP + tree.lean;
                _dir.set(
                    Math.sin(yaw) * Math.cos(pitch),
                    Math.sin(pitch),
                    Math.cos(yaw) * Math.cos(pitch),
                ).normalize();
                _quat.setFromUnitVectors(_forward, _dir);
                _euler.setFromQuaternion(_quat);

                const half = (FROND_LENGTH * tree.scale) / 2;
                list.push({
                    position: [top[0] + _dir.x * half, top[1] + _dir.y * half, top[2] + _dir.z * half],
                    rotation: [_euler.x, _euler.y, _euler.z],
                    scale: tree.scale,
                    color: frondColours[p],
                });
            }
        }
        return list;
    }, [palms, frondColours]);

    if (palms.length === 0) return null;

    return (
        <Frozen>
            {/* Trunks */}
            <Instances limit={palms.length} range={palms.length} frames={2} frustumCulled={false} castShadow receiveShadow={false}>
                <cylinderGeometry args={[TRUNK_RADIUS_TOP, TRUNK_RADIUS_BOTTOM, TRUNK_HEIGHT, 6]} />
                <meshStandardMaterial color={TRUNK_COLOR} roughness={1} flatShading />
                {palms.map((t, i) => (
                    <Instance
                        key={i}
                        position={[t.x, (TRUNK_HEIGHT / 2) * t.scale, t.z]}
                        scale={[t.scale, t.scale, t.scale]}
                        rotation={[t.lean * Math.sin(t.rot), 0, t.lean * Math.cos(t.rot)]}
                    />
                ))}
            </Instances>

            {/* Fronds — a fixed fan per tree, one Instance per blade */}
            <Instances limit={fronds.length} range={fronds.length} frames={2} frustumCulled={false} castShadow={false} receiveShadow={false}>
                <boxGeometry args={[FROND_WIDTH, FROND_THICKNESS, FROND_LENGTH]} />
                <meshStandardMaterial roughness={0.9} flatShading />
                {fronds.map((f, i) => (
                    <Instance
                        key={i}
                        position={f.position}
                        rotation={f.rotation}
                        scale={[f.scale, f.scale, f.scale]}
                        color={f.color}
                    />
                ))}
            </Instances>
        </Frozen>
    );
}
