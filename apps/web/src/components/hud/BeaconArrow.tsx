/**
 * The yellow "go here" pointer drawn over a world beacon (TutorialBeacon.tsx).
 *
 * On screen it is a bouncing hand above the beacon; off screen it is an amber
 * disc pinned to the edge with an arrow turned toward the target. Shared by the
 * first-run tutorial and free-roam navigation (NavigationPointer.tsx), which
 * both read the target's screen position from tutorialWorld.screen.
 */

export const BEACON_COLOR = '#fbbf24';

export type ArrowPos = { x: number; y: number; onScreen: boolean };

export default function BeaconArrow({ arrow }: { arrow: ArrowPos }) {
    if (arrow.onScreen) {
        return (
            <div className="absolute text-4xl animate-bounce drop-shadow-lg pointer-events-none" style={{ left: arrow.x - 18, top: arrow.y - 70 }}>
                👇
            </div>
        );
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    return (
        <div
            className="absolute w-14 h-14 -ml-7 -mt-7 rounded-full bg-amber-400 shadow-xl border-4 border-white flex items-center justify-center animate-pulse pointer-events-none"
            style={{ left: arrow.x, top: arrow.y }}
        >
            <span
                className="text-2xl font-black text-slate-900"
                style={{ transform: `rotate(${Math.atan2(arrow.y - vh / 2, arrow.x - vw / 2)}rad)` }}
            >
                ➜
            </span>
        </div>
    );
}
