import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

export default function Landing() {
    return (
        <div className="bg-black min-h-screen overflow-x-hidden font-sans selection:bg-primary-500 selection:text-white">
            <Hero />
            <Marquee />
        </div>
    );
}

function Hero() {
    const sectionRef = useRef<HTMLElement>(null);
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        const handleScroll = () => {
            if (!sectionRef.current) return;
            const rect = sectionRef.current.getBoundingClientRect();
            const sectionHeight = sectionRef.current.offsetHeight;
            const windowHeight = window.innerHeight;
            
            // Progress goes from 0 (top of section) to 1 (scrolled by exactly windowHeight)
            // Wait, scroll range is 120vh - 100vh = 20vh.
            const scrollRange = sectionHeight - windowHeight;
            if (scrollRange > 0) {
                let p = -rect.top / scrollRange;
                p = Math.max(0, Math.min(1, p));
                setProgress(p);
            }
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        window.addEventListener('resize', handleScroll);
        handleScroll(); // init
        return () => {
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('resize', handleScroll);
        };
    }, []);

    const leftWords = ['LEARN', 'INVEST', 'TRADE', 'GROW'];
    const rightWords = ['EARN', 'SAVE', 'BUILD', 'PLAY'];

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const scaleFactor = isMobile ? 0.5 : 1;

    // Opacity: 0.35 -> 1.0
    const currentOpacity = 0.35 + progress * 0.65;

    return (
        <section ref={sectionRef} className="relative w-full h-[120vh] overflow-hidden" style={{ backgroundColor: '#EC612C' }}>
            {/* Top Navigation / CTA (added for game entry) */}
            <div className="absolute top-0 left-0 w-full p-6 flex justify-end z-50">
                <Link to="/login" className="px-6 py-2.5 bg-white text-black font-bold tracking-widest uppercase rounded-full shadow-xl hover:scale-105 transition-transform" style={{ fontFamily: '"Poppins", sans-serif', color: '#EC612C' }}>
                    Play Now
                </Link>
            </div>

            {/* B. Sticky text overlay (z-index 5) */}
            <div className="sticky top-0 h-screen w-full z-[5] pointer-events-none">
                {/* Title Stack */}
                <div className="absolute inset-0 flex items-start justify-center pt-[2vh] md:pt-[3vh]">
                    {/* Layer 0 (Back) */}
                    <h1 className="absolute select-none tracking-tight leading-[0.85] w-full text-center"
                        style={{ color: '#89CFF0', fontFamily: '"Bamboly Demo", sans-serif', fontSize: 'clamp(5.5rem, 25vw, 28rem)', transform: `translateY(${isMobile ? '18px' : '36px'})` }}>
                        FINCRAFT
                    </h1>
                    {/* Layer 1 (Gap) */}
                    <h1 className="absolute select-none tracking-tight leading-[0.85] w-full text-center"
                        style={{ color: '#EC612C', fontFamily: '"Bamboly Demo", sans-serif', fontSize: 'clamp(5.5rem, 25vw, 28rem)', transform: `translateY(${isMobile ? '12px' : '24px'})` }}>
                        FINCRAFT
                    </h1>
                    {/* Layer 2 (Middle) */}
                    <h1 className="absolute select-none tracking-tight leading-[0.85] w-full text-center"
                        style={{ color: '#90EE90', fontFamily: '"Bamboly Demo", sans-serif', fontSize: 'clamp(5.5rem, 25vw, 28rem)', transform: `translateY(${isMobile ? '6px' : '12px'})` }}>
                        FINCRAFT
                    </h1>
                    {/* Layer 3 (Front) */}
                    <h1 className="relative text-white select-none tracking-tight leading-[0.85] w-full text-center"
                        style={{ fontFamily: '"Bamboly Demo", sans-serif', fontSize: 'clamp(5.5rem, 25vw, 28rem)', transform: `translateY(0)` }}>
                        FINCRAFT
                    </h1>
                </div>

                {/* Side Words */}
                <div className="absolute inset-0 flex items-end justify-between px-[3vw] md:px-[6vw] bottom-[-8vh]">
                    {/* Left Column */}
                    <div className="flex flex-col gap-1 md:gap-2">
                        {leftWords.map((word, i) => {
                            const offset = -(60 + i * 40) * scaleFactor * (1 - progress);
                            return (
                                <span key={word} className="text-white/80 uppercase select-none font-medium"
                                      style={{ fontFamily: '"Poppins", sans-serif', fontSize: 'clamp(1.6rem, 7vw, 9rem)', lineHeight: 1.1, opacity: currentOpacity, transform: `translateX(${offset}px)`, transition: 'transform 0.05s linear' }}>
                                    {word}
                                </span>
                            );
                        })}
                    </div>
                    {/* Right Column */}
                    <div className="flex flex-col gap-1 md:gap-2 items-end text-right">
                        {rightWords.map((word, i) => {
                            const offset = +(60 + i * 40) * scaleFactor * (1 - progress);
                            return (
                                <span key={word} className="text-white/80 uppercase select-none font-medium"
                                      style={{ fontFamily: '"Poppins", sans-serif', fontSize: 'clamp(1.6rem, 7vw, 9rem)', lineHeight: 1.1, opacity: currentOpacity, transform: `translateX(${offset}px)`, transition: 'transform 0.05s linear' }}>
                                    {word}
                                </span>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* A. Character (z-index 10) */}
            <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
                <img 
                    src="https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260801_104316_80b428ea-dc99-4399-afb3-8ccb7b34b2d0.png&w=1280&q=85"
                    alt="FinCraft Hero Character"
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-auto max-w-none block"
                    style={{ height: '115%', maxHeight: '115%', minHeight: '80%' }}
                />
            </div>
        </section>
    );
}

function Marquee() {
    const text = 'LEARN · INVEST · TRADE · GROW · EARN · SAVE · BUILD · FINCRAFT · ';
    return (
        <section className="w-full bg-white overflow-hidden py-6 md:py-8">
            <div className="flex whitespace-nowrap animate-marquee-scroll">
                {[1, 2, 3, 4].map(i => (
                    <span key={i} className="shrink-0 uppercase select-none pr-[0.25em]" 
                          style={{ color: '#EC612C', fontFamily: '"Bamboly Demo", sans-serif', fontSize: 'clamp(2.5rem, 6vw, 5rem)', lineHeight: 1 }}>
                        {text}
                    </span>
                ))}
            </div>
        </section>
    );
}
