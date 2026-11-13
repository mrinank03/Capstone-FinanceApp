/**
 * Narrator character art, with the emoji as a fallback for any narrator
 * without a portrait. Every place a narrator's face appears goes through here,
 * so new art only has to be registered once.
 */

export const NARRATOR_PORTRAITS: Record<string, string> = {
    fin: '/narrators/fin.png',
    benny: '/narrators/benny.png',
    milo: '/narrators/milo.png',
    rex: '/narrators/rex.png',
};

export function narratorPortrait(id: string | undefined): string | null {
    return (id && NARRATOR_PORTRAITS[id]) || null;
}

/**
 * Face-only crop of the full-body art, for small square avatar boxes. The
 * portraits are full figures, so the image is zoomed and anchored to the top
 * to frame the head rather than shrinking the whole body into a thumbnail.
 */
export default function NarratorAvatar({
    id,
    fallback,
    className = '',
}: {
    id: string | undefined;
    fallback: string;
    className?: string;
}) {
    const src = narratorPortrait(id);
    if (!src) return <span className={className}>{fallback}</span>;
    return (
        <span className={`block overflow-hidden ${className}`}>
            <img src={src} alt="" draggable={false} className="w-full h-full object-cover object-top scale-[1.6] origin-top" />
        </span>
    );
}
