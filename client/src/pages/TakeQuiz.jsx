import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CheckCircle2, Send } from 'lucide-react';
import { quizService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Loader from '../components/Loader';
import ConfirmDialog from '../components/ConfirmDialog';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const TakeQuiz = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const randomize = searchParams.get('randomize') === 'true';

  const [quiz, setQuiz] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadQuiz = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await quizService.getQuizById(id, {
          mode: 'take',
          randomize: randomize ? 'true' : 'false'
        });
        setQuiz(res.data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load quiz');
      } finally {
        setLoading(false);
      }
    };
    loadQuiz();
  }, [id, randomize]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="py-24">
          <Loader size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !quiz) {
    return (
      <DashboardLayout>
        <Card className="max-w-xl mx-auto text-center">
          <p className="text-red-400 text-sm mb-4">{error || 'Quiz not found'}</p>
          <Button variant="outline" onClick={() => navigate('/quizzes')}>
            Back to Library
          </Button>
        </Card>
      </DashboardLayout>
    );
  }

  const questions = quiz.questions || [];
  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = questions.length - answeredCount;

  const handleSelectOption = (questionId, optionIdx) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionIdx
    }));
  };

  const handleConfirmSubmit = async () => {
    setShowConfirm(false);
    setSubmitting(true);
    try {
      const payload = questions.map((q) => ({
        questionId: q._id,
        selectedOptionIndex: answers[q._id] ?? null
      }));
      const res = await quizService.submitAttempt(quiz._id, payload);
      const attemptId = res.data.data._id;
      navigate(`/attempts/${attemptId}`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Submission failed');
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Quiz Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 mb-1">
              <Badge variant="primary">{quiz.subject}</Badge>
              <Badge variant="info">{quiz.difficulty}</Badge>
              {randomize && <Badge variant="secondary">Randomized</Badge>}
            </div>
            <h1 className="text-2xl font-extrabold text-slate-100">{quiz.title}</h1>
          </div>

          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Progress
            </p>
            <p className="text-lg font-bold text-indigo-400">
              {answeredCount} / {questions.length} Answered
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Question Card */}
          <div className="lg:col-span-3 space-y-5">
            {currentQuestion && (
              <Card
                title={`Question ${currentIndex + 1} of ${questions.length}`}
                subtitle={`${currentQuestion.marks || 1} mark${
                  (currentQuestion.marks || 1) > 1 ? 's' : ''
                } • ${currentQuestion.difficulty || quiz.difficulty} difficulty`}
              >
                <div className="space-y-6">
                  <p className="text-lg font-semibold text-slate-100 leading-relaxed">
                    {currentQuestion.questionText}
                  </p>

                  <div className="space-y-3">
                    {currentQuestion.options.map((option, idx) => {
                      const isSelected = answers[currentQuestion._id] === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectOption(currentQuestion._id, idx)}
                          className={`w-full text-left p-4 rounded-xl border transition-all duration-200 flex items-center space-x-4 ${
                            isSelected
                              ? 'bg-indigo-600/20 border-indigo-500 text-slate-100 ring-2 ring-indigo-500/40'
                              : 'bg-slate-800/50 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <span
                            className={`h-8 w-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-700 text-slate-300'
                            }`}
                          >
                            {OPTION_LABELS[idx]}
                          </span>
                          <span className="text-sm font-medium flex-1">{option}</span>
                          {isSelected && (
                            <CheckCircle2 size={18} className="text-indigo-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Card>
            )}

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                disabled={currentIndex === 0}
                className="space-x-1.5"
              >
                <ChevronLeft size={16} />
                <span>Previous</span>
              </Button>

              <div className="flex items-center space-x-3">
                {currentIndex < questions.length - 1 ? (
                  <Button
                    onClick={() =>
                      setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
                    }
                    className="space-x-1.5"
                  >
                    <span>Next</span>
                    <ChevronRight size={16} />
                  </Button>
                ) : null}

                <Button
                  variant="success"
                  onClick={() => setShowConfirm(true)}
                  disabled={submitting}
                  className="space-x-1.5"
                >
                  <Send size={15} />
                  <span>{submitting ? 'Submitting...' : 'Submit Quiz'}</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Question Navigator Sidebar */}
          <div>
            <Card title="Questions">
              <div className="grid grid-cols-5 lg:grid-cols-4 gap-2">
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = answers[q._id] !== undefined;
                  return (
                    <button
                      key={q._id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`h-9 rounded-lg text-xs font-bold transition-all ${
                        isCurrent
                          ? 'bg-indigo-600 text-white ring-2 ring-indigo-400'
                          : isAnswered
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 pt-4 border-t border-slate-800 space-y-1.5 text-xs text-slate-400">
                <div className="flex items-center space-x-2">
                  <span className="h-3 w-3 rounded bg-emerald-500/30 border border-emerald-500/40" />
                  <span>Answered ({answeredCount})</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="h-3 w-3 rounded bg-slate-800 border border-slate-700" />
                  <span>Unanswered ({unansweredCount})</span>
                </div>
              </div>
            </Card>
          </div>
        </div>

        <ConfirmDialog
          isOpen={showConfirm}
          title="Submit Quiz Attempt?"
          message={
            unansweredCount > 0
              ? `You have ${unansweredCount} unanswered question${
                  unansweredCount > 1 ? 's' : ''
                }. Are you sure you want to submit now?`
              : `All ${questions.length} questions answered. Ready to submit for grading?`
          }
          confirmText="Submit Now"
          cancelText="Review Answers"
          variant="success"
          onConfirm={handleConfirmSubmit}
          onCancel={() => setShowConfirm(false)}
        />
      </div>
    </DashboardLayout>
  );
};

export default TakeQuiz;
