import * as THREE from 'three';
import { BEACH_PEOPLE_CONFIG } from './config';
import { NPC_SCALE } from './traffic';
import Crowd, { CrowdSlot, mergeParts, PlacePerson } from './Crowd';

// People on the beach — same blocky body NPCs.tsx uses for the crowd, minus
// the shirt and pants: bare skin for the torso/arms, a bright swim colour for
// the legs instead. Standing only, with the same gentle idle sway
// IdleNPC (NPCs.tsx) uses, since these are just as static — nobody here is
// walking a route, they're on a towel-less patch of sand enjoying the view.

const SWIM_COLORS = ['#0ea5e9', '#f43f5e', '#facc15', '#22c55e', '#f97316', '#a855f7', '#14b8a6', '#ec4899'];
const SKINS = ['#fde4c8', '#f5c6a0', '#d1976a', '#a86a3d', '#8d5a3b', '#5f3b22'];
const HAIRS = ['#6b4226', '#1f2937', '#eab308', '#9ca3af', '#dc2626'];

function rand(seed: number): number {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

const LEGS = mergeParts([
    [[0.13, 0.32, 0.14], [-0.09, 0.2, 0]],
    [[0.13, 0.32, 0.14], [0.09, 0.2, 0]],
]);
// Bare torso, arms and a blocky head
const BODY = mergeParts([
    [[0.34, 0.4, 0.2], [0, 0.56, 0]],
    [[0.11, 0.36, 0.14], [-0.235, 0.56, 0]],
    [[0.11, 0.36, 0.14], [0.235, 0.56, 0]],
    [[0.26, 0.24, 0.24], [0, 0.95, 0]],
]);
// Sunglasses, in place of the crowd's plain eyes
const SHADES = mergeParts([[[0.22, 0.05, 0.02], [0, 0.97, 0.125]]]);
const HAIR = mergeParts([[[0.28, 0.08, 0.26], [0, 1.09, -0.01]]]);

const SKIN_MATERIAL = new THREE.MeshStandardMaterial();
const HAIR_MATERIAL = new THREE.MeshStandardMaterial({ roughness: 0.9 });
const SHADES_MATERIAL = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.4 });

const pick = (list: string[], slot: number) =>
    BEACH_PEOPLE_CONFIG.map((_, i) => list[Math.floor(rand(i * 6 + slot) * list.length)]);

const SLOTS: CrowdSlot[] = [
    { geometry: LEGS, material: SKIN_MATERIAL, colors: pick(SWIM_COLORS, 81), castShadow: true },
    { geometry: BODY, material: SKIN_MATERIAL, colors: pick(SKINS, 82), castShadow: true },
    { geometry: HAIR, material: HAIR_MATERIAL, colors: pick(HAIRS, 83) },
    { geometry: SHADES, material: SHADES_MATERIAL },
];

// Same subtle idle sway as the crowd's bystanders (NPCs.tsx) — enough life that
// a whole beach of statues doesn't read as frozen.
const place: PlacePerson = (i, d, t) => {
    const spot = BEACH_PEOPLE_CONFIG[i];
    d.position.set(spot.x, 0, spot.z);
    d.rotation.set(0, spot.rot + Math.sin(t * 0.6 + i) * 0.1, 0);
    d.scale.setScalar(NPC_SCALE);
};

export default function BeachPeople() {
    return <Crowd count={BEACH_PEOPLE_CONFIG.length} slots={SLOTS} place={place} />;
}
