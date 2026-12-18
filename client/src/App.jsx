import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import QuizLibrary from './pages/QuizLibrary';
import TakeQuiz from './pages/TakeQuiz';
import QuizResult from './pages/QuizResult';
import AttemptHistory from './pages/AttemptHistory';
import HostQuizzes from './pages/HostQuizzes';
import QuizBuilder from './pages/QuizBuilder';
import HostLiveSessions from './pages/HostLiveSessions';
import HostLiveRoom from './pages/HostLiveRoom';
import JoinLiveQuiz from './pages/JoinLiveQuiz';
import AdminDashboard from './pages/AdminDashboard';
import NotFound from './pages/NotFound';

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          {/* Public Authentication & Live Guest Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/live/join" element={<JoinLiveQuiz />} />
          <Route path="/live/join/:pin" element={<JoinLiveQuiz />} />

          {/* Shared Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/quizzes"
            element={
              <ProtectedRoute>
                <QuizLibrary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/quizzes/:id/take"
            element={
              <ProtectedRoute>
                <TakeQuiz />
              </ProtectedRoute>
            }
          />
          <Route
            path="/attempts"
            element={
              <ProtectedRoute>
                <AttemptHistory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/attempts/:id"
            element={
              <ProtectedRoute>
                <QuizResult />
              </ProtectedRoute>
            }
          />

          {/* Host & Admin Routes */}
          <Route
            path="/host/quizzes"
            element={
              <ProtectedRoute allowedRoles={['host', 'admin']}>
                <HostQuizzes />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/quizzes/new"
            element={
              <ProtectedRoute allowedRoles={['host', 'admin']}>
                <QuizBuilder />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/quizzes/:id/edit"
            element={
              <ProtectedRoute allowedRoles={['host', 'admin']}>
                <QuizBuilder />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/live"
            element={
              <ProtectedRoute allowedRoles={['host', 'admin']}>
                <HostLiveSessions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/host/live/:pin"
            element={
              <ProtectedRoute allowedRoles={['host', 'admin']}>
                <HostLiveRoom />
              </ProtectedRoute>
            }
          />

          {/* Admin Only Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Default Redirects */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* 404 Route */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
