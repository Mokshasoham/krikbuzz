import { loginUser, signupUser } from '../services/authService.js';
import { asyncHandler } from '../utils/errors.js';

export const signup = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};
  const result = await signupUser({ name, email, password });
  res.status(201).json(result);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  const result = await loginUser({ email, password });
  res.status(200).json(result);
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({ user: req.user });
});
