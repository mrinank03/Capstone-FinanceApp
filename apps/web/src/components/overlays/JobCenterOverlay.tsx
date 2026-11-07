/**
 * Job Centre — the building in the city opens the same Gigs app the phone has,
 * so there is one set of employers, one shift allowance and one payslip.
 */

import JobsApp from '../jobs/JobsApp';

export default function JobCenterOverlay({ onClose: _onClose }: { onClose: () => void }) {
    return (
        <div className="rounded-2xl bg-slate-950 border border-slate-800 max-w-md mx-auto overflow-hidden">
            <JobsApp />
        </div>
    );
}
