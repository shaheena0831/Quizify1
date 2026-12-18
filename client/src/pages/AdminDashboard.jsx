import React, { useEffect, useState, useCallback } from 'react';
import {
  Users,
  ShieldCheck,
  BookOpen,
  Trophy,
  UserPlus,
  Trash2,
  Power
} from 'lucide-react';
import { adminService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Table from '../components/Table';
import SearchBar from '../components/SearchBar';
import Select from '../components/Select';
import Pagination from '../components/Pagination';
import Modal from '../components/Modal';
import Input from '../components/Input';
import ConfirmDialog from '../components/ConfirmDialog';
import Loader from '../components/Loader';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [hosts, setHosts] = useState([]);
  const [hostSearch, setHostSearch] = useState('');
  const [hostStatus, setHostStatus] = useState('');

  const [attempts, setAttempts] = useState([]);
  const [attemptsMeta, setAttemptsMeta] = useState({ page: 1, totalPages: 1 });
  const [attemptSearch, setAttemptSearch] = useState('');
  const [attemptPage, setAttemptPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create Host Modal
  const [showCreateHost, setShowCreateHost] = useState(false);
  const [newHost, setNewHost] = useState({ name: '', email: '', password: '' });
  const [creatingHost, setCreatingHost] = useState(false);

  // Delete Host Confirm
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadStatsAndHosts = useCallback(async () => {
    try {
      const [statsRes, hostsRes] = await Promise.all([
        adminService.getStats(),
        adminService.getHosts({ search: hostSearch, status: hostStatus })
      ]);
      setStats(statsRes.data.data);
      setHosts(hostsRes.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin overview');
    }
  }, [hostSearch, hostStatus]);

  const loadAttempts = useCallback(async () => {
    try {
      const res = await adminService.getGlobalAttempts({
        page: attemptPage,
        limit: 8,
        search: attemptSearch
      });
      setAttempts(res.data.data || []);
      setAttemptsMeta(res.data.meta || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load global attempts');
    }
  }, [attemptPage, attemptSearch]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([loadStatsAndHosts(), loadAttempts()]);
      setLoading(false);
    };
    init();
  }, [loadStatsAndHosts, loadAttempts]);

  const handleCreateHost = async (e) => {
    e.preventDefault();
    setCreatingHost(true);
    setError('');
    try {
      await adminService.createHost(newHost);
      setNewHost({ name: '', email: '', password: '' });
      setShowCreateHost(false);
      await loadStatsAndHosts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create host account');
    } finally {
      setCreatingHost(false);
    }
  };

  const handleToggleHost = async (hostId) => {
    try {
      await adminService.toggleHostStatus(hostId);
      await loadStatsAndHosts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to toggle host status');
    }
  };

  const handleDeleteHost = async () => {
    if (!deleteTarget) return;
    try {
      await adminService.deleteHost(deleteTarget._id);
      setDeleteTarget(null);
      await loadStatsAndHosts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete host');
      setDeleteTarget(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
              Administrator Dashboard
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Platform-wide telemetry, host lifecycle management, and global attempt logs.
            </p>
          </div>
          <Button onClick={() => setShowCreateHost(true)} className="space-x-2">
            <UserPlus size={16} />
            <span>Create Host Account</span>
          </Button>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {loading && !stats ? (
          <div className="py-16">
            <Loader />
          </div>
        ) : (
          <>
            {/* Platform Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">Total Users</p>
                    <p className="text-3xl font-extrabold text-slate-100 mt-1">
                      {stats?.totalUsers || 0}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {stats?.totalStudents || 0} students
                    </p>
                  </div>
                  <Users size={22} className="text-indigo-400" />
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">Host Accounts</p>
                    <p className="text-3xl font-extrabold text-emerald-400 mt-1">
                      {stats?.totalHosts || 0}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {stats?.activeHosts || 0} active • {stats?.inactiveHosts || 0} inactive
                    </p>
                  </div>
                  <ShieldCheck size={22} className="text-emerald-400" />
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">Total Quizzes</p>
                    <p className="text-3xl font-extrabold text-violet-400 mt-1">
                      {stats?.totalQuizzes || 0}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {stats?.publishedQuizzes || 0} published
                    </p>
                  </div>
                  <BookOpen size={22} className="text-violet-400" />
                </div>
              </Card>

              <Card>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">
                      Completed Attempts
                    </p>
                    <p className="text-3xl font-extrabold text-amber-400 mt-1">
                      {stats?.totalAttempts || 0}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Avg {stats?.avgPlatformPercentage || 0}% • {stats?.totalLiveSessions || 0}{' '}
                      live games
                    </p>
                  </div>
                  <Trophy size={22} className="text-amber-400" />
                </div>
              </Card>
            </div>

            {/* Host Management */}
            <Card
              title="Host Management"
              subtitle="Activate, deactivate, create, or delete quiz creator accounts."
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
                <div className="sm:col-span-2">
                  <SearchBar
                    value={hostSearch}
                    onChange={(e) => setHostSearch(e.target.value)}
                    placeholder="Search hosts by name or email..."
                  />
                </div>
                <Select
                  value={hostStatus}
                  onChange={(e) => setHostStatus(e.target.value)}
                  placeholder="All Statuses"
                  options={[
                    { value: 'active', label: 'Active Only' },
                    { value: 'inactive', label: 'Inactive Only' }
                  ]}
                />
              </div>

              <Table
                headers={['Name', 'Email', 'Quizzes', 'Live Rooms', 'Status', 'Actions']}
                data={hosts}
                emptyMessage="No host accounts found."
                renderRow={(h) => (
                  <tr key={h._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-slate-100">
                      {h.name}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-300">{h.email}</td>
                    <td className="px-6 py-4 text-sm text-slate-200">{h.quizCount || 0}</td>
                    <td className="px-6 py-4 text-sm text-slate-200">
                      {h.liveSessionCount || 0}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={h.isActive ? 'success' : 'danger'}>
                        {h.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        <Button
                          size="sm"
                          variant={h.isActive ? 'secondary' : 'success'}
                          onClick={() => handleToggleHost(h._id)}
                          className="space-x-1"
                        >
                          <Power size={13} />
                          <span>{h.isActive ? 'Deactivate' : 'Activate'}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setDeleteTarget(h)}
                          title="Delete Host"
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )}
              />
            </Card>

            {/* Global Attempt Logs */}
            <Card
              title="Global Quiz Attempt Logs"
              subtitle="Audit completed self-paced quiz submissions across all students."
            >
              <div className="max-w-md mb-5">
                <SearchBar
                  value={attemptSearch}
                  onChange={(e) => {
                    setAttemptSearch(e.target.value);
                    setAttemptPage(1);
                  }}
                  placeholder="Filter by student or quiz title..."
                />
              </div>

              <Table
                headers={['Student', 'Quiz', 'Subject', 'Score', 'Accuracy', 'Completed']}
                data={attempts}
                emptyMessage="No completed quiz attempts recorded yet."
                renderRow={(a) => (
                  <tr key={a._id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="text-sm font-semibold text-slate-100">
                        {a.student?.name || 'Student'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {a.student?.email || '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-200">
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
                      {new Date(a.completedAt).toLocaleString()}
                    </td>
                  </tr>
                )}
              />

              <Pagination
                currentPage={attemptsMeta.page}
                totalPages={attemptsMeta.totalPages}
                onPageChange={(p) => setAttemptPage(p)}
                className="mt-4"
              />
            </Card>
          </>
        )}

        {/* Create Host Modal */}
        <Modal
          isOpen={showCreateHost}
          onClose={() => setShowCreateHost(false)}
          title="Create New Host Account"
        >
          <form onSubmit={handleCreateHost} className="space-y-4">
            <Input
              label="Full Name"
              value={newHost.name}
              onChange={(e) => setNewHost({ ...newHost, name: e.target.value })}
              placeholder="Prof. Ada Lovelace"
              required
            />
            <Input
              label="Email Address"
              type="email"
              value={newHost.email}
              onChange={(e) => setNewHost({ ...newHost, email: e.target.value })}
              placeholder="ada@quizify.io"
              required
            />
            <Input
              label="Initial Password"
              type="password"
              value={newHost.password}
              onChange={(e) => setNewHost({ ...newHost, password: e.target.value })}
              placeholder="Minimum 6 characters"
              required
            />
            <div className="flex justify-end space-x-3 pt-2">
              <Button variant="outline" onClick={() => setShowCreateHost(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creatingHost}>
                {creatingHost ? 'Creating...' : 'Create Host'}
              </Button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          isOpen={Boolean(deleteTarget)}
          title="Delete Host Account?"
          message={`Are you sure you want to permanently remove host "${deleteTarget?.name}" (${deleteTarget?.email})?`}
          confirmText="Delete Host"
          onConfirm={handleDeleteHost}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
