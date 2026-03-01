/**
 * Learning Center Page
 * Educational content about trading, investing, and market concepts
 * AI-powered topic generation via Gemini
 */

import { useState, useEffect } from 'react';
import { BookOpen, TrendingUp, Shield, Sparkles, Lock, CheckCircle, Wand2, RefreshCw, AlertCircle } from 'lucide-react';
import { useGameStore } from '../stores/game';
import { api } from '../services/api';

// Import types
import type { LearningModule } from '@fincraft/shared';

// Extended module type with optional AI flag
interface LearnModule extends LearningModule {
    isAI?: boolean;
}

// Learning modules data (will be moved to shared package after it's built)
const LEARNING_MODULES: LearnModule[] = [
    {
        id: 'basics-buying-selling',
        title: 'Buying and Selling Basics',
        description: 'Learn the fundamentals of buying and selling stocks and other investments.',
        category: 'basics',
        difficulty: 'beginner',
        unlockLevel: 1,
        isLocked: false,
        content: [
            {
                type: 'text',
                title: 'What is Buying?',
                content: 'When you buy a stock, you\'re purchasing a small piece of ownership in a company. You become a shareholder! The price you pay is determined by what other people are willing to sell for at that moment.',
            },
            {
                type: 'example',
                content: 'If NovaTech (NOVA) costs 250 coins per share and you buy 4 shares, you\'ll pay 1,000 coins total. If the price goes up to 300 coins, your investment is now worth 1,200 coins!',
            },
            {
                type: 'text',
                title: 'What is Selling?',
                content: 'Selling means exchanging your stocks back for cash. You might sell to take profits when prices are high, or to cut losses when prices are falling.',
            },
            {
                type: 'tip',
                content: '💡 Tip: Don\'t panic sell during small dips! Successful investors think long-term.',
            },
        ],
    },
    {
        id: 'market-bull-bear',
        title: 'Bull Markets and Bear Markets',
        description: 'Understand what bull and bear markets are.',
        category: 'market',
        difficulty: 'beginner',
        unlockLevel: 2,
        isLocked: false,
        content: [
            {
                type: 'text',
                title: 'What is a Bull Market?',
                content: 'A bull market is when stock prices are rising overall and investor confidence is high. Bulls attack upward!',
            },
            {
                type: 'text',
                title: 'What is a Bear Market?',
                content: 'A bear market is when stock prices are falling overall. Bears swipe downward!',
            },
        ],
    },
];

const TRADING_CONCEPTS = {
    bull_market: {
        title: 'Bull Market',
        definition: 'A market condition where prices are rising, characterized by optimism.',
        relatedTerms: ['uptrend', 'growth'],
    },
    bear_market: {
        title: 'Bear Market',
        definition: 'A market condition where prices fall 20% or more, characterized by pessimism.',
        relatedTerms: ['downtrend', 'recession'],
    },
    diversification: {
        title: 'Diversification',
        definition: 'Spreading investments across different assets to reduce risk.',
        relatedTerms: ['portfolio', 'risk management'],
    },
};

interface ModuleProgress {
    [moduleId: string]: boolean;
}

export default function Learn() {
    const { gameState } = useGameStore();
    const [selectedModule, setSelectedModule] = useState<string | null>(null);
    const [completedModules, setCompletedModules] = useState<ModuleProgress>({});
    const [selectedCategory, setSelectedCategory] = useState<string>('all');

    // AI topic generation state
    const [aiTopics, setAiTopics] = useState<LearnModule[]>([]);
    const [isGeneratingAI, setIsGeneratingAI] = useState(false);
    const [aiError, setAiError] = useState<string | null>(null);
    const [aiGenerated, setAiGenerated] = useState(false);

    useEffect(() => {
        // Load completed modules from localStorage
        const saved = localStorage.getItem('completedModules');
        if (saved) {
            setCompletedModules(JSON.parse(saved));
        }
        // Load cached AI topics from sessionStorage
        const cachedAI = sessionStorage.getItem('aiLearnTopics');
        if (cachedAI) {
            try {
                const parsed = JSON.parse(cachedAI);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    setAiTopics(parsed);
                    setAiGenerated(true);
                }
            } catch {
                // ignore bad cache
            }
        }
    }, []);

    const generateAITopics = async () => {
        setIsGeneratingAI(true);
        setAiError(null);
        try {
            const res = await api.get('/api/learn/topics', {
                params: { category: selectedCategory, count: 4 },
            });
            const { topics } = res.data.data as { topics: any[] };
            if (topics.length === 0) {
                setAiError('AI could not generate topics right now. Try again later.');
            } else {
                const mapped: LearnModule[] = topics.map((t: any) => ({
                    ...t,
                    isLocked: false,
                    completionReward: 50,
                    isAI: true,
                }));
                setAiTopics(mapped);
                setAiGenerated(true);
                sessionStorage.setItem('aiLearnTopics', JSON.stringify(mapped));
            }
        } catch (err: any) {
            setAiError(err.response?.data?.error || 'Failed to generate AI topics. Check your connection.');
        } finally {
            setIsGeneratingAI(false);
        }
    };

    const refreshAITopics = () => {
        sessionStorage.removeItem('aiLearnTopics');
        setAiTopics([]);
        setAiGenerated(false);
        generateAITopics();
    };


    const markModuleComplete = (moduleId: string) => {
        const updated = { ...completedModules, [moduleId]: true };
        setCompletedModules(updated);
        localStorage.setItem('completedModules', JSON.stringify(updated));
    };

    const userLevel = gameState?.level || 1;

    const getCategoryIcon = (category: string) => {
        switch (category) {
            case 'basics': return <BookOpen className="w-5 h-5" />;
            case 'trading': return <TrendingUp className="w-5 h-5" />;
            case 'investing': return <Sparkles className="w-5 h-5" />;
            case 'market': return <TrendingUp className="w-5 h-5" />;
            case 'risk': return <Shield className="w-5 h-5" />;
            default: return <BookOpen className="w-5 h-5" />;
        }
    };

    const getDifficultyColor = (difficulty: string) => {
        switch (difficulty) {
            case 'beginner': return 'text-green-600 bg-green-100';
            case 'intermediate': return 'text-yellow-600 bg-yellow-100';
            case 'advanced': return 'text-red-600 bg-red-100';
            default: return 'text-gray-600 bg-gray-100';
        }
    };

    const categories = [
        { value: 'all', label: 'All Topics' },
        { value: 'basics', label: 'Basics' },
        { value: 'trading', label: 'Trading' },
        { value: 'investing', label: 'Investing' },
        { value: 'market', label: 'Markets' },
        { value: 'risk', label: 'Risk Management' },
    ];

    const filteredModules = LEARNING_MODULES.filter(module => 
        selectedCategory === 'all' || module.category === selectedCategory
    );

    const filteredAITopics = aiTopics.filter(t =>
        selectedCategory === 'all' || t.category === selectedCategory
    );

    const allModules = [...filteredModules, ...filteredAITopics];

    const selectedModuleData = selectedModule
        ? allModules.find(m => m.id === selectedModule)
        : null;

    return (
        <div className="max-w-7xl mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-8 text-white">
                <div className="flex items-center gap-3 mb-4">
                    <BookOpen className="w-10 h-10" />
                    <h1 className="text-3xl font-bold">Learning Center</h1>
                </div>
                <p className="text-blue-100 text-lg">
                    Master the fundamentals of investing, trading, and financial markets
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                    <div className="bg-white/20 rounded-lg px-4 py-2">
                        <span className="font-semibold">Your Level: {userLevel}</span>
                    </div>
                    <div className="bg-white/20 rounded-lg px-4 py-2">
                        <span className="font-semibold">
                            Completed: {Object.keys(completedModules).length}/{LEARNING_MODULES.length + aiTopics.length}
                        </span>
                    </div>
                    {/* AI Generate Button */}
                    <button
                        onClick={aiGenerated ? refreshAITopics : generateAITopics}
                        disabled={isGeneratingAI}
                        className="flex items-center gap-2 bg-white/20 hover:bg-white/30 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg px-4 py-2 font-semibold transition-colors"
                    >
                        {isGeneratingAI ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                            <Wand2 className="w-4 h-4" />
                        )}
                        {isGeneratingAI
                            ? 'Generating…'
                            : aiGenerated
                            ? 'Refresh AI Topics'
                            : 'Generate AI Topics'}
                    </button>
                </div>
                {/* AI error */}
                {aiError && (
                    <div className="mt-3 flex items-center gap-2 bg-red-500/30 rounded-lg px-4 py-2 text-sm">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{aiError}</span>
                    </div>
                )}
            </div>

            {/* Category Filter */}
            <div className="flex gap-2 overflow-x-auto pb-2">
                {categories.map(cat => (
                    <button
                        key={cat.value}
                        onClick={() => {
                            setSelectedCategory(cat.value);
                            setSelectedModule(null);
                        }}
                        className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                            selectedCategory === cat.value
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300'
                        }`}
                    >
                        {cat.label}
                    </button>
                ))}
            </div>

            {/* Main Content */}
            <div className="grid lg:grid-cols-3 gap-6">
                {/* Module List */}
                <div className="lg:col-span-1 space-y-3">
                    <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                        Learning Modules
                    </h2>
                    {allModules.map(module => {
                        const isLocked = module.unlockLevel > userLevel;
                        const isCompleted = completedModules[module.id];
                        const isSelected = selectedModule === module.id;

                        return (
                            <button
                                key={module.id}
                                onClick={() => !isLocked && setSelectedModule(module.id)}
                                disabled={isLocked}
                                className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                                    isSelected
                                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                                        : isLocked
                                        ? 'border-gray-200 bg-gray-50 opacity-60 cursor-not-allowed dark:bg-gray-800 dark:border-gray-700'
                                        : 'border-gray-200 bg-white hover:border-blue-300 hover:shadow-md dark:bg-gray-900 dark:border-gray-700'
                                }`}
                            >
                                <div className="flex items-start justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        {getCategoryIcon(module.category)}
                                        {isCompleted && (
                                            <CheckCircle className="w-5 h-5 text-green-600" />
                                        )}
                                        {isLocked && (
                                            <Lock className="w-5 h-5 text-gray-400" />
                                        )}
                                        {(module as LearnModule).isAI && (
                                            <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 font-semibold">
                                                <Wand2 className="w-3 h-3" />AI
                                            </span>
                                        )}
                                    </div>
                                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${getDifficultyColor(module.difficulty)}`}>
                                        {module.difficulty}
                                    </span>
                                </div>
                                <h3 className="font-bold text-gray-900 dark:text-white mb-1">
                                    {module.title}
                                </h3>
                                <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                                    {module.description}
                                </p>
                                {isLocked && (
                                    <p className="text-xs text-gray-500 mt-2">
                                        🔒 Unlocks at Level {module.unlockLevel}
                                    </p>
                                )}
                            </button>
                        );
                    })}
                    {/* Empty state when no AI topics yet */}
                    {!aiGenerated && !isGeneratingAI && (
                        <div className="mt-4 p-4 rounded-xl border-2 border-dashed border-purple-300 dark:border-purple-700 text-center">
                            <Wand2 className="w-8 h-8 text-purple-400 mx-auto mb-2" />
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                                Click <strong>Generate AI Topics</strong> to get personalised modules for your level!
                            </p>
                        </div>
                    )}
                    {isGeneratingAI && (
                        <div className="mt-4 p-4 rounded-xl border-2 border-purple-200 dark:border-purple-800 text-center animate-pulse">
                            <RefreshCw className="w-8 h-8 text-purple-400 mx-auto mb-2 animate-spin" />
                            <p className="text-sm text-purple-600 dark:text-purple-400">
                                Gemini is crafting topics for you…
                            </p>
                        </div>
                    )}
                </div>

                {/* Module Content */}
                <div className="lg:col-span-2">
                    {selectedModuleData ? (
                        <div className="bg-white dark:bg-gray-900 rounded-xl border-2 border-gray-200 dark:border-gray-700 p-8">
                            <div className="mb-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                                        {selectedModuleData.title}
                                    </h2>
                                    <div className="flex items-center gap-2">
                                        {(selectedModuleData as LearnModule).isAI && (
                                            <span className="flex items-center gap-1 text-xs px-3 py-1 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 font-semibold">
                                                <Wand2 className="w-3 h-3" />
                                                AI Generated
                                            </span>
                                        )}
                                        {completedModules[selectedModuleData.id] && (
                                            <div className="flex items-center gap-2 text-green-600">
                                                <CheckCircle className="w-5 h-5" />
                                                <span className="font-medium">Completed</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <p className="text-gray-600 dark:text-gray-400">
                                    {selectedModuleData.description}
                                </p>
                            </div>

                            {/* Content Sections */}
                            <div className="space-y-6">
                                {selectedModuleData.content.map((section, index) => (
                                    <div key={index}>
                                        {section.type === 'text' && (
                                            <div>
                                                {section.title && (
                                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                                                        {section.title}
                                                    </h3>
                                                )}
                                                <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
                                                    {section.content}
                                                </p>
                                            </div>
                                        )}
                                        {section.type === 'example' && (
                                            <div className="bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500 p-4 rounded">
                                                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                                                    <span className="font-bold text-blue-700 dark:text-blue-400">Example: </span>
                                                    {section.content}
                                                </p>
                                            </div>
                                        )}
                                        {section.type === 'tip' && (
                                            <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-500 p-4 rounded">
                                                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                                                    {section.content}
                                                </p>
                                            </div>
                                        )}
                                        {section.type === 'warning' && (
                                            <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 p-4 rounded">
                                                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                                                    {section.content}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* Mark Complete Button */}
                            {!completedModules[selectedModuleData.id] && (
                                <button
                                    onClick={() => markModuleComplete(selectedModuleData.id)}
                                    className="mt-8 w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
                                >
                                    <CheckCircle className="w-5 h-5" />
                                    Mark as Complete
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="bg-white dark:bg-gray-900 rounded-xl border-2 border-gray-200 dark:border-gray-700 p-12 text-center">
                            <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                                Select a Module to Start Learning
                            </h3>
                            <p className="text-gray-600 dark:text-gray-400">
                                Choose a learning module from the list to begin your financial education journey
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Trading Concepts Reference */}
            <div className="bg-white dark:bg-gray-900 rounded-xl border-2 border-gray-200 dark:border-gray-700 p-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                    Quick Reference: Key Trading Concepts
                </h2>
                <div className="grid md:grid-cols-2 gap-4">
                    {Object.values(TRADING_CONCEPTS).map((concept, index) => (
                        <div key={index} className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                            <h3 className="font-bold text-gray-900 dark:text-white mb-2">
                                {concept.title}
                            </h3>
                            <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                                {concept.definition}
                            </p>
                            <div className="flex flex-wrap gap-1">
                                {concept.relatedTerms.map((term, i) => (
                                    <span
                                        key={i}
                                        className="text-xs px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded"
                                    >
                                        {term}
                                    </span>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
