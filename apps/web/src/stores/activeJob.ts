/**
 * Active Job Store — a side job that has left the phone and is happening in the
 * city: walking to the Café for a till shift, or walking a dog.
 *
 * React state lives here (phase, payslip, which screen is open). The per-frame
 * numbers — the target position, the walk odometer, the lead's speed limit —
 * live in the `jobWorld` singleton below, the same plain-mutable trick
 * playerPosition uses, so the 3D loop can write them at 60fps without
 * re-rendering the HUD.
 */

import { create } from 'zustand';

export interface ActiveJobListing {
    id: string;
    kind: string;
    employer: string;
    title: string;
    icon: string;
    color: string;
    brief: string;
    lesson: string;
    timeLimit: number;
    basePay: number;
    location: { buildingId: string; name: string } | null;
    inWorld: boolean;
}

export type ActiveJobPhase =
    /** Location job: heading to the building. */
    | 'travel'
    /** Location job: arrived, shift open full screen. */
    | 'onsite'
    /** Dog walk: heading to the owner. */
    | 'to_pickup'
    /** Dog walk: on the lead, odometer running. */
    | 'walking'
    /** Dog walk: distance done, heading to the drop-off. */
    | 'to_dropoff'
    /** Delivery: parcels collected at the Depot, stops on the map. */
    | 'delivering'
    /** In-city job finished: submitted, payslip showing. */
    | 'done';

interface ActiveJobState {
    job: ActiveJobListing | null;
    phase: ActiveJobPhase | null;
    runId: string | null;
    round: any;
    startedAt: number;
    /** Delivery: stop indexes in the order they were delivered. */
    delivered: number[];

    beginTravel: (job: ActiveJobListing) => void;
    arrive: () => void;
    beginDogWalk: (job: ActiveJobListing, runId: string, round: any) => void;
    /** An in-city job that started on arrival (the Depot): round in hand, go. */
    beginRound: (runId: string, round: any) => void;
    markDelivered: (stop: number) => void;
    setPhase: (phase: ActiveJobPhase) => void;
    clear: () => void;
}

export const useActiveJobStore = create<ActiveJobState>((set) => ({
    job: null,
    phase: null,
    runId: null,
    round: null,
    startedAt: 0,
    delivered: [],

    beginTravel: (job) => set({ job, phase: 'travel', runId: null, round: null, startedAt: Date.now(), delivered: [] }),
    arrive: () => set({ phase: 'onsite' }),
    beginDogWalk: (job, runId, round) => {
        jobWorld.walked = 0;
        set({ job, phase: 'to_pickup', runId, round, startedAt: Date.now(), delivered: [] });
    },
    beginRound: (runId, round) => set({ phase: 'delivering', runId, round, startedAt: Date.now(), delivered: [] }),
    markDelivered: (stop) =>
        set((s) => {
            if (s.delivered.includes(stop)) return s;
            const delivered = [...s.delivered, stop];
            const all = s.round && delivered.length >= s.round.stops.length;
            return { delivered, phase: all ? 'done' : s.phase };
        }),
    setPhase: (phase) => set({ phase }),
    clear: () => {
        jobWorld.targets = [];
        jobWorld.walkSpeedFactor = 1;
        jobWorld.walked = 0;
        set({ job: null, phase: null, runId: null, round: null, startedAt: 0, delivered: [] });
    },
}));

export interface JobTarget {
    id: string;
    x: number;
    z: number;
    label: string;
    color: string;
    radius: number;
}

/** Per-frame job state shared between the 3D scene and the HUD. */
export const jobWorld: {
    /** Where the beacons, pins and arrow point. World units. Usually one; a delivery has several. */
    targets: JobTarget[];
    /** Multiplies on-foot speed. A dog on a lead walks slower than you. */
    walkSpeedFactor: number;
    /** Metres walked with the dog on the lead. */
    walked: number;
    /** Distance from the player to each target, by target id. */
    distances: Record<string, number>;
    /** The closest target, which the panel's arrow follows. */
    nearestId: string | null;
    /** True while the player is in a vehicle — dogs only walk on foot. */
    inVehicle: boolean;
    /**
     * Each target projected to normalised device coordinates (-1..1, y up),
     * pushed off-screen in the right direction when it is behind the camera.
     */
    screens: Record<string, { x: number; y: number; onScreen: boolean }>;
} = {
    targets: [],
    walkSpeedFactor: 1,
    walked: 0,
    distances: {},
    nearestId: null,
    inVehicle: false,
    screens: {},
};

/** Ask the phone to close itself — the job is in the city now. */
export const CLOSE_PHONE_EVENT = 'fincraft:close_phone';
