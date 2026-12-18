import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Play, Shuffle, Award, HelpCircle } from 'lucide-react';
import { quizService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import SearchBar from '../components/SearchBar';
import Select from '../components/Select';
import Pagination from '../components/Pagination';
import Loader from '../components/Loader';
import EmptyState from '../components/EmptyState';

const difficultyVariant = {
  Easy: 'success',
  Medium: 'warning',
  Hard: 'danger'
};

const QuizLibrary = () => {
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [subjects, setSubjects] = useState([]);
  const [categories, setCategories] = useState([]);

  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [page, setPage] = useState(1);
  const [randomize, setRandomize] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchQuizzes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await quizService.getQuizzes({
        search,
        subject,
        category,
        difficulty,
        page,
        limit: 9
      });
      setQuizzes(res.data.data || []);
      setMeta(res.data.meta || { page: 1, totalPages: 1, total: 0 });
      setSubjects(res.data.filters?.subjects || []);
      setCategories(res.data.filters?.categories || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load quizzes');
    } finally {
      setLoading(false);
    }
  }, [search, subject, category, difficulty, page]);

  useEffect(() => {
    fetchQuizzes();
  }, [fetchQuizzes]);

  const handleResetFilters = () => {
    setSearch('');
    setSubject('');
    setCategory('');
    setDifficulty('');
    setPage(1);
  };

  const handleStartQuiz = (quizId) => {
    navigate(`/quizzes/${quizId}/take${randomize ? '?randomize=true' : ''}`);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
              Quiz Library
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Browse published assessments, filter by topic, and test your mastery.
            </p>
          </div>

          <label className="inline-flex items-center space-x-2.5 px-4 py-2 rounded-lg glass border border-slate-700/70 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={randomize}
              onChange={(e) => setRandomize(e.target.checked)}
              className="rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
            />
            <Shuffle size={15} className="text-indigo-400" />
            <span className="text-xs font-semibold text-slate-200">
              Randomize Question Order
            </span>
          </label>
        </div>

        {/* Filters Bar */}
        <Card>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <SearchBar
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, subject, category..."
            />

            <Select
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setPage(1);
              }}
              placeholder="All Subjects"
              options={subjects.map((s) => ({ value: s, label: s }))}
            />

            <Select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              placeholder="All Categories"
              options={categories.map((c) => ({ value: c, label: c }))}
            />

            <Select
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value);
                setPage(1);
              }}
              placeholder="All Difficulties"
              options={[
                { value: 'Easy', label: 'Easy' },
                { value: 'Medium', label: 'Medium' },
                { value: 'Hard', label: 'Hard' }
              ]}
            />
          </div>

          {(search || subject || category || difficulty) && (
            <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
              <span>Showing {meta.total} matching quizzes</span>
              <button
                onClick={handleResetFilters}
                className="text-indigo-400 hover:text-indigo-300 font-semibold"
              >
                Clear filters
              </button>
            </div>
          )}
        </Card>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16">
            <Loader />
          </div>
        ) : quizzes.length === 0 ? (
          <EmptyState
            title="No quizzes found"
            description="Try clearing your search or selecting a different subject or difficulty."
            actionText="Reset Filters"
            onAction={handleResetFilters}
            icon={BookOpen}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.map((quiz) => (
                <Card
                  key={quiz._id}
                  className="flex flex-col justify-between"
                  footer={
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        By {quiz.createdBy?.name || 'Host'}
                      </span>
                      <Button
                        size="sm"
                        onClick={() => handleStartQuiz(quiz._id)}
                        className="space-x-1.5"
                      >
                        <Play size={14} />
                        <span>Start Quiz</span>
                      </Button>
                    </div>
                  }
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="primary">{quiz.subject}</Badge>
                      <Badge variant={difficultyVariant[quiz.difficulty] || 'info'}>
                        {quiz.difficulty}
                      </Badge>
                    </div>

                    <h3 className="text-lg font-bold text-slate-100 line-clamp-2">
                      {quiz.title}
                    </h3>

                    <p className="text-xs text-slate-400 line-clamp-2 min-h-[2rem]">
                      {quiz.description || 'Self-paced interactive multiple choice quiz.'}
                    </p>

                    <div className="flex items-center flex-wrap gap-3 pt-2 text-xs text-slate-300">
                      <span className="inline-flex items-center space-x-1">
                        <HelpCircle size={14} className="text-indigo-400" />
                        <span>{quiz.questionCount} Questions</span>
                      </span>
                      <span className="inline-flex items-center space-x-1">
                        <Award size={14} className="text-emerald-400" />
                        <span>{quiz.totalMarks} Marks</span>
                      </span>
                      <Badge variant="secondary">{quiz.category}</Badge>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <Pagination
              currentPage={meta.page}
              totalPages={meta.totalPages}
              onPageChange={(p) => setPage(p)}
            />
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default QuizLibrary;
