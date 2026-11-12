/**
 * Job Centre: the player's career, with Work (the monthly salary) and Job
 * listings (compare and switch jobs). See CareerPanel. Side gigs are not here;
 * they live in the phone's Gigs app.
 */

import CareerPanel from '../career/CareerPanel';

export default function JobCenterOverlay({ onClose: _onClose }: { onClose: () => void }) {
    return (
        <div className="rounded-2xl bg-slate-950 border border-slate-800 max-w-xl mx-auto overflow-hidden">
            <CareerPanel />
        </div>
    );
}
