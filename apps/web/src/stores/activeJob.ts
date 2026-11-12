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
    /** Played over several server steps (L2+). */
    stepped?: boolean;
}

/** A stop on a city route: a gig, a tenant, an event to shoot. */
export interface RouteStop {
    id: string;
    col: number;
    row: number;
    label: string;
    emoji: string;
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
    /** Route job (gigs, tenants, events): heading to the next stop(s). */
    | 'route'
    /** Route job: at a stop, its task open full screen. */
    | 'task'
    /** Route job: a decision to make before carrying on (the surprise gig). */
    | 'decision'
    /** Route job: every stop done; the closing screen (statement, delivery). */
    | 'wrapup'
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
    /** Route jobs: the stops, which are done, and whether order matters. */
    route: RouteStop[];
    routeDone: string[];
    routeOrdered: boolean;
    activeStop: string | null;
    /** Job-specific state revealed along the way (the offer, the shots). */
    extra: Record<string, any>;
    /** Set when the player quits a started shift: settle it as it stands. */
    quitting: boolean;
    /**
     * This run is the monthly salary shift from the Job Centre, not a gig. Set
     * before the run begins and kept across its phases; cleared by clear().
     */
    salary: boolean;

    /** Mark the next run as a salary shift (true) or a gig (false). */
    setSalary: (salary: boolean) => void;
    /** Start straight on site, with no walk there (salary shifts at the Job Centre). */
    beginOnsite: (job: ActiveJobListing) => void;
    beginTravel: (job: ActiveJobListing) => void;
    arrive: () => void;
    beginDogWalk: (job: ActiveJobListing, runId: string, round: any) => void;
    /** An in-city job that started on arrival (the Depot): round in hand, go. */
    beginRound: (runId: string, round: any) => void;
    markDelivered: (stop: number) => void;
    /** Start a route job in the city (shift already started on the server). */
    beginRoute: (job: ActiveJobListing, runId: string, round: any, stops: RouteStop[], ordered: boolean, extra?: Record<string, any>) => void;
    arriveStop: (id: string) => void;
    /** Finish the open stop; moves on to `next`, or to the route/wrap-up. */
    completeStop: (id: string, next?: ActiveJobPhase) => void;
    setRoute: (stops: RouteStop[]) => void;
    setExtra: (patch: Record<string, any>) => void;
    /** Quit a started shift: the payslip screen settles it with the server. */
    quit: () => void;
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
    route: [],
    routeDone: [],
    routeOrdered: false,
    activeStop: null,
    extra: {},
    quitting: false,
    salary: false,

    setSalary: (salary) => set({ salary }),
    beginOnsite: (job) => set({ ...EMPTY_RUN, job, phase: 'onsite', startedAt: Date.now() }),
    beginTravel: (job) => set({ ...EMPTY_RUN, job, phase: 'travel', startedAt: Date.now() }),
    arrive: () => set({ phase: 'onsite' }),
    beginDogWalk: (job, runId, round) => {
        jobWorld.walked = 0;
        set({ ...EMPTY_RUN, job, phase: 'to_pickup', runId, round, startedAt: Date.now() });
    },
    beginRound: (runId, round) => set({ phase: 'delivering', runId, round, startedAt: Date.now(), delivered: [] }),
    beginRoute: (job, runId, round, stops, ordered, extra = {}) =>
        set({ ...EMPTY_RUN, job, phase: 'route', runId, round, startedAt: Date.now(), route: stops, routeOrdered: ordered, extra }),
    arriveStop: (id) => set((s) => (s.phase === 'route' ? { phase: 'task', activeStop: id } : s)),
    completeStop: (id, next) =>
        set((s) => {
            const routeDone = s.routeDone.includes(id) ? s.routeDone : [...s.routeDone, id];
            const allDone = s.route.every((r) => routeDone.includes(r.id));
            return { routeDone, activeStop: null, phase: next ?? (allDone ? 'wrapup' : 'route') };
        }),
    setRoute: (stops) => set({ route: stops }),
    setExtra: (patch) => set((s) => ({ extra: { ...s.extra, ...patch } })),
    quit: () => set((s) => (s.runId ? { phase: 'done', quitting: true } : s)),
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
        set({ ...EMPTY_RUN, job: null, phase: null, salary: false });
    },
}));

const EMPTY_RUN = {
    runId: null,
    round: null,
    startedAt: 0,
    delivered: [] as number[],
    route: [] as RouteStop[],
    routeDone: [] as string[],
    routeOrdered: false,
    activeStop: null,
    extra: {} as Record<string, any>,
    quitting: false,
};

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
