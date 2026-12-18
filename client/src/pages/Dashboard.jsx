import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Trophy,
  Target,
  Radio,
  PlusCircle,
  Users,
  BarChart3,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { attemptService, quizService, adminService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Input from '../components/Input';
import Loader from '../components/Loader';
import Table from '../components/Table';

const StatCard = ({ title, value, subtitle, icon: Icon, color = 'text-indigo-400' }) => (
  <Card className="p-0">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{title}</p>
        <p className="text-3xl font-extrabold text-slate-100 mt-2">{value}</p>
        {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
      </div>
      <div className={`p-3 rounded-xl bg-slate-800/70 border border-slate-700/60 ${color}`}>
        <Icon size={22} />
      </div>
    </div>
  </Card>
);

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [studentData, setStudentData] = useState(null);
  const [hostAnalytics, setHostAnalytics] = useState(null);
  const [adminStats, setAdminStats] = useState(null);
  const [pinInput, setPinInput] = useState('');

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      try {
        if (user?.role === 'host') {
          const res = await quizService.getHostAnalytics();
          setHostAnalytics(res.data.data);
        } else if (user?.role === 'admin') {
          const res = await adminService.getStats();
          setAdminStats(res.data.data);
        } else {
          const res = await attemptService.getMyAttempts();
          setStudentData(res.data.data);
        }
      } catch (err) {
        console.error('Failed to load dashboard metrics:', err);
      } finally {
        setLoading(false);
      }
    };
    if (user) loadDashboard();
  }, [user]);

  const handleJoinLive = (e) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (cleaned) {
      navigate(`/live/join/${cleaned}`);
    } else {
      navigate('/live/join');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
                Welcome, {user?.name}
              </h1>
              <Badge variant="primary" className="capitalize">
                {user?.role}
              </Badge>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              {user?.role === 'host'
                ? 'Create assessments, launch live game rooms, and monitor learner performance.'
                : user?.role === 'admin'
                ? 'Monitor platform-wide engagement, host accounts, and quiz activity.'
                : 'Explore quizzes, track your accuracy, and compete in live quiz arenas.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {user?.role === 'host' && (
              <>
                <Link to="/host/quizzes/new">
                  <Button className="space-x-2">
                    <PlusCircle size={16} />
                    <span>Create Quiz</span>
                  </Button>
                </Link>
                <Link to="/host/live">
                  <Button variant="success" className="space-x-2">
                    <Radio size={16} />
                    <span>Launch Live</span>
                  </Button>
                </Link>
              </>
            )}
            {user?.role === 'admin' && (
              <Link to="/admin">
                <Button className="space-x-2">
                  <ShieldCheck size={16} />
                  <span>Open Admin Panel</span>
                </Button>
              </Link>
            )}
            {user?.role === 'student' && (
              <Link to="/quizzes">
                <Button className="space-x-2">
                  <BookOpen size={16} />
                  <span>Browse Quizzes</span>
                </Button>
              </Link>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-16">
            <Loader />
          </div>
        ) : user?.role === 'host' && hostAnalytics ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <StatCard
                title="My Quizzes"
                value={hostAnalytics.totalQuizzes}
                subtitle={`${hostAnalytics.publishedQuizzes} published • ${hostAnalytics.totalQuestions} questions`}
                icon={BookOpen}
              />
              <StatCard
                title="Total Attempts"
                value={hostAnalytics.totalAttempts}
                subtitle={`${hostAnalytics.passRate}% pass rate (≥50%)`}
                icon={Users}
                color="text-emerald-400"
              />
              <StatCard
                title="Average Score"
                value={`${hostAnalytics.avgPercentage}%`}
                subtitle="Across self-paced attempts"
                icon={BarChart3}
                color="text-amber-400"
              />
              <StatCard
                title="Live Sessions"
                value={hostAnalytics.totalLiveSessions}
                subtitle={`${hostAnalytics.totalLiveAttempts} live records`}
                icon={Radio}
                color="text-violet-400"
              />
            </div>

            <Card
              title="Top Performing Quizzes"
              subtitle="Aggregated self-paced attempt performance across your quiz library"
            >
              <Table
                headers={['Quiz Title', 'Subject', 'Difficulty', 'Attempts', 'Avg Score', 'Best Score']}
                data={hostAnalytics.topQuizzes || []}
                emptyMessage="No student attempts recorded yet. Share or publish your quizzes!"
                renderRow={(q) => (
                  <tr key={q._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-slate-100">{q.title}</td>
                    <td className="px-6 py-4 text-sm text-slate-300">{q.subject}</td>
                    <td className="px-6 py-4">
                      <Badge
                        variant={
                          q.difficulty === 'Easy'
                            ? 'success'
                            : q.difficulty === 'Hard'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {q.difficulty}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-200">{q.attempts}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-indigo-400">
                      {q.avgPercentage}%
                    </td>
                    <td className="px-6 py-4 text-sm text-emerald-400">{q.highestPercentage}%</td>
                  </tr>
                )}
              />
            </Card>
          </>
        ) : user?.role === 'admin' && adminStats ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <StatCard
                title="Total Users"
                value={adminStats.totalUsers}
                subtitle={`${adminStats.totalStudents} students • ${adminStats.totalHosts} hosts`}
                icon={Users}
              />
              <StatCard
                title="Active Hosts"
                value={`${adminStats.activeHosts} / ${adminStats.totalHosts}`}
                subtitle={`${adminStats.inactiveHosts} deactivated`}
                icon={ShieldCheck}
                color="text-emerald-400"
              />
              <StatCard
                title="Total Quizzes"
                value={adminStats.totalQuizzes}
                subtitle={`${adminStats.publishedQuizzes} published`}
                icon={BookOpen}
                color="text-violet-400"
              />
              <StatCard
                title="Completed Attempts"
                value={adminStats.totalAttempts}
                subtitle={`Avg ${adminStats.avgPlatformPercentage}% • ${adminStats.totalLiveSessions} live games`}
                icon={Trophy}
                color="text-amber-400"
              />
            </div>

            <Card
              title="Administrator Quick Controls"
              subtitle="Manage host permissions and inspect global attempt logs."
            >
              <div className="flex flex-wrap gap-3">
                <Link to="/admin">
                  <Button className="space-x-2">
                    <span>Manage Hosts & View Global Logs</span>
                    <ArrowRight size={16} />
                  </Button>
                </Link>
                <Link to="/quizzes">
                  <Button variant="outline">Browse All Quizzes</Button>
                </Link>
              </div>
            </Card>
          </div>
        ) : (
          <>
            {/* Student Quick Join Live Bar */}
            <Card
              title="Join a Live Quiz Session"
              subtitle="Enter a 6-digit Game PIN provided by your host to compete in real time."
            >
              <form onSubmit={handleJoinLive} className="flex flex-col sm:flex-row gap-3 max-w-xl">
                <Input
                  placeholder="Enter 6-digit PIN (e.g. 482910)"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  maxLength={6}
                />
                <Button type="submit" variant="success" className="sm:w-44 shrink-0 space-x-2">
                  <Radio size={16} />
                  <span>Join Game</span>
                </Button>
              </form>
            </Card>

            {/* Student KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <StatCard
                title="Quizzes Completed"
                value={studentData?.summary?.totalAttempts || 0}
                subtitle={`${studentData?.summary?.liveGamesPlayed || 0} live games played`}
                icon={BookOpen}
              />
              <StatCard
                title="Average Score"
                value={`${studentData?.summary?.avgPercentage || 0}%`}
                subtitle="Self-paced assessments"
                icon={BarChart3}
                color="text-indigo-400"
              />
              <StatCard
                title="Best Score"
                value={`${studentData?.summary?.bestPercentage || 0}%`}
                subtitle="Personal high mark"
                icon={Trophy}
                color="text-amber-400"
              />
              <StatCard
                title="Question Accuracy"
                value={`${studentData?.summary?.accuracyRate || 0}%`}
                subtitle={`${studentData?.summary?.totalCorrect || 0} / ${
                  studentData?.summary?.totalQuestionsAnswered || 0
                } correct`}
                icon={Target}
                color="text-emerald-400"
              />
            </div>

            {/* Recent Attempts */}
            <Card
              title="Recent Quiz Attempts"
              subtitle="Review your latest self-paced submissions and explanations"
              footer={
                <div className="flex justify-end">
                  <Link
                    to="/attempts"
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 inline-flex items-center space-x-1"
                  >
                    <span>View full attempt history</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              }
            >
              <Table
                headers={['Quiz', 'Subject', 'Score', 'Percentage', 'Date', 'Review']}
                data={(studentData?.attempts || []).slice(0, 5)}
                emptyMessage="You haven't taken any quizzes yet. Browse the catalog to begin!"
                renderRow={(a) => (
                  <tr key={a._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-slate-100">
                      {a.quiz?.title || 'Deleted Quiz'}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-300">
                      {a.quiz?.subject || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-200">
                      {a.score} / {a.totalMarks}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={a.percentage >= 50 ? 'success' : 'warning'}>
                        {a.percentage}%
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-400">
                      {new Date(a.completedAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        to={`/attempts/${a._id}`}
                        className="text-xs font-semibold text-indigo-400 hover:underline"
                      >
                        View Result
                      </Link>
                    </td>
                  </tr>
                )}
              />
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
