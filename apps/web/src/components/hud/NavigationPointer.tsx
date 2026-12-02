/**
 * Free-roam navigation: guides the player to the building picked in the
 * Navigation panel with the tutorial's yellow beacon and edge arrow.
 *
 * Both draw through tutorialWorld (TutorialBeacon in the scene, BeaconArrow in
 * the DOM). The tutorial owns it while it runs, so this stands down then and
 * picks the route back up when the tutorial or level guide ends. The target
 * clears itself once the player is within the building's arrival radius.
 */

import { useEffect, useRef, useState } from 'react';
import { useNavigationStore } from '../../stores/navigation';
import { useTutorialStore } from '../../stores/tutorial';
import { tutorialWorld } from '../../game3d/tutorialWorld';
import { buildingSpot, distanceTo } from '../tutorial/steps';
import BeaconArrow, { BEACON_COLOR, type ArrowPos } from './BeaconArrow';

export default function NavigationPointer() {
    const target = useNavigationStore((s) => s.target);
    const tutorialActive = useTutorialStore((s) => s.active);
    const [arrow, setArrow] = useState<ArrowPos | null>(null);
    // Whether tutorialWorld.target currently holds our beacon, so we only ever
    // clear what we set.
    const owns = useRef(false);

    useEffect(() => {
        const release = () => {
            if (owns.current) tutorialWorld.target = null;
            owns.current = false;
            setArrow(null);
        };
        // No route, or the tutorial owns the beacon: the previous run's cleanup
        // has already released ours.
        if (!target || tutorialActive) return;
        const spot = buildingSpot(target);
        if (!spot) {
            useNavigationStore.getState().setTarget(null);
            return;
        }

        let raf = 0;
        const tick = () => {
            raf = requestAnimationFrame(tick);
            if (distanceTo(target).near) {
                release();
                useNavigationStore.getState().setTarget(null);
                return;
            }
            tutorialWorld.target = { x: spot.x, z: spot.z, color: BEACON_COLOR };
            owns.current = true;
            const sc = tutorialWorld.screen;
            setArrow((a) =>
                a && Math.abs(a.x - sc.x) < 1 && Math.abs(a.y - sc.y) < 1 && a.onScreen === sc.onScreen ? a : { ...sc }
            );
        };
        raf = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(raf);
            release();
        };
    }, [target, tutorialActive]);

    if (!arrow) return null;
    return (
        <div className="absolute inset-0 z-[15] pointer-events-none">
            <BeaconArrow arrow={arrow} />
        </div>
    );
}
