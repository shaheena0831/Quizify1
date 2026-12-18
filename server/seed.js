import dotenv from 'dotenv';
import connectDB from './config/db.js';
import User from './models/User.js';
import Quiz from './models/Quiz.js';

dotenv.config();

const seed = async () => {
  await connectDB();

  const usersToSeed = [
    {
      name: 'Quizify Admin',
      email: 'admin@quizify.com',
      password: 'Password123!',
      role: 'admin',
      isActive: true
    },
    {
      name: 'Prof. Elena Vance',
      email: 'host@quizify.com',
      password: 'Password123!',
      role: 'host',
      isActive: true
    },
    {
      name: 'Alex Student',
      email: 'student@quizify.com',
      password: 'Password123!',
      role: 'student',
      isActive: true
    }
  ];

  const seededUsers = {};

  for (const userData of usersToSeed) {
    let user = await User.findOne({ email: userData.email });
    if (!user) {
      user = await User.create(userData);
      console.log(`Created ${user.role}: ${user.email}`);
    } else {
      console.log(`Existing ${user.role}: ${user.email}`);
    }
    seededUsers[user.role] = user;
  }

  const hostUser = seededUsers.host;

  const sampleQuizzes = [
    {
      title: 'JavaScript & React Essentials',
      description: 'Core concepts covering closures, event loop, React hooks, and state updates.',
      subject: 'Web Development',
      category: 'Frontend',
      difficulty: 'Easy',
      createdBy: hostUser._id,
      isPublished: true,
      questions: [
        {
          questionText: 'Which React hook is used to perform side effects in a functional component?',
          options: ['useState', 'useEffect', 'useMemo', 'useRef'],
          correctOptionIndex: 1,
          marks: 2,
          difficulty: 'Easy'
        },
        {
          questionText: 'What is the output of typeof null in JavaScript?',
          options: ['"null"', '"undefined"', '"object"', '"boolean"'],
          correctOptionIndex: 2,
          marks: 2,
          difficulty: 'Easy'
        },
        {
          questionText: 'Which array method creates a new array populated with the results of calling a function on every element?',
          options: ['forEach()', 'filter()', 'reduce()', 'map()'],
          correctOptionIndex: 3,
          marks: 2,
          difficulty: 'Easy'
        },
        {
          questionText: 'In React, why should list items have a unique "key" prop?',
          options: [
            'To style elements automatically',
            'To help React identify which items changed, added, or removed',
            'To store values in localStorage',
            'To prevent event bubbling'
          ],
          correctOptionIndex: 1,
          marks: 2,
          difficulty: 'Medium'
        }
      ]
    },
    {
      title: 'Data Structures & Big-O Complexity',
      description: 'Test your knowledge of time complexities, trees, stacks, queues, and hash maps.',
      subject: 'Computer Science',
      category: 'Algorithms',
      difficulty: 'Medium',
      createdBy: hostUser._id,
      isPublished: true,
      questions: [
        {
          questionText: 'What is the average time complexity of searching for a key in a hash table?',
          options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
          correctOptionIndex: 0,
          marks: 3,
          difficulty: 'Easy'
        },
        {
          questionText: 'Which data structure follows the FIFO (First-In, First-Out) principle?',
          options: ['Stack', 'Binary Heap', 'Queue', 'Trie'],
          correctOptionIndex: 2,
          marks: 2,
          difficulty: 'Easy'
        },
        {
          questionText: 'What is the worst-case time complexity of QuickSort?',
          options: ['O(n)', 'O(n log n)', 'O(n^2)', 'O(log n)'],
          correctOptionIndex: 2,
          marks: 3,
          difficulty: 'Medium'
        },
        {
          questionText: 'Which traversal of a Binary Search Tree yields elements in sorted ascending order?',
          options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
          correctOptionIndex: 1,
          marks: 3,
          difficulty: 'Medium'
        }
      ]
    },
    {
      title: 'Distributed Systems & Real-Time APIs',
      description: 'Advanced questions on WebSockets, JWT auth, MongoDB indexing, and horizontal scaling.',
      subject: 'Backend Engineering',
      category: 'Architecture',
      difficulty: 'Hard',
      createdBy: hostUser._id,
      isPublished: true,
      questions: [
        {
          questionText: 'Which protocol upgrade mechanism does Socket.IO leverage for full-duplex low-latency messaging?',
          options: ['FTP', 'WebSockets', 'SMTP', 'GraphQL'],
          correctOptionIndex: 1,
          marks: 3,
          difficulty: 'Medium'
        },
        {
          questionText: 'Why should password hashes use bcrypt with a per-user salt?',
          options: [
            'To allow password decryption by admins',
            'To compress database storage',
            'To protect against rainbow table attacks and slow down brute force',
            'To speed up JWT signing'
          ],
          correctOptionIndex: 2,
          marks: 4,
          difficulty: 'Hard'
        },
        {
          questionText: 'In MongoDB, what does a compound index on { subject: 1, difficulty: 1 } optimize?',
          options: [
            'Queries filtering on subject alone or subject + difficulty',
            'Full-text audio transcoding',
            'Automatic schema validation',
            'Replacing ObjectIds with integers'
          ],
          correctOptionIndex: 0,
          marks: 4,
          difficulty: 'Hard'
        }
      ]
    }
  ];

  for (const quizData of sampleQuizzes) {
    const exists = await Quiz.findOne({ title: quizData.title, createdBy: hostUser._id });
    if (!exists) {
      await Quiz.create(quizData);
      console.log(`Created quiz: ${quizData.title}`);
    } else {
      console.log(`Existing quiz: ${quizData.title}`);
    }
  }

  console.log('\nSeed completed successfully!');
  console.log('Default credentials (password: Password123!):');
  console.log('  Admin:   admin@quizify.com');
  console.log('  Host:    host@quizify.com');
  console.log('  Student: student@quizify.com');
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
