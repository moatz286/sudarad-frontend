import React from 'react';
import { motion } from 'framer-motion';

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

export default MotivationalContent;
