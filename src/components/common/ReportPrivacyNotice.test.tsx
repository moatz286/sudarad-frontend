import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ReportPrivacyNotice from './ReportPrivacyNotice';

describe('ReportPrivacyNotice', () => {
  it('renders the reminder as an accessible note', () => {
    render(<ReportPrivacyNotice />);
    expect(screen.getByRole('note').textContent).toMatch(/reportPrivacy\.notice/);
  });
});
