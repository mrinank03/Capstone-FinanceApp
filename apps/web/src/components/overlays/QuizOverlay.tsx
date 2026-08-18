/**
 * Quiz Overlay — Wraps the existing Quiz.tsx component
 * Does NOT rewrite quiz logic — reuses it as-is with overlay styling
 */

import Quiz from '../../pages/Quiz';

export default function QuizOverlay({ onClose: _onClose }: { onClose: () => void }) {
    return (
        <div className="quiz-overlay-wrapper">
            <Quiz />
        </div>
    );
}
