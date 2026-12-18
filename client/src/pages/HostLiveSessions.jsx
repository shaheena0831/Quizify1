import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Radio, PlusCircle, ExternalLink, Users } from 'lucide-react';
import { liveService, quizService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Table from '../components/Table';
import Modal from '../components/Modal';
import Select from '../components/Select';
import Input from '../components/Input';
import Loader from '../components/Loader';

const policyLabels = {
  unlimited: 'Unlimited Guest',
  one: '1 Attempt',
  two: '2 Attempts'
};

const HostLiveSessions = () => {
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [selectedQuizId, setSelectedQuizId] = useState('');
  const [attemptPolicy, setAttemptPolicy] = useState('unlimited');
  const [questionTimeLimit, setQuestionTimeLimit] = useState(30);
  const [creating, setCreating] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sessRes, quizRes] = await Promise.all([
        liveService.getHostSessions(),
        quizService.getQuizzes({ mine: 'true', limit: 50 })
      ]);
      setSessions(sessRes.data.data || []);
      const qList = quizRes.data.data || [];
      setQuizzes(qList);
      if (qList.length > 0 && !selectedQuizId) {
        setSelectedQuizId(qList[0]._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load live sessions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!selectedQuizId) return;
    setCreating(true);
    setError('');
    try {
      const res = await liveService.createSession({
        quizId: selectedQuizId,
        attemptPolicy,
        questionTimeLimit: Number(questionTimeLimit) || 30
      });
      setShowCreate(false);
      navigate(`/host/live/${res.data.data.pin}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to launch live session');
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
              Live Quiz Sessions
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Launch real-time multiplayer rooms with 6-digit PINs and custom attempt policies.
            </p>
          </div>
          <Button
            onClick={() => setShowCreate(true)}
            disabled={quizzes.length === 0}
            className="space-x-2"
          >
            <PlusCircle size={16} />
            <span>Host New Live Game</span>
          </Button>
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
          <Card>
            <Table
              headers={['Game PIN', 'Quiz', 'Policy', 'Timer', 'Participants', 'Status', 'Action']}
              data={sessions}
              emptyMessage="No live sessions launched yet. Click 'Host New Live Game' to begin!"
              renderRow={(s) => (
                <tr key={s._id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="px-6 py-4 font-mono text-base font-extrabold text-indigo-400 tracking-wider">
                    {s.pin}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-semibold text-slate-100">
                      {s.quiz?.title || 'Quiz'}
                    </div>
                    <div className="text-xs text-slate-400">
                      {s.quiz?.subject} • {s.quiz?.questionCount || 0} Qs
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant="info">{policyLabels[s.attemptPolicy] || s.attemptPolicy}</Badge>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-300">
                    {s.questionTimeLimit}s
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-200">
                    <span className="inline-flex items-center space-x-1">
                      <Users size={14} className="text-slate-400" />
                      <span>{s.participantCount}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      variant={
                        s.status === 'active'
                          ? 'success'
                          : s.status === 'waiting'
                          ? 'warning'
                          : 'secondary'
                      }
                      className="capitalize"
                    >
                      {s.status}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <Button
                      size="sm"
                      variant={s.status === 'finished' ? 'outline' : 'primary'}
                      onClick={() => navigate(`/host/live/${s.pin}`)}
                      className="space-x-1.5"
                    >
                      <ExternalLink size={13} />
                      <span>{s.status === 'finished' ? 'View Results' : 'Open Room'}</span>
                    </Button>
                  </td>
                </tr>
              )}
            />
          </Card>
        )}

        <Modal
          isOpen={showCreate}
          onClose={() => setShowCreate(false)}
          title="Host New Live Quiz"
        >
          <form onSubmit={handleCreateSession} className="space-y-4">
            <Select
              label="Select Quiz"
              value={selectedQuizId}
              onChange={(e) => setSelectedQuizId(e.target.value)}
              options={quizzes.map((q) => ({
                value: q._id,
                label: `${q.title} (${q.questionCount} Qs)`
              }))}
              required
            />

            <Select
              label="Attempt Policy"
              value={attemptPolicy}
              onChange={(e) => setAttemptPolicy(e.target.value)}
              options={[
                { value: 'unlimited', label: 'Unlimited Guest & Rejoin' },
                { value: 'one', label: '1 Attempt Per Participant' },
                { value: 'two', label: '2 Attempts Per Participant' }
              ]}
              required
            />

            <Input
              label="Time Limit Per Question (seconds)"
              type="number"
              min={5}
              max={300}
              value={questionTimeLimit}
              onChange={(e) => setQuestionTimeLimit(e.target.value)}
              required
            />

            <div className="flex justify-end space-x-3 pt-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="success" disabled={creating} className="space-x-1.5">
                <Radio size={15} />
                <span>{creating ? 'Creating...' : 'Create Room'}</span>
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
};

export default HostLiveSessions;
