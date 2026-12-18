import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import LiveSession from '../models/LiveSession.js';
import LiveAttempt from '../models/LiveAttempt.js';

const activeRooms = new Map();

const getIdentityKey = (userId, clientToken) => {
  if (userId) return `user:${String(userId)}`;
  return `guest:${String(clientToken || 'anon')}`;
};

const serializeParticipants = (room) => {
  return Array.from(room.participants.values()).map((p) => ({
    identityKey: p.identityKey,
    userId: p.userId,
    guestName: p.guestName,
    score: p.score,
    streak: p.streak,
    correctCount: p.correctCount,
    attemptsUsed: p.attemptsUsed,
    isConnected: p.isConnected,
    answeredCurrent: p.answeredCurrent
  }));
};

const buildLeaderboard = (room) => {
  return Array.from(room.participants.values())
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.correctCount - a.correctCount;
    })
    .map((p, idx) => ({
      rank: idx + 1,
      identityKey: p.identityKey,
      userId: p.userId,
      guestName: p.guestName,
      score: p.score,
      streak: p.streak,
      correctCount: p.correctCount,
      isConnected: p.isConnected
    }));
};

const syncSessionToDb = async (room) => {
  try {
    const participantsDoc = Array.from(room.participants.values()).map((p) => ({
      socketId: p.socketId || '',
      userId: p.userId || null,
      clientToken: p.clientToken || null,
      guestName: p.guestName,
      score: p.score,
      streak: p.streak,
      attemptsUsed: p.attemptsUsed,
      isConnected: p.isConnected,
      answeredCurrent: p.answeredCurrent
    }));

    await LiveSession.findByIdAndUpdate(room.sessionId, {
      status: room.status === 'intermission' ? 'active' : room.status,
      currentQuestionIndex: room.currentQuestionIndex,
      participants: participantsDoc
    });
  } catch (err) {
    console.error('Failed to sync live session to DB:', err.message);
  }
};

const clearRoomTimers = (room) => {
  if (room.timerInterval) {
    clearInterval(room.timerInterval);
    room.timerInterval = null;
  }
  if (room.intermissionTimeout) {
    clearTimeout(room.intermissionTimeout);
    room.intermissionTimeout = null;
  }
};

const loadOrHydrateRoom = async (pin) => {
  if (activeRooms.has(pin)) {
    return activeRooms.get(pin);
  }

  const session = await LiveSession.findOne({ pin }).populate('quiz');
  if (!session || !session.quiz) {
    return null;
  }

  const participantsMap = new Map();
  for (const p of session.participants || []) {
    const identityKey = getIdentityKey(p.userId, p.clientToken);
    participantsMap.set(identityKey, {
      identityKey,
      socketId: p.socketId || '',
      userId: p.userId ? String(p.userId) : null,
      clientToken: p.clientToken || null,
      guestName: p.guestName,
      score: p.score || 0,
      streak: p.streak || 0,
      correctCount: 0,
      attemptsUsed: p.attemptsUsed || 0,
      isConnected: false,
      answeredCurrent: false,
      answers: [],
      lastResult: null
    });
  }

  const room = {
    sessionId: session._id,
    pin: session.pin,
    hostId: String(session.host),
    attemptPolicy: session.attemptPolicy,
    questionTimeLimit: session.questionTimeLimit,
    status: session.status,
    currentQuestionIndex: session.currentQuestionIndex,
    quiz: session.quiz.toObject(),
    questionStartTime: null,
    remaining: session.questionTimeLimit,
    timerInterval: null,
    intermissionTimeout: null,
    lastQuestionResult: null,
    participants: participantsMap
  };

  activeRooms.set(pin, room);
  return room;
};

const finishSession = async (io, room) => {
  if (!room || room.status === 'finished') return;
  clearRoomTimers(room);
  room.status = 'finished';

  const leaderboard = buildLeaderboard(room);

  try {
    const attemptDocs = leaderboard.map((entry) => {
      const p = room.participants.get(entry.identityKey);
      return {
        liveSession: room.sessionId,
        quiz: room.quiz._id,
        user: p?.userId || null,
        participantName: entry.guestName,
        clientToken: p?.clientToken || null,
        score: entry.score,
        correctCount: entry.correctCount,
        totalQuestions: room.quiz.questions.length,
        rank: entry.rank,
        answers: p?.answers || [],
        completedAt: new Date()
      };
    });

    if (attemptDocs.length > 0) {
      await LiveAttempt.insertMany(attemptDocs);
    }

    await syncSessionToDb(room);
  } catch (err) {
    console.error('Error saving live attempts:', err.message);
  }

  io.to(room.pin).emit('live:finished', {
    pin: room.pin,
    quizTitle: room.quiz.title,
    totalQuestions: room.quiz.questions.length,
    leaderboard
  });

  setTimeout(() => {
    activeRooms.delete(room.pin);
  }, 60000);
};

const endQuestion = async (io, room) => {
  if (!room || room.status !== 'active') return;
  clearRoomTimers(room);
  room.status = 'intermission';

  const q = room.quiz.questions[room.currentQuestionIndex];
  const optionCounts = [0, 0, 0, 0];
  const participantResults = {};

  for (const p of room.participants.values()) {
    const ans = p.answers.find((a) => String(a.questionId) === String(q._id));
    if (ans && ans.selectedOptionIndex !== null && ans.selectedOptionIndex >= 0 && ans.selectedOptionIndex <= 3) {
      optionCounts[ans.selectedOptionIndex] += 1;
    }

    if (!ans) {
      // Did not answer in time: reset streak
      p.streak = 0;
      p.answers.push({
        questionId: q._id,
        selectedOptionIndex: null,
        isCorrect: false,
        pointsAwarded: 0,
        responseTimeMs: room.questionTimeLimit * 1000
      });
      participantResults[p.identityKey] = {
        selectedOptionIndex: null,
        isCorrect: false,
        pointsAwarded: 0,
        score: p.score,
        streak: p.streak
      };
    } else {
      participantResults[p.identityKey] = {
        selectedOptionIndex: ans.selectedOptionIndex,
        isCorrect: ans.isCorrect,
        pointsAwarded: ans.pointsAwarded,
        score: p.score,
        streak: p.streak
      };
    }
  }

  const leaderboard = buildLeaderboard(room);
  const isLastQuestion = room.currentQuestionIndex >= room.quiz.questions.length - 1;
  const autoAdvanceSeconds = 5;

  await syncSessionToDb(room);

  const resultPayload = {
    questionIndex: room.currentQuestionIndex,
    totalQuestions: room.quiz.questions.length,
    correctOptionIndex: q.correctOptionIndex,
    optionCounts,
    leaderboard,
    participantResults,
    isLastQuestion,
    autoAdvanceSeconds
  };
  room.lastQuestionResult = resultPayload;

  io.to(room.pin).emit('live:question-result', resultPayload);

  room.intermissionTimeout = setTimeout(() => {
    if (room.status !== 'intermission') return;
    if (isLastQuestion) {
      finishSession(io, room);
    } else {
      startQuestion(io, room, room.currentQuestionIndex + 1);
    }
  }, autoAdvanceSeconds * 1000);
};

const startQuestion = async (io, room, qIndex) => {
  if (!room) return;
  if (qIndex >= room.quiz.questions.length) {
    return finishSession(io, room);
  }

  clearRoomTimers(room);
  room.status = 'active';
  room.currentQuestionIndex = qIndex;
  room.questionStartTime = Date.now();
  room.remaining = room.questionTimeLimit;
  room.lastQuestionResult = null;

  for (const p of room.participants.values()) {
    p.answeredCurrent = false;
  }

  const q = room.quiz.questions[qIndex];

  await syncSessionToDb(room);

  io.to(room.pin).emit('live:question', {
    questionIndex: qIndex,
    totalQuestions: room.quiz.questions.length,
    questionId: q._id,
    questionText: q.questionText,
    options: q.options,
    marks: q.marks,
    difficulty: q.difficulty,
    timeLimit: room.questionTimeLimit,
    remaining: room.remaining
  });

  room.timerInterval = setInterval(() => {
    room.remaining -= 1;
    io.to(room.pin).emit('live:timer', {
      remaining: Math.max(0, room.remaining),
      timeLimit: room.questionTimeLimit
    });

    if (room.remaining <= 0) {
      endQuestion(io, room);
    }
  }, 1000);
};

export const initializeSocket = (io) => {
  // Optional JWT authentication middleware for Socket.IO
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (token) {
        const decoded = jwt.verify(
          token,
          process.env.JWT_SECRET || 'fallback_secret_key'
        );
        const user = await User.findById(decoded.id).select('-password');
        if (user && user.isActive) {
          socket.userId = String(user._id);
          socket.userRole = user.role;
          socket.userName = user.name;
        }
      }
    } catch {
      // Allow guest connection even if token missing/expired
    }
    next();
  });

  io.on('connection', (socket) => {
    // Host joins room control view
    socket.on('live:host-join', async ({ pin }) => {
      try {
        const cleanPin = String(pin || '').trim();
        const room = await loadOrHydrateRoom(cleanPin);

        if (!room) {
          return socket.emit('live:error', { message: 'Live session not found' });
        }

        const isHostOwner = socket.userId && socket.userId === room.hostId;
        const isAdmin = socket.userRole === 'admin';
        if (!isHostOwner && !isAdmin) {
          return socket.emit('live:error', {
            message: 'Only the session host can control this live room'
          });
        }

        socket.join(cleanPin);
        socket.data.pin = cleanPin;
        socket.data.isHost = true;

        socket.emit('live:host-state', {
          pin: room.pin,
          status: room.status,
          attemptPolicy: room.attemptPolicy,
          questionTimeLimit: room.questionTimeLimit,
          currentQuestionIndex: room.currentQuestionIndex,
          remaining: room.remaining,
          quiz: {
            _id: room.quiz._id,
            title: room.quiz.title,
            subject: room.quiz.subject,
            category: room.quiz.category,
            totalQuestions: room.quiz.questions.length
          },
          participants: serializeParticipants(room),
          leaderboard: buildLeaderboard(room)
        });

        // Re-sync active question or intermission state if host refreshes mid-game
        if (
          (room.status === 'active' || room.status === 'intermission') &&
          room.currentQuestionIndex >= 0
        ) {
          const q = room.quiz.questions[room.currentQuestionIndex];
          if (q) {
            socket.emit('live:question', {
              questionIndex: room.currentQuestionIndex,
              totalQuestions: room.quiz.questions.length,
              questionId: q._id,
              questionText: q.questionText,
              options: q.options,
              marks: q.marks,
              difficulty: q.difficulty,
              timeLimit: room.questionTimeLimit,
              remaining: Math.max(0, room.remaining)
            });
            const connected = Array.from(room.participants.values()).filter((p) => p.isConnected);
            socket.emit('live:answer-progress', {
              answeredCount: connected.filter((p) => p.answeredCurrent).length,
              totalConnected: connected.length
            });
          }
          if (room.status === 'intermission' && room.lastQuestionResult) {
            socket.emit('live:question-result', room.lastQuestionResult);
          }
        }
      } catch (err) {
        socket.emit('live:error', { message: err.message });
      }
    });

    // Student / Guest joins live session
    socket.on('live:join', async ({ pin, guestName, clientToken }) => {
      try {
        const cleanPin = String(pin || '').trim();
        const room = await loadOrHydrateRoom(cleanPin);

        if (!room) {
          return socket.emit('live:error', { message: 'Invalid 6-digit Game PIN' });
        }

        if (room.status === 'finished') {
          return socket.emit('live:finished', {
            pin: room.pin,
            quizTitle: room.quiz.title,
            totalQuestions: room.quiz.questions.length,
            leaderboard: buildLeaderboard(room)
          });
        }

        const displayName = (guestName || socket.userName || '').trim();
        if (!displayName) {
          return socket.emit('live:error', { message: 'Display name is required to join' });
        }

        const tokenKey = clientToken || socket.id;
        const identityKey = getIdentityKey(socket.userId, tokenKey);
        const existing = room.participants.get(identityKey);

        const maxAttempts =
          room.attemptPolicy === 'one' ? 1 : room.attemptPolicy === 'two' ? 2 : Infinity;

        if (existing) {
          const isRejoinAfterLeave = !existing.isConnected && room.status !== 'waiting';
          if (isRejoinAfterLeave && existing.attemptsUsed >= maxAttempts) {
            return socket.emit('live:error', {
              message: `Attempt limit reached (${maxAttempts} attempt${
                maxAttempts > 1 ? 's' : ''
              } allowed by host policy).`
            });
          }

          existing.socketId = socket.id;
          existing.guestName = displayName;
          existing.isConnected = true;
          if (isRejoinAfterLeave) {
            existing.attemptsUsed += 1;
          }
        } else {
          room.participants.set(identityKey, {
            identityKey,
            socketId: socket.id,
            userId: socket.userId || null,
            clientToken: tokenKey,
            guestName: displayName,
            score: 0,
            streak: 0,
            correctCount: 0,
            attemptsUsed: room.status === 'waiting' ? 0 : 1,
            isConnected: true,
            answeredCurrent: false,
            answers: []
          });
        }

        socket.join(cleanPin);
        socket.data.pin = cleanPin;
        socket.data.identityKey = identityKey;

        await syncSessionToDb(room);

        const participantsList = serializeParticipants(room);
        io.to(cleanPin).emit('live:participants-updated', {
          participants: participantsList,
          participantCount: participantsList.length
        });

        const me = room.participants.get(identityKey);
        socket.emit('live:joined', {
          pin: room.pin,
          status: room.status,
          attemptPolicy: room.attemptPolicy,
          questionTimeLimit: room.questionTimeLimit,
          currentQuestionIndex: room.currentQuestionIndex,
          identityKey,
          participant: {
            guestName: me.guestName,
            score: me.score,
            streak: me.streak,
            attemptsUsed: me.attemptsUsed
          },
          quiz: {
            _id: room.quiz._id,
            title: room.quiz.title,
            subject: room.quiz.subject,
            category: room.quiz.category,
            totalQuestions: room.quiz.questions.length
          },
          participants: participantsList
        });

        // If joining mid-question or during intermission, sync current state safely
        if (room.status === 'active' && room.currentQuestionIndex >= 0) {
          const q = room.quiz.questions[room.currentQuestionIndex];
          socket.emit('live:question', {
            questionIndex: room.currentQuestionIndex,
            totalQuestions: room.quiz.questions.length,
            questionId: q._id,
            questionText: q.questionText,
            options: q.options,
            marks: q.marks,
            difficulty: q.difficulty,
            timeLimit: room.questionTimeLimit,
            remaining: Math.max(0, room.remaining),
            alreadyAnswered: me.answeredCurrent
          });
        } else if (room.status === 'intermission' && room.currentQuestionIndex >= 0) {
          const q = room.quiz.questions[room.currentQuestionIndex];
          if (q) {
            socket.emit('live:question', {
              questionIndex: room.currentQuestionIndex,
              totalQuestions: room.quiz.questions.length,
              questionId: q._id,
              questionText: q.questionText,
              options: q.options,
              marks: q.marks,
              difficulty: q.difficulty,
              timeLimit: room.questionTimeLimit,
              remaining: 0,
              alreadyAnswered: true
            });
          }
          if (room.lastQuestionResult) {
            socket.emit('live:question-result', room.lastQuestionResult);
          }
        }
      } catch (err) {
        socket.emit('live:error', { message: err.message });
      }
    });

    // Host starts game
    socket.on('live:start', async ({ pin }) => {
      try {
        const cleanPin = String(pin || '').trim();
        const room = activeRooms.get(cleanPin);
        if (!room) {
          return socket.emit('live:error', { message: 'Live session not active' });
        }

        const isHostOwner = socket.userId && socket.userId === room.hostId;
        const isAdmin = socket.userRole === 'admin';
        if (!isHostOwner && !isAdmin) {
          return socket.emit('live:error', { message: 'Unauthorized action' });
        }

        if (room.status !== 'waiting') {
          return socket.emit('live:error', { message: 'Game has already started' });
        }

        for (const p of room.participants.values()) {
          if (p.isConnected) {
            p.attemptsUsed = Math.max(1, p.attemptsUsed);
          }
        }

        await startQuestion(io, room, 0);
      } catch (err) {
        socket.emit('live:error', { message: err.message });
      }
    });

    // Participant submits answer
    socket.on('live:submit-answer', async ({ pin, questionIndex, selectedOptionIndex }) => {
      try {
        const cleanPin = String(pin || '').trim();
        const room = activeRooms.get(cleanPin);
        if (!room || room.status !== 'active') return;
        if (Number(questionIndex) !== room.currentQuestionIndex) return;

        const identityKey = socket.data.identityKey;
        const participant = room.participants.get(identityKey);
        if (!participant || participant.answeredCurrent) return;

        const q = room.quiz.questions[room.currentQuestionIndex];
        const chosenIdx = Number(selectedOptionIndex);
        if (!Number.isInteger(chosenIdx) || chosenIdx < 0 || chosenIdx > 3) return;

        const responseTimeMs = Math.max(0, Date.now() - room.questionStartTime);
        const timeLimitMs = room.questionTimeLimit * 1000;
        const remainingRatio = Math.max(
          0,
          Math.min(1, (timeLimitMs - responseTimeMs) / timeLimitMs)
        );

        const isCorrect = chosenIdx === q.correctOptionIndex;
        const basePoints = (Number(q.marks) || 1) * 100;
        const speedBonus = isCorrect ? Math.round(basePoints * 0.5 * remainingRatio) : 0;
        const pointsAwarded = isCorrect ? basePoints + speedBonus : 0;

        participant.answeredCurrent = true;
        if (isCorrect) {
          participant.score += pointsAwarded;
          participant.streak += 1;
          participant.correctCount += 1;
        } else {
          participant.streak = 0;
        }

        participant.answers.push({
          questionId: q._id,
          selectedOptionIndex: chosenIdx,
          isCorrect,
          pointsAwarded,
          responseTimeMs
        });

        socket.emit('live:answer-ack', {
          accepted: true,
          questionIndex: room.currentQuestionIndex,
          selectedOptionIndex: chosenIdx
        });

        const connected = Array.from(room.participants.values()).filter((p) => p.isConnected);
        const answeredCount = connected.filter((p) => p.answeredCurrent).length;

        io.to(cleanPin).emit('live:answer-progress', {
          answeredCount,
          totalConnected: connected.length
        });

        if (connected.length > 0 && answeredCount >= connected.length) {
          await endQuestion(io, room);
        }
      } catch (err) {
        socket.emit('live:error', { message: err.message });
      }
    });

    // Host advances to next question immediately
    socket.on('live:next-question', async ({ pin }) => {
      try {
        const cleanPin = String(pin || '').trim();
        const room = activeRooms.get(cleanPin);
        if (!room) return;

        const isHostOwner = socket.userId && socket.userId === room.hostId;
        const isAdmin = socket.userRole === 'admin';
        if (!isHostOwner && !isAdmin) return;

        if (room.status === 'active') {
          await endQuestion(io, room);
        } else if (room.status === 'intermission') {
          clearRoomTimers(room);
          const nextIdx = room.currentQuestionIndex + 1;
          if (nextIdx >= room.quiz.questions.length) {
            await finishSession(io, room);
          } else {
            await startQuestion(io, room, nextIdx);
          }
        }
      } catch (err) {
        socket.emit('live:error', { message: err.message });
      }
    });

    // Host ends game early
    socket.on('live:end', async ({ pin }) => {
      try {
        const cleanPin = String(pin || '').trim();
        const room = activeRooms.get(cleanPin);
        if (!room) return;

        const isHostOwner = socket.userId && socket.userId === room.hostId;
        const isAdmin = socket.userRole === 'admin';
        if (!isHostOwner && !isAdmin) return;

        await finishSession(io, room);
      } catch (err) {
        socket.emit('live:error', { message: err.message });
      }
    });

    socket.on('disconnect', async () => {
      const { pin, identityKey } = socket.data || {};
      if (!pin || !identityKey) return;

      const room = activeRooms.get(pin);
      if (!room) return;

      const participant = room.participants.get(identityKey);
      if (participant && participant.socketId === socket.id) {
        participant.isConnected = false;
        await syncSessionToDb(room);

        const participantsList = serializeParticipants(room);
        io.to(pin).emit('live:participants-updated', {
          participants: participantsList,
          participantCount: participantsList.length
        });
      }
    });
  });
};
