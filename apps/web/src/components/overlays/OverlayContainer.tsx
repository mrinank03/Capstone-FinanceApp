/**
 * Overlay Container — Renders the active overlay panel with slide-in animation
 * Uses React.lazy for code-splitting overlay components
 */

import { Suspense, lazy, useEffect } from 'react';
import { X, Lock } from 'lucide-react';
import { useOverlayStore } from '../../stores/overlay';
import { useProgressionStore, overlayMinLevel } from '../../stores/progression';
import { GAME_EVENTS, listenGameEvent, type BuildingClickedDetail } from '../../game3d/events';

// Lazy-loaded overlay panels
const JobCenterOverlay = lazy(() => import('./JobCenterOverlay'));
const BankOverlay = lazy(() => import('./BankOverlay'));
const StockMarketOverlay = lazy(() => import('./StockMarketOverlay'));
const QuizOverlay = lazy(() => import('./QuizOverlay'));
const ShopOverlay = lazy(() => import('./ShopOverlay'));
const AdvisorOverlay = lazy(() => import('./AdvisorOverlay'));
const HouseOverlay = lazy(() => import('./HouseOverlay'));
const BusinessCenterOverlay = lazy(() => import('./BusinessCenterOverlay'));
const DealershipOverlay = lazy(() => import('./DealershipOverlay'));
const PortfolioOverlay = lazy(() => import('./PortfolioOverlay'));
const AchievementsOverlay = lazy(() => import('./AchievementsOverlay'));
const PropertiesOverlay = lazy(() => import('./PropertiesOverlay'));
const StoreOverlay = lazy(() => import('./StoreOverlay'));
const LevelQuizOverlay = lazy(() => import('./LevelQuizOverlay'));
const LoanOverlay = lazy(() => import('./LoanOverlay'));
const TaxOverlay = lazy(() => import('./TaxOverlay'));
const SIPOverlay = lazy(() => import('./SIPOverlay'));
const SideQuestOverlay = lazy(() => import('./SideQuestOverlay'));
const ObjectivesOverlay = lazy(() => import('./ObjectivesOverlay'));

const OVERLAY_MAP: Record<string, React.LazyExoticComponent<React.ComponentType<{ onClose: () => void }>>> = {
    job_center: JobCenterOverlay,
    bank: BankOverlay,
    stock_market: StockMarketOverlay,
    quiz: QuizOverlay,
    shop: ShopOverlay,
    advisor: AdvisorOverlay,
    house: HouseOverlay,
    business: BusinessCenterOverlay,
    dealership: DealershipOverlay,
    portfolio: PortfolioOverlay,
    achievements: AchievementsOverlay,
    properties: PropertiesOverlay,
    store: StoreOverlay,
    level_quiz: LevelQuizOverlay,
    loans: LoanOverlay,
    tax: TaxOverlay,
    sip: SIPOverlay,
    side_quest: SideQuestOverlay,
    objectives: ObjectivesOverlay,
};

const OVERLAY_TITLES: Record<string, string> = {
    job_center: '💼 Job Center',
    bank: '🏦 Bank',
    stock_market: '📈 Stock Market',
    quiz: '🎓 Quiz Hall',
    shop: '🛍️ Style Studio',
    advisor: '🤖 AI Advisor',
    house: '🏠 Your House',
    business: '🏢 Business Center',
    dealership: '🚗 Car Dealership',
    portfolio: '💼 Your Holdings',
    achievements: '🏆 Achievements',
    properties: '🏘️ My Properties',
    store: '🛒 Store',
    level_quiz: '🎓 Level Quiz',
    loans: '🏦 Loan Desk',
    tax: '🧾 Tax Office',
    sip: '🔁 SIP',
    side_quest: '🎯 Side Quests',
    objectives: '📝 Objectives',
};

export default function OverlayContainer() {
    const { activeOverlay, openOverlay, closeOverlay } = useOverlayStore();
    const progression = useProgressionStore((s) => s.progression);
    const completeObjective = useProgressionStore((s) => s.completeObjective);

    // Several level objectives are simply "go and look at this". The overlay is
    // the only place that knows the player actually got there, so reporting
    // happens here rather than in each panel — a panel added later gets the
    // behaviour for free.
    useEffect(() => {
        if (!activeOverlay || !progression) return;
        const objective = progression.objectives.find(
            (o) => o.kind === 'visit' && o.target === activeOverlay && !o.complete
        );
        if (objective) void completeObjective(objective.id);
    }, [activeOverlay, progression, completeObjective]);

    // Listen for building clicks from Phaser
    useEffect(() => {
        const cleanup = listenGameEvent<BuildingClickedDetail>(
            GAME_EVENTS.BUILDING_CLICKED,
            (detail: BuildingClickedDetail) => {
                if (detail.buildingType === 'interactive' && detail.mechanic) {
                    // Map mechanic to overlay ID
                    const mechanicToOverlay: Record<string, string> = {
                        job: 'job_center',
                        bank: 'bank',
                        stocks: 'stock_market',
                        quiz: 'quiz',
                        shop: 'shop',
                        advisor: 'advisor',
                        house: 'house',
                        business: 'business',
                        dealership: 'dealership',
                    };
                    const overlayId = mechanicToOverlay[detail.mechanic];
                    if (overlayId) {
                        openOverlay(overlayId, detail.buildingId);
                    }
                }
            }
        );
        return cleanup;
    }, [openOverlay]);

    // ESC key to close
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && activeOverlay) {
                closeOverlay();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activeOverlay, closeOverlay]);

    if (!activeOverlay) return null;

    const OverlayComponent = OVERLAY_MAP[activeOverlay];
    if (!OverlayComponent) return null;

    const titleData = OVERLAY_TITLES[activeOverlay] || { title: 'Building' };

    // A locked panel opens and explains itself rather than refusing to open.
    // Silently doing nothing reads as a broken button, and the player should be
    // able to see what they are working towards.
    const requiredLevel = overlayMinLevel(activeOverlay);
    const locked = progression !== null && progression.financeLevel < requiredLevel;

    return (
        <div className="absolute inset-0 z-30 pointer-events-none">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto animate-fadeIn"
                onClick={closeOverlay}
            />

            {/* Panel — slides in from right */}
            <div className="absolute top-0 right-0 bottom-0 w-full max-w-lg pointer-events-auto animate-slideInRight">
                <div className="h-full bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden border-l border-slate-200 dark:border-slate-700">
                    {/* Header */}
                    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-slate-50 to-white dark:from-slate-800 dark:to-slate-900">
                        <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            {titleData.icon}
                            {titleData.title}
                        </h2>
                        <button
                            onClick={closeOverlay}
                            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-5">
                        {locked ? (
                            <div className="flex flex-col items-center justify-center h-full text-center px-6">
                                <Lock className="w-10 h-10 text-slate-400" />
                                <p className="mt-3 font-display font-bold text-lg text-slate-900 dark:text-white">
                                    Not yet
                                </p>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                    This opens at Level {requiredLevel}. You are on Level{' '}
                                    {progression?.financeLevel ?? 0} — finish its objectives and pass the quiz.
                                </p>
                            </div>
                        ) : (
                            <Suspense
                                fallback={
                                    <div className="flex items-center justify-center h-40">
                                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary-500 border-t-transparent" />
                                    </div>
                                }
                            >
                                <OverlayComponent onClose={closeOverlay} />
                            </Suspense>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
