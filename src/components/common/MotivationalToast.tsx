import React from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';

const REPORT_MESSAGES = [
  { text: 'Outstanding work, Doctor! Your precision saves lives.', icon: '🏆' },
  { text: 'Report submitted! Another patient helped today.', icon: '💙' },
  { text: 'Excellent — your expertise makes a difference!', icon: '⭐' },
  { text: 'Great job! Every report you write matters.', icon: '🌟' },
  { text: 'Submitted! You\'re at the heart of patient care.', icon: '❤️' },
  { text: 'Brilliant report! Keep up the amazing work.', icon: '✨' },
  { text: 'Done! Your diagnostic skills are top-notch.', icon: '🎯' },
  { text: 'Another case closed with excellence!', icon: '🚀' },
];

const CLAIM_MESSAGES = [
  { text: 'Case claimed! Ready to make an impact.', icon: '⚡' },
  { text: 'You\'ve got this, Doctor — let\'s get to work!', icon: '💪' },
  { text: 'New case started! Your expertise is needed.', icon: '🔬' },
];

const LOGIN_MESSAGES = [
  { text: 'Welcome back! Ready to help patients today?', icon: '👋' },
  { text: 'Good to see you! Let\'s make a difference.', icon: '🌟' },
];

const pick = (arr: typeof REPORT_MESSAGES) => arr[Math.floor(Math.random() * arr.length)];

const MotivationalContent: React.FC<{ message: string; icon: string }> = ({ message, icon }) => (
  <motion.div
    initial={{ scale: 0.8, opacity: 0 }}
    animate={{ scale: 1, opacity: 1 }}
    className="flex items-center gap-3"
  >
    <span className="text-2xl">{icon}</span>
    <p className="text-sm font-medium text-white leading-snug">{message}</p>
  </motion.div>
);

export const showReportMotivation = () => {
  const { text, icon } = pick(REPORT_MESSAGES);
  toast(
    <MotivationalContent message={text} icon={icon} />,
    {
      style: {
        background: 'linear-gradient(135deg, #1e40af, #3b82f6)',
        border: '1px solid rgba(255,255,255,0.15)',
        borderRadius: '16px',
        color: 'white',
      },
      autoClose: 4000,
    }
  );
};

export const showClaimMotivation = () => {
  const { text, icon } = pick(CLAIM_MESSAGES);
  toast(
    <MotivationalContent message={text} icon={icon} />,
    {
      style: {
        background: 'linear-gradient(135deg, #065f46, #10b981)',
        border: '1px solid rgba(255,255,255,0.15)',
        borderRadius: '16px',
        color: 'white',
      },
      autoClose: 3500,
    }
  );
};

export const showLoginMotivation = () => {
  const { text, icon } = pick(LOGIN_MESSAGES);
  toast(
    <MotivationalContent message={text} icon={icon} />,
    {
      style: {
        background: 'linear-gradient(135deg, #4c1d95, #7c3aed)',
        border: '1px solid rgba(255,255,255,0.15)',
        borderRadius: '16px',
        color: 'white',
      },
      autoClose: 3500,
    }
  );
};
