import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import PaymentOtpModal from './PaymentOtpModal';
import { paymentsApi } from '../../api/payments';
import type { Payment } from '../../api/payments';

vi.mock('../../api/payments', async (orig) => ({
  ...(await orig<typeof import('../../api/payments')>()),
  paymentsApi: { confirmPayment: vi.fn() },
}));

const pay = (over: Partial<Payment> = {}): Payment =>
  ({ id: 'p1', status: 'PENDING_OTP', maskedAccountId: '******1002', attemptsRemaining: 5, transactionId: null, ...over }) as Payment;

const noWallet = Object.assign(new Error('x'), {
  isAxiosError: true,
  response: { data: { message: { message: 'Add and verify your Bravo wallet number on your center profile before making a payment' } } },
});

describe('PaymentOtpModal (centers pay from a saved, verified wallet)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('goes straight to the OTP step when the wallet is saved and verified — no wallet field', async () => {
    const onInitiate = vi.fn().mockResolvedValue(pay());
    render(<PaymentOtpModal open onClose={vi.fn()} title="Pay" amountLabel="69,000" askAccount={false} onInitiate={onInitiate} onSuccess={vi.fn()} />);

    expect(await screen.findByLabelText(/one-time code/i)).toBeTruthy();
    expect(onInitiate).toHaveBeenCalledWith(undefined);
    expect(screen.queryByLabelText(/wallet/i)).toBeNull();
  });

  it('first time: saves the wallet, proves it with a code, then asks for a second code to pay', async () => {
    const onInitiate = vi.fn().mockRejectedValueOnce(noWallet).mockResolvedValue(pay({ id: 'pay-1' }));
    const onSaveWallet = vi.fn().mockResolvedValue(undefined);
    const onInitiateVerification = vi.fn().mockResolvedValue(pay({ id: 'verify-1' }));
    vi.mocked(paymentsApi.confirmPayment).mockImplementation(async (id: string) =>
      pay({ id, status: 'COMPLETED', transactionId: id === 'pay-1' ? 'tx-pay' : 'tx-verify' }),
    );
    const onSuccess = vi.fn();
    render(
      <PaymentOtpModal open onClose={vi.fn()} title="Pay" amountLabel="69,000" askAccount={false}
        onInitiate={onInitiate} onSaveWallet={onSaveWallet} onInitiateVerification={onInitiateVerification} onSuccess={onSuccess} />,
    );

    // 1) no wallet saved → asks for the number once
    fireEvent.change(await screen.findByLabelText(/wallet/i), { target: { value: '71001002' } });
    fireEvent.click(screen.getByRole('button', { name: /save & send code/i }));
    await waitFor(() => expect(onSaveWallet).toHaveBeenCalledWith('71001002'));

    // 2) verification code (1 SDG, refunded) — NOT a payment success yet
    await screen.findByText(/proves the wallet is yours/i);
    fireEvent.change(screen.getByLabelText(/one-time code/i), { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm payment/i }));
    await waitFor(() => expect(paymentsApi.confirmPayment).toHaveBeenCalledWith('verify-1', '12345'));
    expect(onSuccess).not.toHaveBeenCalled();

    // 3) the real payment gets its own code
    await waitFor(() => expect(onInitiate).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(/proves the wallet is yours/i)).toBeNull());
    fireEvent.change(await screen.findByLabelText(/one-time code/i), { target: { value: '54321' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm payment/i }));
    await waitFor(() => expect(paymentsApi.confirmPayment).toHaveBeenCalledWith('pay-1', '54321'));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });
});
