import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Plus, Trash2, Save, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { quizService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Input from '../components/Input';
import Textarea from '../components/Textarea';
import Select from '../components/Select';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Loader from '../components/Loader';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const createEmptyQuestion = () => ({
  questionText: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  marks: 1,
  difficulty: 'Medium'
});

const QuizBuilder = () => {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [isPublished, setIsPublished] = useState(true);
  const [questions, setQuestions] = useState([createEmptyQuestion()]);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditing) return;
    const loadQuiz = async () => {
      setLoading(true);
      try {
        const res = await quizService.getQuizById(id);
        const q = res.data.data;
        setTitle(q.title || '');
        setDescription(q.description || '');
        setSubject(q.subject || '');
        setCategory(q.category || '');
        setDifficulty(q.difficulty || 'Medium');
        setIsPublished(q.isPublished !== false);
        setQuestions(
          q.questions?.length
            ? q.questions.map((item) => ({
                _id: item._id,
                questionText: item.questionText,
                options: [...item.options],
                correctOptionIndex: item.correctOptionIndex ?? 0,
                marks: item.marks || 1,
                difficulty: item.difficulty || 'Medium'
              }))
            : [createEmptyQuestion()]
        );
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load quiz');
      } finally {
        setLoading(false);
      }
    };
    loadQuiz();
  }, [id, isEditing]);

  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);

  const handleQuestionChange = (idx, field, value) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, [field]: value } : q))
    );
  };

  const handleOptionChange = (qIdx, optIdx, value) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOptions = [...q.options];
        nextOptions[optIdx] = value;
        return { ...q, options: nextOptions };
      })
    );
  };

  const addQuestion = () => {
    setQuestions((prev) => [...prev, createEmptyQuestion()]);
  };

  const removeQuestion = (idx) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !subject.trim() || !category.trim()) {
      setError('Title, subject, and category are required.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.questionText.trim()) {
        setError(`Question ${i + 1} text is required.`);
        return;
      }
      if (q.options.some((opt) => !opt.trim())) {
        setError(`All 4 options must be filled for Question ${i + 1}.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        subject: subject.trim(),
        category: category.trim(),
        difficulty,
        isPublished,
        questions: questions.map((q) => ({
          ...q,
          marks: Math.max(1, Number(q.marks) || 1)
        }))
      };

      if (isEditing) {
        await quizService.updateQuiz(id, payload);
      } else {
        await quizService.createQuiz(payload);
      }
      navigate('/host/quizzes');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save quiz');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="py-24">
          <Loader size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/host/quizzes')}
            >
              <ArrowLeft size={16} />
            </Button>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-100 tracking-tight">
                {isEditing ? 'Edit Quiz' : 'Quiz Builder'}
              </h1>
              <p className="text-xs text-slate-400">
                {questions.length} question{questions.length > 1 ? 's' : ''} • {totalMarks}{' '}
                total marks
              </p>
            </div>
          </div>

          <Button type="submit" disabled={saving} className="space-x-2">
            <Save size={16} />
            <span>{saving ? 'Saving...' : isEditing ? 'Update Quiz' : 'Publish Quiz'}</span>
          </Button>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {/* Quiz Metadata */}
        <Card title="Quiz Details" subtitle="Set topic metadata and overall difficulty.">
          <div className="space-y-4">
            <Input
              label="Quiz Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Data Structures & Algorithms Fundamentals"
              required
            />

            <Textarea
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief overview of what this quiz covers..."
              rows={2}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Computer Science"
                required
              />
              <Input
                label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Algorithms"
                required
              />
              <Select
                label="Overall Difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                options={[
                  { value: 'Easy', label: 'Easy' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'Hard', label: 'Hard' }
                ]}
                required
              />
            </div>

            <label className="inline-flex items-center space-x-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
              />
              <span className="text-sm text-slate-300 font-medium">
                Published (visible to students in Quiz Library)
              </span>
            </label>
          </div>
        </Card>

        {/* Questions List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-100">
              Multiple Choice Questions ({questions.length})
            </h2>
            <Button type="button" variant="secondary" size="sm" onClick={addQuestion} className="space-x-1.5">
              <Plus size={15} />
              <span>Add Question</span>
            </Button>
          </div>

          {questions.map((q, qIdx) => (
            <Card key={qIdx}>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Badge variant="primary">Question {qIdx + 1}</Badge>
                    <Badge variant="secondary">{q.marks || 1} Marks</Badge>
                  </div>
                  {questions.length > 1 && (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => removeQuestion(qIdx)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>

                <Textarea
                  label="Question Text"
                  value={q.questionText}
                  onChange={(e) =>
                    handleQuestionChange(qIdx, 'questionText', e.target.value)
                  }
                  placeholder="Enter your question prompt..."
                  rows={2}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {q.options.map((opt, optIdx) => {
                    const isCorrect = Number(q.correctOptionIndex) === optIdx;
                    return (
                      <div
                        key={optIdx}
                        className={`p-3 rounded-xl border transition-all ${
                          isCorrect
                            ? 'bg-emerald-500/10 border-emerald-500/50'
                            : 'bg-slate-900/40 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <label className="inline-flex items-center space-x-2 cursor-pointer">
                            <input
                              type="radio"
                              name={`correct-${qIdx}`}
                              checked={isCorrect}
                              onChange={() =>
                                handleQuestionChange(qIdx, 'correctOptionIndex', optIdx)
                              }
                              className="text-emerald-500 focus:ring-emerald-500"
                            />
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                              Option {OPTION_LABELS[optIdx]}
                            </span>
                          </label>
                          {isCorrect && (
                            <span className="inline-flex items-center space-x-1 text-xs font-semibold text-emerald-400">
                              <CheckCircle2 size={13} />
                              <span>Correct Answer</span>
                            </span>
                          )}
                        </div>
                        <Input
                          value={opt}
                          onChange={(e) =>
                            handleOptionChange(qIdx, optIdx, e.target.value)
                          }
                          placeholder={`Option ${OPTION_LABELS[optIdx]} text`}
                          required
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <Input
                    label="Marks"
                    type="number"
                    min={1}
                    max={100}
                    value={q.marks}
                    onChange={(e) =>
                      handleQuestionChange(
                        qIdx,
                        'marks',
                        e.target.value === '' ? '' : Math.max(1, Number(e.target.value))
                      )
                    }
                    required
                  />
                  <Select
                    label="Question Difficulty"
                    value={q.difficulty}
                    onChange={(e) =>
                      handleQuestionChange(qIdx, 'difficulty', e.target.value)
                    }
                    options={[
                      { value: 'Easy', label: 'Easy' },
                      { value: 'Medium', label: 'Medium' },
                      { value: 'Hard', label: 'Hard' }
                    ]}
                  />
                </div>
              </div>
            </Card>
          ))}

          <div className="flex justify-between items-center pt-2">
            <Button type="button" variant="outline" onClick={addQuestion} className="space-x-1.5">
              <Plus size={16} />
              <span>Add Another Question</span>
            </Button>

            <Button type="submit" disabled={saving} className="space-x-2">
              <Save size={16} />
              <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Quiz'}</span>
            </Button>
          </div>
        </div>
      </form>
    </DashboardLayout>
  );
};

export default QuizBuilder;
