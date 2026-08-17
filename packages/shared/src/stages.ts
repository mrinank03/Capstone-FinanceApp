// ===========================================
// LIFE STAGES
// ===========================================
//
// The story axis from docs/story-mode-design.md §2. Stage gates *what exists in
// the world*; XP/Money Sense gates *how well you can see it*.
//
// Phase 0 only introduces the vocabulary and the asset mapping — buildings still
// gate on `minLevel` until the stage refactor lands (week 6), and
// `isAssetUnlocked` below is written so both schemes can run side by side. It
// replaces a symbol-based helper of the same name that nothing called.

export type LifeStage = 1 | 2 | 3 | 4 | 5;

export const LIFE_STAGES: readonly { stage: LifeStage; key: string; name: string; ageFrom: number; ageTo: number }[] = [
    { stage: 1, key: 'school', name: 'School', ageFrom: 14, ageTo: 17 },
    { stage: 2, key: 'college', name: 'College', ageFrom: 18, ageTo: 21 },
    { stage: 3, key: 'working', name: 'Working Professional', ageFrom: 22, ageTo: 26 },
    { stage: 4, key: 'provider', name: 'Provider', ageFrom: 27, ageTo: 40 },
    { stage: 5, key: 'freedom', name: 'Freedom', ageFrom: 41, ageTo: 99 },
] as const;

/**
 * Which life stage each asset class opens in.
 *
 * Declared per category rather than repeated across 25 asset definitions, so
 * there is one place to reason about "when can a player touch this":
 *
 *   Act 1 (school)   — deposits only. A 15-year-old cannot hold a demat account,
 *                      and the game says so out loud instead of hiding the door.
 *   Act 2 (college)  — equities, index/mutual funds and bonds, once the
 *                      emergency-fund gate is cleared.
 *   Act 3 (working)  — commodities.
 *   Act 4 (provider) — crypto, and leveraged products if they are ever built.
 */
export const UNLOCK_STAGE_BY_CATEGORY: Readonly<Record<string, LifeStage>> = {
    fd: 1,
    stock: 2,
    bond: 2,
    mutual_fund: 2,
    commodity: 3,
    crypto: 4,
};

/** Per-symbol exceptions to the category default. */
export const UNLOCK_STAGE_OVERRIDES: Readonly<Record<string, LifeStage>> = {
    // A stablecoin is still crypto, but it is the one that can be explained
    // without teaching speculation, so it arrives with the rest of the market.
    STBLC: 4,
    // Physical gold is the classic "safe haven" lesson and pairs with the
    // inflation module in Act 3.
    GOLD: 3,
};

export function unlockStageFor(symbol: string, category: string): LifeStage {
    return UNLOCK_STAGE_OVERRIDES[symbol] ?? UNLOCK_STAGE_BY_CATEGORY[category] ?? 2;
}

/**
 * Stage-aware unlock check that still honours the legacy level gate.
 *
 * Both fields are populated during the transition (dual-write, see
 * docs/story-mode-design.md §14.3); reads prefer stage when it is present so the
 * refactor can land in pieces without a flag day.
 */
export function isAssetUnlocked(
    asset: { unlockStage?: number | null; unlockLevel?: number | null },
    player: { stage?: number | null; level: number },
): boolean {
    if (asset.unlockStage != null && player.stage != null) {
        return player.stage >= asset.unlockStage;
    }
    return player.level >= (asset.unlockLevel ?? 1);
}

export function stageName(stage: number): string {
    return LIFE_STAGES.find((s) => s.stage === stage)?.name ?? 'Unknown';
}
