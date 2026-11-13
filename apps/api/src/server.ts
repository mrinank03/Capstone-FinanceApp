/**
 * FinCraft API Server
 * 
 * Main Express server with all middleware and routes.
 */

import dotenv from 'dotenv';
import path from 'path';

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

// Routes
import authRoutes from './routes/auth';
import userRoutes from './routes/user';
import portfolioRoutes from './routes/portfolio';
import investRoutes from './routes/invest';
import shopRoutes from './routes/shop';
import quizRoutes from './routes/quiz';
import feedbackRoutes from './routes/feedback';
import eventsRoutes from './routes/events';
import simRoutes from './routes/simulation';
import learnRoutes from './routes/learn';
import achievementRoutes from './routes/achievements';
import progressionRoutes from './routes/progression';
import bankRoutes from './routes/bank';
import loanRoutes from './routes/loans';
import propertyRoutes from './routes/property';
import sipRoutes from './routes/sip';
import questRoutes from './routes/quests';
import miniGameRoutes from './routes/minigames';
import jobRoutes from './routes/jobs';
import careerRoutes from './routes/career';
import taxRoutes from './routes/tax';
import newsRoutes from './routes/news';
import fuelRoutes from './routes/fuel';
import dealershipRoutes from './routes/dealership';

// Middleware
import { errorHandler } from './middleware/error-handler';
import { requestLogger } from './middleware/request-logger';

const app = express();
const PORT = process.env.API_PORT || 3001;

// ===========================================
// GLOBAL MIDDLEWARE
// ===========================================

// Security headers
app.use(helmet());

// CORS configuration
app.use(cors({
    origin: process.env.WEB_URL || 'http://localhost:5173',
    credentials: true,
}));

// Parse JSON bodies. 10 KB everywhere except the profile-photo upload, which
// carries a small image as a data: URL and gets a larger cap of its own rather
// than raising the limit for every route.
const jsonDefault = express.json({ limit: '10kb' });
const jsonAvatar = express.json({ limit: '128kb' });
app.use((req, res, next) =>
    (req.path === '/api/user/avatar' ? jsonAvatar : jsonDefault)(req, res, next)
);

// Parse cookies
app.use(cookieParser());

// Request logging
app.use(requestLogger);

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
    message: { success: false, error: 'Too many requests, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});

if (process.env.NODE_ENV === 'production') {
    app.use('/api', limiter);
}

// ===========================================
// HEALTH CHECK
// ===========================================

app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || '0.1.0',
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
    });
});

// ===========================================
// API ROUTES
// ===========================================

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/invest', investRoutes);
app.use('/api/shop', shopRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/sim', simRoutes);
app.use('/api/learn', learnRoutes);
app.use('/api/achievements', achievementRoutes);
app.use('/api/progression', progressionRoutes);
app.use('/api/bank', bankRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/property', propertyRoutes);
app.use('/api/sip', sipRoutes);
app.use('/api/quests', questRoutes);
app.use('/api/minigames', miniGameRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/career', careerRoutes);
app.use('/api/tax', taxRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/fuel', fuelRoutes);
app.use('/api/dealership', dealershipRoutes);

// ===========================================
// ERROR HANDLING
// ===========================================

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint not found',
        path: req.path,
    });
});

// Global error handler
app.use(errorHandler);

// ===========================================
// SERVER START
// ===========================================

app.listen(PORT, () => {
    console.log(`FinCraft API running on http://localhost:${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
