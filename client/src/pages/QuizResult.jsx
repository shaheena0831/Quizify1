import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, Award, ArrowLeft, RotateCcw } from 'lucide-react';
import { attemptService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Loader from '../components/Loader';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const QuizResult = () => {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadResult = async () => {
      setLoading(true);
      try {
        const res = await attemptService.getAttemptById(id);
        setResult(res.data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load attempt result');
      } finally {
        setLoading(false);
      }
    };
    loadResult();
  }, [id]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="py-24">
          <Loader size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !result) {
    return (
      <DashboardLayout>
        <Card className="max-w-lg mx-auto text-center">
          <p className="text-red-400 text-sm mb-4">{error || 'Result not found'}</p>
          <Link to="/quizzes">
            <Button variant="outline">Back to Quiz Library</Button>
          </Link>
        </Card>
      </DashboardLayout>
    );
  }

  const passed = result.percentage >= 50;

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/attempts">
            <Button variant="outline" size="sm" className="space-x-1.5">
              <ArrowLeft size={14} />
              <span>All Attempts</span>
            </Button>
          </Link>
          {result.quiz?._id && (
            <Link to={`/quizzes/${result.quiz._id}/take`}>
              <Button size="sm" className="space-x-1.5">
                <RotateCcw size={14} />
                <span>Retake Quiz</span>
              </Button>
            </Link>
          )}
        </div>

        {/* Summary Hero Card */}
        <Card>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Badge variant="primary">{result.quiz?.subject || 'Quiz'}</Badge>
                <Badge variant={passed ? 'success' : 'warning'}>
                  {passed ? 'Passed' : 'Needs Practice'}
                </Badge>
              </div>
              <h1 className="text-2xl font-extrabold text-slate-100">
                {result.quiz?.title || 'Quiz Result'}
              </h1>
              <p className="text-xs text-slate-400">
                Completed on {new Date(result.completedAt).toLocaleString()}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <p className="text-xs uppercase font-bold text-slate-400">Score</p>
                <p className="text-2xl font-extrabold text-indigo-400 mt-1">
                  {result.score}/{result.totalMarks}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <p className="text-xs uppercase font-bold text-slate-400">Percentage</p>
                <p
                  className={`text-2xl font-extrabold mt-1 ${
                    passed ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {result.percentage}%
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <p className="text-xs uppercase font-bold text-slate-400">Correct</p>
                <p className="text-2xl font-extrabold text-slate-100 mt-1">
                  {result.correctCount}/{result.totalQuestions}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Detailed Answer Review */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-slate-100 flex items-center space-x-2">
            <Award size={20} className="text-indigo-400" />
            <span>Answer Review</span>
          </h2>

          {(result.review || []).map((item, qIdx) => (
            <Card key={item.questionId || qIdx}>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Question {qIdx + 1} • {item.marksAwarded}/{item.marks} marks
                    </span>
                    <h3 className="text-base font-semibold text-slate-100 mt-1">
                      {item.questionText}
                    </h3>
                  </div>
                  <Badge variant={item.isCorrect ? 'success' : 'danger'}>
                    {item.isCorrect ? 'Correct' : 'Incorrect'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {item.options.map((opt, optIdx) => {
                    const isCorrectOption = optIdx === item.correctOptionIndex;
                    const isUserChoice = optIdx === item.selectedOptionIndex;

                    let style =
                      'bg-slate-800/40 border-slate-700/70 text-slate-300';
                    if (isCorrectOption) {
                      style =
                        'bg-emerald-500/15 border-emerald-500/50 text-emerald-200';
                    } else if (isUserChoice && !isCorrectOption) {
                      style = 'bg-red-500/15 border-red-500/50 text-red-200';
                    }

                    return (
                      <div
                        key={optIdx}
                        className={`p-3 rounded-lg border flex items-center justify-between gap-2 text-sm ${style}`}
                      >
                        <div className="flex items-center space-x-2.5">
                          <span className="font-bold text-xs px-2 py-0.5 rounded bg-slate-900/60">
                            {OPTION_LABELS[optIdx]}
                          </span>
                          <span>{opt}</span>
                        </div>
                        {isCorrectOption && (
                          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                        )}
                        {isUserChoice && !isCorrectOption && (
                          <XCircle size={16} className="text-red-400 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {item.selectedOptionIndex === null && (
                  <p className="text-xs text-amber-400">No option was selected for this question.</p>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default QuizResult;
