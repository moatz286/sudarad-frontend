import { toast } from 'react-toastify';
import MotivationalContent from './MotivationalContent';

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

const pick = (arr: typeof REPORT_MESSAGES) => arr[Math.floor(Math.random() * arr.length)];

/** Shows a randomly-picked congratulatory toast after a radiologist submits a report — small UX touch to reinforce the work's impact. */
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

/** Shows a randomly-picked encouraging toast after a radiologist claims a study. */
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
