import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Trophy, Target, BarChart3, Radio } from 'lucide-react';
import { attemptService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Table from '../components/Table';
import Badge from '../components/Badge';
import Loader from '../components/Loader';

const AttemptHistory = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadAttempts = async () => {
      setLoading(true);
      try {
        const res = await attemptService.getMyAttempts();
        setData(res.data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load attempt history');
      } finally {
        setLoading(false);
      }
    };
    loadAttempts();
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
            My Attempt History
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track your self-paced quiz scores, question accuracy, and live quiz placements.
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16">
            <Loader />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">Attempts</p>
                    <p className="text-2xl font-extrabold text-slate-100 mt-1">
                      {data?.summary?.totalAttempts || 0}
                    </p>
                  </div>
                  <History size={22} className="text-indigo-400" />
                </div>
              </Card>
              <Card>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">Avg Score</p>
                    <p className="text-2xl font-extrabold text-indigo-400 mt-1">
                      {data?.summary?.avgPercentage || 0}%
                    </p>
                  </div>
                  <BarChart3 size={22} className="text-indigo-400" />
                </div>
              </Card>
              <Card>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">Best Score</p>
                    <p className="text-2xl font-extrabold text-amber-400 mt-1">
                      {data?.summary?.bestPercentage || 0}%
                    </p>
                  </div>
                  <Trophy size={22} className="text-amber-400" />
                </div>
              </Card>
              <Card>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">Accuracy</p>
                    <p className="text-2xl font-extrabold text-emerald-400 mt-1">
                      {data?.summary?.accuracyRate || 0}%
                    </p>
                  </div>
                  <Target size={22} className="text-emerald-400" />
                </div>
              </Card>
            </div>

            <Card title="Self-Paced Quiz Attempts">
              <Table
                headers={['Quiz', 'Subject', 'Correct', 'Score', 'Percentage', 'Completed', 'Action']}
                data={data?.attempts || []}
                emptyMessage="No self-paced quiz attempts recorded yet."
                renderRow={(a) => (
                  <tr key={a._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-slate-100">
                      {a.quiz?.title || 'Deleted Quiz'}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-300">
                      {a.quiz?.subject || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-300">
                      {a.correctCount} / {a.totalQuestions}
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
                      {new Date(a.completedAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        to={`/attempts/${a._id}`}
                        className="text-xs font-semibold text-indigo-400 hover:underline"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                )}
              />
            </Card>

            <Card
              title="Live Game History"
              subtitle="Completed real-time multiplayer quiz competitions"
            >
              <Table
                headers={['Quiz', 'PIN', 'Rank', 'Points', 'Correct', 'Played On']}
                data={data?.liveAttempts || []}
                emptyMessage="You haven't completed any live quiz games yet."
                renderRow={(la) => (
                  <tr key={la._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-slate-100">
                      {la.quiz?.title || 'Live Quiz'}
                    </td>
                    <td className="px-6 py-4 text-xs font-mono text-indigo-300">
                      {la.liveSession?.pin || '-'}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={la.rank === 1 ? 'success' : 'info'}>
                        #{la.rank}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-sm font-bold text-emerald-400">
                      {la.score} pts
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-300">
                      {la.correctCount} / {la.totalQuestions}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-400">
                      <span className="inline-flex items-center space-x-1">
                        <Radio size={12} className="text-emerald-400" />
                        <span>{new Date(la.completedAt).toLocaleString()}</span>
                      </span>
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

export default AttemptHistory;
