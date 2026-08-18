import { useMemo } from 'react';
import * as THREE from 'three';
import { getAccessory, type Accessory } from './cosmetics';

// Visual-only avatar body. Shared by PlayerCharacter (in-world, adds movement,
// vehicle and name tag) and the Style Studio's live preview.
export interface AvatarModelProps {
    bodyColor?: string;
    skinTone?: string;
    pantsColor?: string;
    accessories?: string[];
}

function Hat({ acc }: { acc: Accessory }) {
    switch (acc.variant) {
        case 'cap':
            return (
                <group position={[0, 1.32, 0]}>
                    <mesh castShadow>
                        <sphereGeometry args={[0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                        <meshStandardMaterial color={acc.color} roughness={0.8} />
                    </mesh>
                    <mesh position={[0, 0.01, 0.24]} rotation={[-0.12, 0, 0]}>
                        <boxGeometry args={[0.24, 0.03, 0.2]} />
                        <meshStandardMaterial color={acc.color} roughness={0.8} />
                    </mesh>
                </group>
            );
        case 'wizard':
            return (
                <group position={[0, 1.38, 0]}>
                    <mesh castShadow>
                        <cylinderGeometry args={[0.3, 0.3, 0.03, 12]} />
                        <meshStandardMaterial color={acc.color} />
                    </mesh>
                    <mesh position={[0, 0.24, 0]} castShadow>
                        <coneGeometry args={[0.18, 0.5, 12]} />
                        <meshStandardMaterial color={acc.color} />
                    </mesh>
                </group>
            );
        default: // 'top' — top hat / crown
            return (
                <group position={[0, 1.38, 0]}>
                    <mesh castShadow>
                        <cylinderGeometry args={[0.28, 0.28, 0.04, 10]} />
                        <meshStandardMaterial color={acc.color} />
                    </mesh>
                    <mesh position={[0, 0.18, 0]} castShadow>
                        <cylinderGeometry args={[0.16, 0.18, 0.3, 10]} />
                        <meshStandardMaterial color={acc.color} />
                    </mesh>
                </group>
            );
    }
}

function Hair({ acc }: { acc: Accessory }) {
    switch (acc.variant) {
        case 'spiky':
            return (
                <group position={[0, 1.28, 0]}>
                    {[[-0.1, 0, -0.02], [0, 0.03, 0], [0.1, 0, -0.02], [-0.05, 0.01, 0.09], [0.06, 0.01, 0.08]].map((p, i) => (
                        <mesh key={i} position={p as [number, number, number]} castShadow>
                            <coneGeometry args={[0.06, 0.2, 6]} />
                            <meshStandardMaterial color={acc.color} roughness={0.85} />
                        </mesh>
                    ))}
                </group>
            );
        case 'long':
            return (
                <group>
                    <mesh position={[0, 1.24, -0.02]} castShadow>
                        <sphereGeometry args={[0.215, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.1]} />
                        <meshStandardMaterial color={acc.color} roughness={0.85} />
                    </mesh>
                    <mesh position={[0, 0.98, -0.16]} castShadow>
                        <boxGeometry args={[0.3, 0.45, 0.1]} />
                        <meshStandardMaterial color={acc.color} roughness={0.85} />
                    </mesh>
                </group>
            );
        default: // 'short'
            return (
                <mesh position={[0, 1.24, -0.02]} castShadow>
                    <sphereGeometry args={[0.215, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.4]} />
                    <meshStandardMaterial color={acc.color} roughness={0.85} />
                </mesh>
            );
    }
}

function Backpack({ acc }: { acc: Accessory }) {
    const rocket = acc.variant === 'rocket' || acc.id === 'rocket-pack';
    return (
        <group position={[0, 0.72, -0.21]}>
            <mesh castShadow>
                <boxGeometry args={[0.3, 0.36, 0.14]} />
                <meshStandardMaterial color={acc.color} roughness={0.7} />
            </mesh>
            {/* Straps */}
            {[-0.1, 0.1].map((x) => (
                <mesh key={x} position={[x, 0.05, 0.09]}>
                    <boxGeometry args={[0.05, 0.3, 0.03]} />
                    <meshStandardMaterial color="#334155" />
                </mesh>
            ))}
            {rocket && (
                <>
                    {[-0.08, 0.08].map((x) => (
                        <mesh key={x} position={[x, -0.24, 0]}>
                            <coneGeometry args={[0.05, 0.12, 8]} />
                            <meshBasicMaterial color="#f97316" />
                        </mesh>
                    ))}
                </>
            )}
        </group>
    );
}

export default function AvatarModel({
    bodyColor = '#60a5fa',
    skinTone = '#f5c6a0',
    pantsColor = '#334155',
    accessories = [],
}: AvatarModelProps) {
    const equipped = useMemo(
        () => accessories.map(getAccessory).filter(Boolean) as Accessory[],
        [accessories],
    );

    return (
        <group>
            {/* Legs */}
            <mesh position={[-0.12, 0.25, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.3, 4, 8]} />
                <meshStandardMaterial color={pantsColor} />
            </mesh>
            <mesh position={[0.12, 0.25, 0]} castShadow>
                <capsuleGeometry args={[0.06, 0.3, 4, 8]} />
                <meshStandardMaterial color={pantsColor} />
            </mesh>

            {/* Torso */}
            <mesh position={[0, 0.7, 0]} castShadow>
                <boxGeometry args={[0.4, 0.45, 0.25]} />
                <meshStandardMaterial color={bodyColor} />
            </mesh>

            {/* Arms */}
            <mesh position={[-0.28, 0.7, 0]} castShadow>
                <capsuleGeometry args={[0.05, 0.35, 4, 8]} />
                <meshStandardMaterial color={bodyColor} />
            </mesh>
            <mesh position={[0.28, 0.7, 0]} castShadow>
                <capsuleGeometry args={[0.05, 0.35, 4, 8]} />
                <meshStandardMaterial color={bodyColor} />
            </mesh>

            {/* Hands */}
            <mesh position={[-0.28, 0.48, 0]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshStandardMaterial color={skinTone} />
            </mesh>
            <mesh position={[0.28, 0.48, 0]}>
                <sphereGeometry args={[0.055, 8, 8]} />
                <meshStandardMaterial color={skinTone} />
            </mesh>

            {/* Head */}
            <mesh position={[0, 1.12, 0]} castShadow>
                <sphereGeometry args={[0.2, 12, 12]} />
                <meshStandardMaterial color={skinTone} />
            </mesh>

            {/* Eyes */}
            <mesh position={[-0.07, 1.15, 0.18]}>
                <sphereGeometry args={[0.035, 6, 6]} />
                <meshBasicMaterial color="#1e293b" />
            </mesh>
            <mesh position={[0.07, 1.15, 0.18]}>
                <sphereGeometry args={[0.035, 6, 6]} />
                <meshBasicMaterial color="#1e293b" />
            </mesh>

            {/* Mouth */}
            <mesh position={[0, 1.06, 0.19]}>
                <boxGeometry args={[0.1, 0.02, 0.01]} />
                <meshBasicMaterial color="#dc2626" />
            </mesh>

            {/* Accessories */}
            {equipped.map((acc) => {
                switch (acc.type) {
                    case 'hat':
                        return <Hat key={acc.id} acc={acc} />;
                    case 'hair':
                        return <Hair key={acc.id} acc={acc} />;
                    case 'backpack':
                        return <Backpack key={acc.id} acc={acc} />;
                    case 'cape':
                        return (
                            <mesh key={acc.id} position={[0, 0.65, -0.2]} castShadow>
                                <boxGeometry args={[0.42, 0.6, 0.05]} />
                                <meshStandardMaterial color={acc.color} side={THREE.DoubleSide} />
                            </mesh>
                        );
                    case 'glasses':
                        return (
                            <group key={acc.id} position={[0, 1.15, 0.21]}>
                                <mesh position={[-0.08, 0, 0]}>
                                    <torusGeometry args={[0.045, 0.012, 6, 12]} />
                                    <meshStandardMaterial color={acc.color} />
                                </mesh>
                                <mesh position={[0.08, 0, 0]}>
                                    <torusGeometry args={[0.045, 0.012, 6, 12]} />
                                    <meshStandardMaterial color={acc.color} />
                                </mesh>
                                <mesh>
                                    <boxGeometry args={[0.04, 0.015, 0.015]} />
                                    <meshStandardMaterial color={acc.color} />
                                </mesh>
                            </group>
                        );
                    case 'wings':
                        return (
                            <group key={acc.id} position={[0, 0.8, -0.2]}>
                                <mesh position={[-0.35, 0.1, 0]} rotation={[0, 0, 0.3]}>
                                    <boxGeometry args={[0.4, 0.5, 0.03]} />
                                    <meshStandardMaterial color={acc.color} transparent opacity={0.7} side={THREE.DoubleSide} />
                                </mesh>
                                <mesh position={[0.35, 0.1, 0]} rotation={[0, 0, -0.3]}>
                                    <boxGeometry args={[0.4, 0.5, 0.03]} />
                                    <meshStandardMaterial color={acc.color} transparent opacity={0.7} side={THREE.DoubleSide} />
                                </mesh>
                            </group>
                        );
                    default:
                        return null;
                }
            })}
        </group>
    );
}
