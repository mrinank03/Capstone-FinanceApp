/**
 * The first-run tutorial, step by step.
 *
 * Each step plays in two phases:
 *   1. `lines`  — the guide speaks, one short beat at a time. Only "continue"
 *                 works (click the card, Space or Enter).
 *   2. `action` — if the step has `done`, the player now has to actually do
 *                 the thing: walk, open the phone, click the bank. Input is
 *                 gated to what the step allows (`keys`, `spotlight`, `world`,
 *                 `overlays`), and `done` is polled every frame until true.
 * A step with no `done` ends after its last line.
 *
 * `enter` puts the world in the state the step needs. It must be idempotent:
 * a reload resumes at the saved step and runs `enter` again with the world in
 * whatever state it loaded in.
 *
 * The index of a step is what is saved server-side, so reordering this list
 * changes where in-progress players resume. Keep it under TUTORIAL_MAX_STEP.
 */

import { BUILDING_CONFIG, plotFor } from '../../game3d/config';
import { playerPosition } from '../../game3d/playerPosition';
import { useOverlayStore } from '../../stores/overlay';
import { usePhoneStore } from '../../stores/phone';
import { useNarratorStore } from '../../stores/narrator';

/** HUD pieces that fade in as the tutorial introduces them. */
export type HudPiece = 'top' | 'objectives' | 'camera' | 'phone' | 'bottom' | 'status';
export const ALL_HUD: HudPiece[] = ['top', 'objectives', 'camera', 'phone', 'bottom', 'status'];

export interface TutorialLine {
    speaker: 'fin' | 'benny' | 'milo' | 'rex';
    text: string;
}

/** Scratch space a step keeps for its action phase (distance walked, etc.). */
export type StepContext = Record<string, number>;

export interface TutorialStep {
    id: string;
    hud: HudPiece[];
    lines: TutorialLine[];
    enter?: () => void;
    /** Special full-screen pieces: the title card, the WASD keys, the finish card. */
    widget?: 'intro' | 'wasd' | 'complete';
    /** data-tutorial id of the element to spotlight. Clicks pass through only there. */
    spotlight?: string;
    /** First line (0-based) during which the spotlight shows; earlier lines dim everything. */
    spotlightFromLine?: number;
    /** Mark a building with a beacon and an off-screen arrow; the city is clickable. */
    world?: string;
    /** Keys (KeyboardEvent.key, lower-case) the action phase lets through. */
    keys?: string[];
    /** Panels allowed to open during this step; any other is closed at once. */
    overlays?: string[];
    /** Short instruction shown during the action phase. */
    prompt?: string | ((ctx: StepContext) => string);
    /** 0..1 progress for the action phase's bar, if it has one. */
    progress?: (ctx: StepContext) => number;
    done?: (ctx: StepContext) => boolean;
}

export const MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
/** How far the player walks to finish the movement step, in world units. */
const MOVE_DISTANCE = 12;

/** Centre of a building's plot, and how close counts as "there". */
export function buildingSpot(buildingId: string) {
    const b = BUILDING_CONFIG.find((x) => x.id === buildingId);
    if (!b) return null;
    const p = plotFor(b.col, b.row);
    return { x: p.cx, z: p.cz, radius: Math.max(p.w, p.d) / 2 + 3 };
}

export function distanceTo(buildingId: string) {
    const spot = buildingSpot(buildingId);
    if (!spot) return { d: Infinity, near: false };
    const d = Math.hypot(spot.x - playerPosition.x, spot.z - playerPosition.z);
    return { d, near: d < spot.radius };
}

export function walkPrompt(buildingId: string, name: string) {
    return () => {
        const { d, near } = distanceTo(buildingId);
        return near
            ? `Click ${name} to go inside`
            : `Walk to ${name} — follow the arrow (${Math.round(d)} m)`;
    };
}

export const overlayIs = (id: string) => useOverlayStore.getState().activeOverlay === id;

export function openPhoneTo(appId: string | null) {
    const phone = usePhoneStore.getState();
    useOverlayStore.getState().closeOverlay();
    phone.setOpen(true);
    phone.setAppId(appId);
}

export const TUTORIAL_STEPS: TutorialStep[] = [
    {
        id: 'intro',
        hud: [],
        widget: 'intro',
        lines: [
            { speaker: 'fin', text: 'Welcome to the city! A home with your name on it, a job, and a bank account that is not empty. Most people start with less.' },
            { speaker: 'fin', text: "I'm Fin — owl, mentor, permanent resident of your shoulder. You make the money decisions here. I tell you what they did." },
            { speaker: 'fin', text: "Before any of that, let's get you on your feet." },
        ],
    },
    {
        id: 'move',
        hud: [],
        widget: 'wasd',
        lines: [{ speaker: 'fin', text: 'Use W, A, S and D (or the arrow keys) to walk. Go on, take a few steps.' }],
        keys: MOVE_KEYS,
        prompt: 'Walk around with W A S D',
        progress: (ctx) => Math.min(1, (ctx.walked ?? 0) / MOVE_DISTANCE),
        done: (ctx) => {
            // Odometer: add up real movement, ignore a single-frame jump.
            if (ctx.lastX !== undefined) {
                const step = Math.hypot(playerPosition.x - ctx.lastX, playerPosition.z - ctx.lastZ);
                if (step < 1.5) ctx.walked = (ctx.walked ?? 0) + step;
            }
            ctx.lastX = playerPosition.x;
            ctx.lastZ = playerPosition.z;
            return (ctx.walked ?? 0) >= MOVE_DISTANCE;
        },
    },
    {
        id: 'house',
        hud: [],
        enter: () => useOverlayStore.getState().closeOverlay(),
        lines: [
            { speaker: 'fin', text: 'Nicely done. Now, see that light? That is your house.' },
            { speaker: 'fin', text: 'Walk over, then click the building to step inside. Every building in this city works that way.' },
        ],
        world: 'house',
        keys: MOVE_KEYS,
        overlays: ['house'],
        prompt: walkPrompt('house', 'your house'),
        done: () => overlayIs('house'),
    },
    {
        id: 'phone',
        hud: ['phone'],
        // The house panel would cover the Phone button, and P is ignored while
        // any panel is open. Opening it already ticked "Find your house".
        enter: () => useOverlayStore.getState().closeOverlay(),
        lines: [
            { speaker: 'fin', text: 'Home sweet home. You will come back here for a lot of things.' },
            { speaker: 'fin', text: 'Next: your phone. Everything you want to look at — balances, bills, news — lives on it.' },
        ],
        spotlight: 'phone-button',
        // Line 0 is about the house; point at the phone only once Fin mentions it.
        spotlightFromLine: 1,
        keys: ['p'],
        prompt: 'Open your phone — click it, or press P',
        done: () => usePhoneStore.getState().open,
    },
    {
        id: 'finances-app',
        hud: ['phone'],
        enter: () => openPhoneTo(null),
        lines: [],
        spotlight: 'phone-app-finances',
        prompt: 'Open the Finances app',
        done: () => usePhoneStore.getState().appId === 'finances',
    },
    {
        id: 'ask-income',
        hud: ['phone'],
        enter: () => {
            openPhoneTo('finances');
            // The question sits below the fold of the Finances app.
            setTimeout(() => document.querySelector('[data-tutorial="ask-income"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
        },
        lines: [
            { speaker: 'fin', text: "This is your Finances app: what comes in, what goes out, and what's left." },
            { speaker: 'fin', text: "You've got a question waiting for me at the bottom. Ask it." },
        ],
        spotlight: 'ask-income',
        prompt: 'Tap "What am I actually earning?"',
        done: () => useNarratorStore.getState().active?.id === 'l0_income',
    },
    {
        id: 'read-income',
        hud: ['phone'],
        // No spotlight or prompt: Fin's answer shows as a plain dialogue, the
        // same as every other line. The narrator panel draws above the
        // tutorial layer, so it stays clickable without a spotlight hole.
        lines: [],
        keys: [' ', 'enter'],
        done: () => useNarratorStore.getState().active?.id !== 'l0_income',
    },
    {
        id: 'bank',
        hud: ['phone'],
        enter: () => usePhoneStore.getState().setOpen(false),
        lines: [
            { speaker: 'fin', text: "Now you know what you earn. Let's see where it goes." },
            { speaker: 'fin', text: 'Your money lives at the bank. Follow the light, and click the bank when you get there.' },
        ],
        world: 'bank',
        keys: MOVE_KEYS,
        overlays: ['bank'],
        prompt: walkPrompt('bank', 'the bank'),
        done: () => overlayIs('bank'),
    },
    {
        id: 'bank-balances',
        hud: ['phone'],
        enter: () => {
            usePhoneStore.getState().setOpen(false);
            if (!overlayIs('bank')) useOverlayStore.getState().openOverlay('bank', 'bank');
        },
        overlays: ['bank'],
        spotlight: 'bank-balances',
        lines: [
            { speaker: 'benny', text: "Benny, at your service. I look after the money you aren't carrying." },
            { speaker: 'benny', text: 'Left: cash in your pocket. It is easy to spend, and it earns exactly nothing.' },
            { speaker: 'benny', text: 'Right: your savings. Money in there earns interest every single day. Remember that — it matters at Level 1.' },
        ],
    },
    {
        id: 'hud-currency',
        hud: ['phone', 'top'],
        enter: () => useOverlayStore.getState().closeOverlay(),
        spotlight: 'currency',
        lines: [
            { speaker: 'fin', text: 'Up here is your cash, always on screen. Watch it move when you get paid and when bills go out.' },
            { speaker: 'fin', text: 'The gems next to it are rewards for learning: finishing levels, quizzes and achievements.' },
        ],
    },
    {
        id: 'hud-player',
        hud: ['phone', 'top'],
        spotlight: 'player-card',
        lines: [
            { speaker: 'fin', text: "That's you. Your level shows how far through the money journey you are." },
            { speaker: 'fin', text: 'Click your card any time to see your full profile — and to add a photo.' },
        ],
    },
    {
        id: 'objectives',
        hud: ['phone', 'top', 'objectives'],
        spotlight: 'objectives',
        lines: [
            { speaker: 'fin', text: 'And this is your to-do list. Finish everything on it, pass a short quiz, and you move up a level.' },
            { speaker: 'fin', text: "You've already ticked a few off just by looking around. The rest are yours to find." },
        ],
    },
    {
        id: 'complete',
        hud: ALL_HUD,
        widget: 'complete',
        lines: [],
    },
];
