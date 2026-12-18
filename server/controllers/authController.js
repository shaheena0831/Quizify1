import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';

const formatUserResponse = (user, includeToken = false) => {
  const payload = {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt
  };
  if (includeToken) {
    payload.token = generateToken(user._id);
  }
  return payload;
};

export const registerUser = async (req, res, next) => {
  const { name, email, password, role = 'student' } = req.body;

  try {
    if (!['student', 'host'].includes(role)) {
      res.status(400);
      throw new Error('Invalid role. Self-registration is limited to student or host.');
    }

    const userExists = await User.findOne({ email: email?.toLowerCase()?.trim() });

    if (userExists) {
      res.status(400);
      throw new Error('User already exists');
    }

    const user = await User.create({
      name,
      email,
      password,
      role,
      isActive: true
    });

    if (user) {
      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: formatUserResponse(user, true)
      });
    } else {
      res.status(400);
      throw new Error('Invalid user data');
    }
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (req, res, next) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      res.status(400);
      throw new Error('Please provide email and password');
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (user && (await user.comparePassword(password))) {
      if (!user.isActive) {
        res.status(403);
        throw new Error('Your account is deactivated. Please contact an administrator.');
      }

      res.json({
        success: true,
        message: 'Login successful',
        data: formatUserResponse(user, true)
      });
    } else {
      res.status(401);
      throw new Error('Invalid email or password');
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Get user profile
// @route   GET /api/auth/me
// @access  Private
export const getUserProfile = async (req, res, next) => {
  try {
    res.json({
      success: true,
      message: 'Profile retrieved successfully',
      data: req.user
    });
  } catch (error) {
    next(error);
  }
};
