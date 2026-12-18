import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Radio,
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  Trophy,
  Flame,
  Zap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket, getClientToken } from '../hooks/useSocket';
import { liveService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Navbar from '../components/Navbar';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';
import Badge from '../components/Badge';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const OPTION_STYLES = [
  'hover:border-indigo-500 hover:bg-indigo-500/10',
  'hover:border-emerald-500 hover:bg-emerald-500/10',
  'hover:border-amber-500 hover:bg-amber-500/10',
  'hover:border-violet-500 hover:bg-violet-500/10'
];

const JoinLiveQuiz = () => {
  const { pin: paramPin } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, connected } = useSocket();

  const [pin, setPin] = useState(paramPin || '');
  const [guestName, setGuestName] = useState(user?.name || '');
  const [sessionInfo, setSessionInfo] = useState(null);

  const [phase, setPhase] = useState('entry'); // 'entry' | 'lobby' | 'question' | 'intermission' | 'finished'
  const [identityKey, setIdentityKey] = useState('');
  const [participants, setParticipants] = useState([]);
  const [quizMeta, setQuizMeta] = useState(null);

  const [question, setQuestion] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [answerLocked, setAnswerLocked] = useState(false);

  const [questionResult, setQuestionResult] = useState(null);
  const [finalResults, setFinalResults] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  const [checkingPin, setCheckingPin] = useState(false);
  const [error, setError] = useState('');
  const hasPrefilledName = useRef(Boolean(user?.name));

  useEffect(() => {
    if (user?.name && !hasPrefilledName.current) {
      setGuestName(user.name);
      hasPrefilledName.current = true;
    }
  }, [user]);

  useEffect(() => {
    if (paramPin) {
      setPin(paramPin);
      validatePin(paramPin);
    }
  }, [paramPin]);

  const validatePin = async (targetPin) => {
    const clean = String(targetPin || '').trim();
    if (clean.length !== 6) {
      setSessionInfo(null);
      return;
    }
    setCheckingPin(true);
    setError('');
    try {
      const res = await liveService.getSessionByPin(clean);
      setSessionInfo(res.data.data);
    } catch (err) {
      setSessionInfo(null);
      setError(err.response?.data?.message || 'Game PIN not found');
    } finally {
      setCheckingPin(false);
    }
  };

  useEffect(() => {
    if (!socket) return;

    const onJoined = (data) => {
      setIdentityKey(data.identityKey);
      setQuizMeta(data.quiz);
      setParticipants(data.participants || []);
      setScore(data.participant?.score || 0);
      setStreak(data.participant?.streak || 0);
      if (data.status === 'waiting' || data.status === 'intermission') {
        setPhase('lobby');
      }
      setError('');
    };

    const onParticipantsUpdated = ({ participants: list }) => {
      setParticipants(list || []);
    };

    const onQuestion = (q) => {
      setQuestion(q);
      setRemaining(q.remaining);
      setSelectedOption(null);
      setAnswerLocked(Boolean(q.alreadyAnswered));
      setQuestionResult(null);
      setPhase('question');
    };

    const onTimer = ({ remaining: rem }) => {
      setRemaining(rem);
    };

    const onAnswerAck = ({ selectedOptionIndex }) => {
      setSelectedOption(selectedOptionIndex);
      setAnswerLocked(true);
    };

    const onQuestionResult = (result) => {
      setQuestionResult(result);
      setPhase('intermission');
    };

    const onFinished = (data) => {
      setFinalResults(data);
      setPhase('finished');
    };

    const onError = ({ message }) => {
      setError(message);
    };

    socket.on('live:joined', onJoined);
    socket.on('live:participants-updated', onParticipantsUpdated);
    socket.on('live:question', onQuestion);
    socket.on('live:timer', onTimer);
    socket.on('live:answer-ack', onAnswerAck);
    socket.on('live:question-result', onQuestionResult);
    socket.on('live:finished', onFinished);
    socket.on('live:error', onError);

    return () => {
      socket.off('live:joined', onJoined);
      socket.off('live:participants-updated', onParticipantsUpdated);
      socket.off('live:question', onQuestion);
      socket.off('live:timer', onTimer);
      socket.off('live:answer-ack', onAnswerAck);
      socket.off('live:question-result', onQuestionResult);
      socket.off('live:finished', onFinished);
      socket.off('live:error', onError);
    };
  }, [socket]);

  useEffect(() => {
    if (questionResult && identityKey && questionResult.participantResults?.[identityKey]) {
      const mine = questionResult.participantResults[identityKey];
      setScore(mine.score);
      setStreak(mine.streak);
    }
  }, [questionResult, identityKey]);

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanPin = pin.trim();
    if (cleanPin.length !== 6) {
      setError('Please enter a valid 6-digit Game PIN.');
      return;
    }
    if (!guestName.trim()) {
      setError('Please enter your display name.');
      return;
    }

    socket.emit('live:join', {
      pin: cleanPin,
      guestName: guestName.trim(),
      clientToken: getClientToken()
    });
  };

  const handleSelectAnswer = (idx) => {
    if (answerLocked || phase !== 'question' || !question) return;
    setSelectedOption(idx);
    setAnswerLocked(true);
    socket.emit('live:submit-answer', {
      pin: pin.trim(),
      questionIndex: question.questionIndex,
      selectedOptionIndex: idx
    });
  };

  const myResult =
    questionResult && identityKey ? questionResult.participantResults?.[identityKey] : null;
  const myRankEntry = (finalResults?.leaderboard || []).find(
    (e) => e.identityKey === identityKey
  );

  const content = (
    <div className="max-w-3xl mx-auto space-y-6">
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {phase === 'entry' && (
        <Card
          title="Join a Live Quiz Game"
          subtitle="Enter the 6-digit Game PIN shared by your host."
        >
          <form onSubmit={handleJoinSubmit} className="space-y-5">
            <Input
              label="6-Digit Game PIN"
              value={pin}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                setPin(val);
                if (val.length === 6) validatePin(val);
                else setSessionInfo(null);
              }}
              placeholder="e.g. 482910"
              maxLength={6}
              required
            />

            {checkingPin && (
              <p className="text-xs text-slate-400">Checking PIN...</p>
            )}

            {sessionInfo && (
              <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/30 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-100">
                    {sessionInfo.quiz?.title}
                  </span>
                  <Badge variant="success" className="capitalize">
                    {sessionInfo.status}
                  </Badge>
                </div>
                <p className="text-xs text-slate-300">
                  {sessionInfo.quiz?.subject} • {sessionInfo.quiz?.questionCount} questions •{' '}
                  {sessionInfo.questionTimeLimit}s/question • Policy:{' '}
                  <span className="font-semibold capitalize">{sessionInfo.attemptPolicy}</span>
                </p>
              </div>
            )}

            <Input
              label="Your Display Name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Enter your nickname or full name"
              required
            />

            <Button
              type="submit"
              variant="success"
              className="w-full py-3 space-x-2"
              disabled={!connected}
            >
              <Radio size={18} />
              <span>{connected ? 'Join Live Lobby' : 'Connecting to Server...'}</span>
            </Button>
          </form>
        </Card>
      )}

      {phase === 'lobby' && (
        <Card
          title={`Lobby: ${quizMeta?.title || 'Live Quiz'}`}
          subtitle={`PIN: ${pin} • Joined as ${guestName}`}
        >
          <div className="text-center py-6 space-y-6">
            <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm font-semibold">
              <Zap size={16} />
              <span>You're in! Waiting for host to start the quiz...</span>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3 flex items-center justify-center space-x-1.5">
                <Users size={14} />
                <span>Players in Lobby ({participants.length})</span>
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {participants.map((p) => (
                  <Badge
                    key={p.identityKey}
                    variant={p.identityKey === identityKey ? 'primary' : 'secondary'}
                  >
                    {p.guestName}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {phase === 'question' && question && (
        <div className="space-y-5">
          {/* HUD */}
          <div className="flex items-center justify-between glass px-5 py-3 rounded-xl border border-slate-800">
            <div className="flex items-center space-x-3">
              <Badge variant="primary">
                Q{question.questionIndex + 1}/{question.totalQuestions}
              </Badge>
              <span className="text-sm font-bold text-emerald-400">{score} pts</span>
              {streak > 0 && (
                <span className="inline-flex items-center space-x-1 text-xs font-bold text-amber-400">
                  <Flame size={14} />
                  <span>{streak} streak</span>
                </span>
              )}
            </div>
            <div className="flex items-center space-x-2">
              <Clock size={16} className={remaining <= 5 ? 'text-red-400' : 'text-indigo-400'} />
              <span
                className={`text-xl font-mono font-extrabold ${
                  remaining <= 5 ? 'text-red-400' : 'text-slate-100'
                }`}
              >
                {remaining}s
              </span>
            </div>
          </div>

          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                remaining <= 5 ? 'bg-red-500' : 'bg-indigo-500'
              }`}
              style={{
                width: `${Math.max(0, (remaining / (question.timeLimit || 30)) * 100)}%`
              }}
            />
          </div>

          <Card>
            <h2 className="text-xl font-bold text-slate-100 mb-6">
              {question.questionText}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {question.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answerLocked}
                    onClick={() => handleSelectAnswer(idx)}
                    className={`p-4 rounded-xl border text-left transition-all flex items-center space-x-3 ${
                      isSelected
                        ? 'bg-indigo-600/25 border-indigo-500 ring-2 ring-indigo-500/40 text-white'
                        : answerLocked
                        ? 'bg-slate-800/30 border-slate-800 text-slate-500 cursor-not-allowed'
                        : `bg-slate-800/60 border-slate-700 text-slate-200 ${OPTION_STYLES[idx]}`
                    }`}
                  >
                    <span
                      className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-700 text-slate-200'
                      }`}
                    >
                      {OPTION_LABELS[idx]}
                    </span>
                    <span className="text-sm font-medium">{opt}</span>
                  </button>
                );
              })}
            </div>

            {answerLocked && (
              <div className="mt-5 text-center text-xs font-semibold text-indigo-300">
                Answer locked in! Waiting for timer or remaining players...
              </div>
            )}
          </Card>
        </div>
      )}

      {phase === 'intermission' && questionResult && (
        <div className="space-y-5">
          <Card>
            <div className="text-center py-4 space-y-3">
              {!myResult ? (
                <>
                  <Zap size={44} className="text-indigo-400 mx-auto" />
                  <h2 className="text-2xl font-extrabold text-indigo-300">
                    Intermission — Next Question Soon!
                  </h2>
                </>
              ) : myResult.isCorrect ? (
                <>
                  <CheckCircle2 size={44} className="text-emerald-400 mx-auto" />
                  <h2 className="text-2xl font-extrabold text-emerald-400">
                    Correct! +{myResult.pointsAwarded} pts
                  </h2>
                </>
              ) : (
                <>
                  <XCircle size={44} className="text-red-400 mx-auto" />
                  <h2 className="text-2xl font-extrabold text-red-400">
                    {myResult.selectedOptionIndex === null ? "Time's Up!" : 'Incorrect'}
                  </h2>
                </>
              )}
              <p className="text-sm text-slate-300">
                Correct answer:{' '}
                <span className="font-bold text-emerald-300">
                  {OPTION_LABELS[questionResult.correctOptionIndex]}.{' '}
                  {question?.options?.[questionResult.correctOptionIndex]}
                </span>
              </p>
              <p className="text-xs text-slate-400">
                Total Score: <span className="font-bold text-white">{score} pts</span> •
                Streak: <span className="font-bold text-amber-400">{streak}</span>
              </p>
            </div>
          </Card>

          <Card title="Live Standings">
            <div className="space-y-2">
              {(questionResult.leaderboard || []).slice(0, 6).map((entry) => (
                <div
                  key={entry.identityKey}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-lg border ${
                    entry.identityKey === identityKey
                      ? 'bg-indigo-600/20 border-indigo-500/40'
                      : 'bg-slate-800/40 border-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <span className="font-mono font-bold text-indigo-400 w-6">
                      #{entry.rank}
                    </span>
                    <span className="text-sm font-semibold text-slate-100">
                      {entry.guestName}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-emerald-400">
                    {entry.score} pts
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {phase === 'finished' && finalResults && (
        <Card
          title="Final Results"
          subtitle={finalResults.quizTitle}
          footer={
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setPhase('entry')}>
                Join Another Game
              </Button>
              {user && (
                <Button onClick={() => navigate('/dashboard')}>Back to Dashboard</Button>
              )}
            </div>
          }
        >
          <div className="space-y-6">
            {myRankEntry && (
              <div className="p-5 rounded-xl bg-indigo-600/15 border border-indigo-500/30 text-center space-y-1">
                <Trophy size={36} className="text-amber-400 mx-auto mb-2" />
                <p className="text-xs uppercase font-bold tracking-wider text-indigo-300">
                  Your Placement
                </p>
                <p className="text-3xl font-extrabold text-white">
                  Rank #{myRankEntry.rank} • {myRankEntry.score} pts
                </p>
                <p className="text-xs text-slate-300">
                  {myRankEntry.correctCount} / {finalResults.totalQuestions} correct
                </p>
              </div>
            )}

            <div className="space-y-2.5">
              {(finalResults.leaderboard || []).map((entry, idx) => (
                <div
                  key={entry.identityKey || idx}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border ${
                    entry.identityKey === identityKey
                      ? 'bg-indigo-600/20 border-indigo-500/50'
                      : 'bg-slate-800/40 border-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <span className="font-mono font-bold text-amber-400 w-7">
                      #{entry.rank}
                    </span>
                    <span className="text-sm font-bold text-slate-100">
                      {entry.guestName}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-emerald-400">
                      {entry.score} pts
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      {entry.correctCount} correct
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );

  if (user) {
    return <DashboardLayout>{content}</DashboardLayout>;
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      <Navbar />
      <main className="flex-1 p-6 md:p-8">{content}</main>
    </div>
  );
};

export default JoinLiveQuiz;
