import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import AgentCredentialFields from './AgentCredentialFields';
import { maskSecret } from '../../lib/maskSecret';

const fields = [
  { key: 'SUDARAD_API', value: 'https://api.example.test' },
  { key: 'CENTER_TOKEN', value: 'eyJhbGciOiJIUzI1NiJ9.access-token-value-1234567890', secret: true },
  { key: 'CENTER_REFRESH_TOKEN', value: 'eyJhbGciOiJIUzI1NiJ9.refresh-token-value-0987654321', secret: true },
  { key: 'CENTER_ID', value: 'center-42' },
];

describe('AgentCredentialFields', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeAll(async () => { await i18n.changeLanguage('en'); });
  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
  });

  it('renders a copy button for every credential', () => {
    render(<AgentCredentialFields fields={fields} visible={false} />);
    for (const f of fields) {
      expect(screen.getByRole('button', { name: `Copy ${f.key}` })).toBeInTheDocument();
    }
  });

  it('masks secrets on screen but copies the real value', async () => {
    render(<AgentCredentialFields fields={fields} visible={false} />);
    expect(screen.queryByText(fields[1].value)).not.toBeInTheDocument();
    expect(screen.getByText(maskSecret(fields[1].value))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Copy CENTER_TOKEN' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(fields[1].value));
  });

  it('shows the real secret when visible', () => {
    render(<AgentCredentialFields fields={fields} visible />);
    expect(screen.getByText(fields[2].value)).toBeInTheDocument();
  });

  it('marks only the clicked row as copied', async () => {
    render(<AgentCredentialFields fields={fields} visible={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy CENTER_ID' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy CENTER_ID' })).toHaveTextContent('Copied!'));
    expect(screen.getByRole('button', { name: 'Copy SUDARAD_API' })).toHaveTextContent('Copy');
    expect(screen.getByRole('button', { name: 'Copy SUDARAD_API' })).not.toHaveTextContent('Copied!');
  });

  it('tells the user when the clipboard is unavailable', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    render(<AgentCredentialFields fields={fields} visible={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy SUDARAD_API' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not copy/);
  });
});
