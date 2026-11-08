/**
 * The player's picture: their uploaded photo if they have one, otherwise the
 * little Roblox-ish face on their shirt colour. Used by the HUD card and the
 * profile panel so the two never disagree.
 */

import { useCustomizationStore } from '../stores/customization';

export default function PlayerAvatar({
    photo,
    size = 44,
    className = '',
}: {
    photo?: string | null;
    size?: number;
    className?: string;
}) {
    const color = useCustomizationStore((s) => s.bodyColor);
    const style = { width: size, height: size };

    if (photo) {
        return (
            <img
                src={photo}
                alt="Profile photo"
                style={style}
                className={`rounded-xl object-cover shadow-md shrink-0 ${className}`}
            />
        );
    }

    return (
        <div
            className={`rounded-xl flex items-center justify-center shadow-md shrink-0 ${className}`}
            style={{ ...style, background: `linear-gradient(160deg, ${color}, ${color}cc)` }}
        >
            <svg viewBox="0 0 40 40" style={{ width: size * 0.72, height: size * 0.72 }}>
                <circle cx="14" cy="16" r="3.2" fill="#0f172a" />
                <circle cx="26" cy="16" r="3.2" fill="#0f172a" />
                <path d="M12 25 Q20 32 28 25" stroke="#0f172a" strokeWidth="3" fill="none" strokeLinecap="round" />
            </svg>
        </div>
    );
}
