import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useConfirm } from './ConfirmDialog';

const Harness = ({ onResult }: { onResult: (v: boolean) => void }) => {
  const { confirm, confirmDialog } = useConfirm();
  return (
    <>
      <button onClick={async () => onResult(await confirm({ title: 'Approve receipt', message: 'Approve 5,000 SDG?', confirmLabel: 'Approve', tone: 'primary' }))}>go</button>
      {confirmDialog}
    </>
  );
};

describe('useConfirm', () => {
  it('shows the message and resolves true only when the confirm button is pressed', async () => {
    const results: boolean[] = [];
    render(<Harness onResult={(v) => results.push(v)} />);
    fireEvent.click(screen.getByText('go'));

    expect(await screen.findByText('Approve 5,000 SDG?')).toBeTruthy();
    expect(results).toEqual([]); // nothing happens until they choose

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(results).toEqual([true]));
  });

  it('resolves false on Cancel, so the action is skipped', async () => {
    const results: boolean[] = [];
    render(<Harness onResult={(v) => results.push(v)} />);
    fireEvent.click(screen.getByText('go'));

    fireEvent.click(await screen.findByRole('button', { name: /cancel/i }));
    await waitFor(() => expect(results).toEqual([false]));
  });
});
