/**
 * Job Centre: where the monthly salary is collected by working one shift
 * (PaydayPanel). Side gigs are only in the phone's Gigs app.
 */

import PaydayPanel from '../jobs/PaydayPanel';

export default function JobCenterOverlay({ onClose: _onClose }: { onClose: () => void }) {
    return (
        <div className="rounded-2xl bg-slate-950 border border-slate-800 max-w-md mx-auto overflow-hidden">
            <PaydayPanel />
        </div>
    );
}
