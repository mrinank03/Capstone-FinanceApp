import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './stores/auth';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import Portfolio from './pages/PortfolioNew';
import Shop from './pages/Shop';
import Quiz from './pages/Quiz';
import Feedback from './pages/Feedback';
import Events from './pages/Events';
import ParentDashboard from './pages/ParentDashboard';
import Learn from './pages/Learn';

// Layouts
import Layout from './components/Layout';
import GameLayout from './components/GameLayout';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { user, isLoading } = useAuthStore();

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return <>{children}</>;
}

function App() {
    const { user } = useAuthStore();

    return (
        <BrowserRouter>
            <Routes>
                {/* Public routes */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />

                {/* Game route — the primary isometric city experience */}
                <Route
                    path="/play"
                    element={
                        <ProtectedRoute>
                            <GameLayout />
                        </ProtectedRoute>
                    }
                />

                {/* Landing page for unauthenticated users */}
                <Route
                    path="/"
                    element={
                        user ? <Navigate to="/play" replace /> : <Landing />
                    }
                />

                {/* Classic dashboard routes (preserved for backwards compat) */}
                <Route
                    path="/classic"
                    element={
                        <ProtectedRoute>
                            <Layout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<Dashboard />} />
                    <Route path="parent" element={<ParentDashboard />} />
                    <Route path="portfolio" element={<Portfolio />} />
                    <Route path="shop" element={<Shop />} />
                    <Route path="quiz" element={<Quiz />} />
                    <Route path="learn" element={<Learn />} />
                    <Route path="feedback" element={<Feedback />} />
                    <Route path="events" element={<Events />} />
                </Route>

                {/* Parent dashboard */}
                <Route
                    path="/parent"
                    element={
                        <ProtectedRoute>
                            <Layout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<ParentDashboard />} />
                </Route>

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
