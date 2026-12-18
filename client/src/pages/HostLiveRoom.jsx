import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Copy,
  Check,
  Play,
  SkipForward,
  StopCircle,
  Users,
  Trophy,
  Clock,
  Wifi
} from 'lucide-react';
import { useSocket } from '../hooks/useSocket';
import { liveService } from '../services/quizService';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import Loader from '../components/Loader';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const HostLiveRoom = () => {
  const { pin } = useParams();
  const navigate = useNavigate();
  const { socket, connected } = useSocket();

  const [roomState, setRoomState] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [answerProgress, setAnswerProgress] = useState({ answeredCount: 0, totalConnected: 0 });
  const [questionResult, setQuestionResult] = useState(null);
  const [finalResults, setFinalResults] = useState(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const joinUrl = `${window.location.origin}/live/join/${pin}`;

  useEffect(() => {
    if (!socket || !connected) return;

    socket.emit('live:host-join', { pin });

    const onHostState = (data) => {
      setRoomState(data);
      setParticipants(data.participants || []);
      if (data.status === 'finished') {
        liveService
          .getSessionResults(pin)
          .then((res) => {
            setFinalResults({
              quizTitle: res.data.data.quiz?.title,
              leaderboard: (res.data.data.results || []).map((r) => ({
                rank: r.rank,
                guestName: r.participantName,
                score: r.score,
                correctCount: r.correctCount
              }))
            });
          })
          .catch((err) => {
            setError(err.response?.data?.message || 'Failed to load final results');
          });
      }
    };

    const onParticipantsUpdated = ({ participants: list }) => {
      setParticipants(list || []);
    };

    const onQuestion = (q) => {
      setRoomState((prev) => (prev ? { ...prev, status: 'active', currentQuestionIndex: q.questionIndex } : prev));
      setCurrentQuestion(q);
      setRemaining(q.remaining);
      setQuestionResult(null);
      setAnswerProgress({ answeredCount: 0, totalConnected: 0 });
    };

    const onTimer = ({ remaining: rem }) => {
      setRemaining(rem);
    };

    const onAnswerProgress = (progress) => {
      setAnswerProgress(progress);
    };

    const onQuestionResult = (result) => {
      setRoomState((prev) => (prev ? { ...prev, status: 'intermission' } : prev));
      setQuestionResult(result);
    };

    const onFinished = (data) => {
      setRoomState((prev) => (prev ? { ...prev, status: 'finished' } : prev));
      setFinalResults(data);
    };

    const onError = ({ message }) => {
      setError(message);
    };

    socket.on('live:host-state', onHostState);
    socket.on('live:participants-updated', onParticipantsUpdated);
    socket.on('live:question', onQuestion);
    socket.on('live:timer', onTimer);
    socket.on('live:answer-progress', onAnswerProgress);
    socket.on('live:question-result', onQuestionResult);
    socket.on('live:finished', onFinished);
    socket.on('live:error', onError);

    return () => {
      socket.off('live:host-state', onHostState);
      socket.off('live:participants-updated', onParticipantsUpdated);
      socket.off('live:question', onQuestion);
      socket.off('live:timer', onTimer);
      socket.off('live:answer-progress', onAnswerProgress);
      socket.off('live:question-result', onQuestionResult);
      socket.off('live:finished', onFinished);
      socket.off('live:error', onError);
    };
  }, [socket, connected, pin]);

  const copyJoinLink = () => {
    navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStart = () => {
    socket.emit('live:start', { pin });
  };

  const handleNext = () => {
    socket.emit('live:next-question', { pin });
  };

  const handleEnd = () => {
    socket.emit('live:end', { pin });
  };

  const status = roomState?.status || 'waiting';

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Control Bar */}
        <Card>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <Badge variant={connected ? 'success' : 'danger'}>
                  <Wifi size={12} className="mr-1" />
                  {connected ? 'Live Socket Connected' : 'Reconnecting...'}
                </Badge>
                <Badge variant="info" className="capitalize">
                  Policy: {roomState?.attemptPolicy || 'unlimited'}
                </Badge>
                <Badge variant="secondary">
                  {roomState?.questionTimeLimit || 30}s / Q
                </Badge>
              </div>
              <h1 className="text-2xl font-extrabold text-slate-100">
                {roomState?.quiz?.title || 'Live Quiz Room'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="px-4 py-2 rounded-xl bg-indigo-600/15 border border-indigo-500/30 text-center">
                <span className="text-[10px] uppercase tracking-widest text-indigo-300 font-bold block">
                  Game PIN
                </span>
                <span className="text-2xl font-mono font-extrabold text-white tracking-widest">
                  {pin}
                </span>
              </div>

              <Button variant="outline" size="sm" onClick={copyJoinLink} className="space-x-1.5">
                {copied ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
                <span>{copied ? 'Copied Link!' : 'Copy Invite Link'}</span>
              </Button>
            </div>
          </div>
        </Card>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {!roomState && !error ? (
          <div className="py-16">
            <Loader size="lg" />
          </div>
        ) : status === 'waiting' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2" title={`Lobby Participants (${participants.length})`}>
              {participants.length === 0 ? (
                <div className="py-10 text-center text-slate-400 text-sm">
                  Waiting for players to join using PIN{' '}
                  <span className="font-mono font-bold text-indigo-400">{pin}</span> or the
                  invite link...
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {participants.map((p) => (
                    <div
                      key={p.identityKey}
                      className="px-4 py-3 rounded-xl bg-slate-800/60 border border-slate-700/70 flex items-center justify-between"
                    >
                      <span className="text-sm font-semibold text-slate-100 truncate">
                        {p.guestName}
                      </span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          p.isConnected ? 'bg-emerald-400' : 'bg-slate-500'
                        }`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title="Game Controls" subtitle="Ready to begin when players are in.">
              <div className="space-y-4">
                <div className="text-sm text-slate-300 space-y-1">
                  <p>
                    Questions:{' '}
                    <span className="font-bold text-slate-100">
                      {roomState?.quiz?.totalQuestions || 0}
                    </span>
                  </p>
                  <p>
                    Connected Players:{' '}
                    <span className="font-bold text-emerald-400">
                      {participants.filter((p) => p.isConnected).length}
                    </span>
                  </p>
                </div>

                <Button
                  variant="success"
                  className="w-full py-3 space-x-2"
                  onClick={handleStart}
                  disabled={participants.length === 0}
                >
                  <Play size={18} />
                  <span>Start Live Quiz</span>
                </Button>

                <p className="text-xs text-slate-400">
                  Share URL: <span className="font-mono text-indigo-300 break-all">{joinUrl}</span>
                </p>
              </div>
            </Card>
          </div>
        ) : status === 'active' && currentQuestion ? (
          <div className="space-y-6">
            <Card>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div className="flex items-center space-x-3">
                  <Badge variant="primary">
                    Question {currentQuestion.questionIndex + 1} / {currentQuestion.totalQuestions}
                  </Badge>
                  <Badge variant="info">
                    <Users size={12} className="mr-1" />
                    {answerProgress.answeredCount} / {answerProgress.totalConnected || participants.filter((p) => p.isConnected).length} Answered
                  </Badge>
                </div>

                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-800 border border-slate-700">
                    <Clock size={16} className={remaining <= 5 ? 'text-red-400' : 'text-indigo-400'} />
                    <span
                      className={`text-xl font-mono font-extrabold ${
                        remaining <= 5 ? 'text-red-400' : 'text-slate-100'
                      }`}
                    >
                      {remaining}s
                    </span>
                  </div>
                  <Button size="sm" variant="secondary" onClick={handleNext} className="space-x-1">
                    <SkipForward size={14} />
                    <span>Reveal Answer</span>
                  </Button>
                  <Button size="sm" variant="danger" onClick={handleEnd} className="space-x-1">
                    <StopCircle size={14} />
                    <span>End Game</span>
                  </Button>
                </div>
              </div>

              <h2 className="text-xl font-bold text-slate-100 mb-6">
                {currentQuestion.questionText}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQuestion.options.map((opt, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/70 flex items-center space-x-3"
                  >
                    <span className="h-8 w-8 rounded-lg bg-indigo-600/20 text-indigo-300 font-bold flex items-center justify-center text-sm">
                      {OPTION_LABELS[idx]}
                    </span>
                    <span className="text-sm text-slate-200">{opt}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : status === 'intermission' && questionResult ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card
              title={`Question ${questionResult.questionIndex + 1} Results`}
              subtitle={`Next ${questionResult.isLastQuestion ? 'final podium' : 'question'} starts automatically in ${questionResult.autoAdvanceSeconds}s`}
              footer={
                <div className="flex justify-between">
                  <Button variant="danger" size="sm" onClick={handleEnd}>
                    End Session
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleNext} className="space-x-1.5">
                    <SkipForward size={14} />
                    <span>
                      {questionResult.isLastQuestion ? 'Show Final Podium' : 'Next Question Now'}
                    </span>
                  </Button>
                </div>
              }
            >
              <div className="space-y-3">
                {(currentQuestion?.options || ['', '', '', '']).map((opt, idx) => {
                  const isCorrect = idx === questionResult.correctOptionIndex;
                  const count = questionResult.optionCounts?.[idx] || 0;
                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-lg border flex items-center justify-between ${
                        isCorrect
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                          : 'bg-slate-800/40 border-slate-700/70 text-slate-300'
                      }`}
                    >
                      <span className="text-sm font-medium">
                        {OPTION_LABELS[idx]}. {opt}
                      </span>
                      <Badge variant={isCorrect ? 'success' : 'secondary'}>
                        {count} vote{count !== 1 ? 's' : ''}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card title="Live Leaderboard">
              <div className="space-y-2.5">
                {(questionResult.leaderboard || []).slice(0, 8).map((entry) => (
                  <div
                    key={entry.identityKey}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700/70"
                  >
                    <div className="flex items-center space-x-3">
                      <span className="font-mono font-bold text-indigo-400 w-6">
                        #{entry.rank}
                      </span>
                      <span className="text-sm font-semibold text-slate-100">
                        {entry.guestName}
                      </span>
                    </div>
                    <span className="text-sm font-extrabold text-emerald-400">
                      {entry.score} pts
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : (
          <Card
            title="Final Live Game Leaderboard"
            subtitle={finalResults?.quizTitle || roomState?.quiz?.title}
            footer={
              <div className="flex justify-end">
                <Button onClick={() => navigate('/host/live')}>Back to Live Sessions</Button>
              </div>
            }
          >
            <div className="space-y-3">
              {(finalResults?.leaderboard || []).length === 0 ? (
                <p className="text-sm text-slate-400">No participants recorded.</p>
              ) : (
                (finalResults?.leaderboard || []).map((entry, i) => (
                  <div
                    key={entry.identityKey || i}
                    className={`flex items-center justify-between p-4 rounded-xl border ${
                      entry.rank === 1
                        ? 'bg-amber-500/10 border-amber-500/40'
                        : 'bg-slate-800/50 border-slate-700/70'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Trophy
                        size={18}
                        className={entry.rank === 1 ? 'text-amber-400' : 'text-slate-500'}
                      />
                      <span className="font-mono font-bold text-slate-300">#{entry.rank}</span>
                      <span className="font-bold text-slate-100">{entry.guestName}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-extrabold text-emerald-400">
                        {entry.score} pts
                      </span>
                      <span className="block text-xs text-slate-400">
                        {entry.correctCount} correct
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default HostLiveRoom;
