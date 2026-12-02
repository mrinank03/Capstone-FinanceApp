/**
 * Overlay Container — Renders the active overlay panel with slide-in animation
 * Uses React.lazy for code-splitting overlay components
 */

import { Suspense, lazy, useEffect, useRef, useState } from 'react';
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
const LevelQuizOverlay = lazy(() => import('./LevelQuizOverlay'));
const LoanOverlay = lazy(() => import('./LoanOverlay'));
const TaxOverlay = lazy(() => import('./TaxOverlay'));
const SIPOverlay = lazy(() => import('./SIPOverlay'));
const SideQuestOverlay = lazy(() => import('./SideQuestOverlay'));
const ProfileOverlay = lazy(() => import('./ProfileOverlay'));
const CurrencyStoreOverlay = lazy(() => import('./CurrencyStoreOverlay'));
const TaxReturnOverlay = lazy(() => import('./TaxReturnOverlay'));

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
    level_quiz: LevelQuizOverlay,
    loans: LoanOverlay,
    tax: TaxOverlay,
    sip: SIPOverlay,
    side_quest: SideQuestOverlay,
    profile: ProfileOverlay,
    currency_store: CurrencyStoreOverlay,
    itr: TaxReturnOverlay,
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
    level_quiz: '🎓 Level Quiz',
    loans: '🏦 Loan Desk',
    tax: '🧾 Tax Office',
    sip: '🔁 SIP',
    side_quest: '🎯 Side Quests',
    profile: '👤 Your Profile',
    currency_store: '💎 Gems',
    itr: '🧾 Income Tax Return',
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

    // Leave along the path it came in: on close, keep rendering the last panel
    // for the length of the slide-out instead of vanishing on the spot. It
    // takes no input while it goes, and opening anything cancels it at once.
    const [leaving, setLeaving] = useState<string | null>(null);
    const lastOpen = useRef<string | null>(null);
    useEffect(() => {
        if (activeOverlay) {
            lastOpen.current = activeOverlay;
            setLeaving(null);
            return;
        }
        if (!lastOpen.current) return;
        setLeaving(lastOpen.current);
        lastOpen.current = null;
        const t = setTimeout(() => setLeaving(null), 260);
        return () => clearTimeout(t);
    }, [activeOverlay]);

    const shownId = activeOverlay ?? leaving;
    if (!shownId) return null;
    const isLeaving = !activeOverlay;

    const OverlayComponent = OVERLAY_MAP[shownId];
    if (!OverlayComponent) return null;

    const title = OVERLAY_TITLES[shownId] || 'Building';

    // A locked panel opens and explains itself rather than refusing to open.
    // Silently doing nothing reads as a broken button, and the player should be
    // able to see what they are working towards.
    const requiredLevel = overlayMinLevel(shownId);
    const locked = progression !== null && progression.financeLevel < requiredLevel;

    return (
        <div className="absolute inset-0 z-30 pointer-events-none">
            {/* Scrim: dims the city to focus the task */}
            <div
                className={`absolute inset-0 bg-black/40 backdrop-blur-sm ${
                    isLeaving ? 'overlay-scrim-out' : 'pointer-events-auto animate-fadeIn'
                }`}
                onClick={closeOverlay}
            />

            {/* Panel. overlay-theme + dark: every panel renders its dark variant
                in the Corona palette (index.css); overlay-material makes it a
                translucent sheet over the city (index.css). */}
            <div
                className={`overlay-theme dark absolute top-0 right-0 bottom-0 w-full max-w-lg ${
                    isLeaving ? 'overlay-sheet-out' : 'pointer-events-auto overlay-sheet-in'
                }`}
            >
                <div className="overlay-material relative h-full text-slate-200 overflow-hidden">
                    {/* The soft magenta glow sits above the header (see .overlay-glow),
                        so the header's fill cannot cut a band across it. */}
                    <div className="overlay-glow pointer-events-none absolute inset-0 z-20" />

                    <div className="relative h-full overflow-y-auto overscroll-contain">
                        {/* Floating header: content scrolls under it, its edge fades out */}
                        <div className="overlay-header sticky top-0 z-10 flex items-center justify-between gap-4 px-6 pt-6 pb-4">
                            <h2 className="text-[22px] leading-[1.15] tracking-[-0.02em] font-display font-bold text-white">
                                {title}
                            </h2>
                            <button
                                onClick={closeOverlay}
                                aria-label="Close"
                                className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white transition-colors"
                            >
                                <X className="w-[18px] h-[18px]" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="px-6 pt-2 pb-10">
                            {locked ? (
                                <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-6">
                                    <Lock className="w-10 h-10 text-slate-400" />
                                    <p className="mt-3 font-display font-bold text-lg tracking-[-0.01em] text-white">
                                        Not yet
                                    </p>
                                    <p className="mt-1 text-sm text-slate-300 leading-relaxed">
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
        </div>
    );
}
