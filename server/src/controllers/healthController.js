import { getGeminiDiagnostics } from '../services/geminiService.js';

export function getHealth(_req, res) {
  res.status(200).json({ status: 'ok' });
}

export function getAiStatus(_req, res) {
  res.status(200).json(getGeminiDiagnostics());
}
