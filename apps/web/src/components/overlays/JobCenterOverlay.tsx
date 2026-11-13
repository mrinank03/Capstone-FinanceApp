/**
 * Job Centre: the player's career, with Work (the monthly salary) and Job
 * listings (compare and switch jobs). See CareerPanel. Side gigs are not here;
 * they live in the phone's Gigs app.
 */

import CareerPanel from '../career/CareerPanel';

export default function JobCenterOverlay({ onClose: _onClose }: { onClose: () => void }) {
    // No card of its own: it sits straight on the panel surface. -m-4 cancels
    // CareerPanel's own p-4 so it lines up with the panel's padding.
    return (
        <div className="-m-4">
            <CareerPanel />
        </div>
    );
}
