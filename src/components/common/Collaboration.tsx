import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';

const Collaboration: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Box className="space-y-6 p-6">
      <Typography variant="h4" className="font-semibold text-slate-900">
        Collaboration Workspace
      </Typography>
      <Typography className="text-secondary-500">
        This area is reserved for real-time report collaboration features such as shared comments,
        case assignments, and peer review workflows.
      </Typography>

      <Box className="flex gap-3">
        <Button variant="contained" onClick={() => navigate(-1)}>
          Back
        </Button>
        <Button variant="outlined" onClick={() => alert('Real-time collaboration coming soon!')}>
          Start Collaboration
        </Button>
      </Box>
    </Box>
  );
};

export default Collaboration;
