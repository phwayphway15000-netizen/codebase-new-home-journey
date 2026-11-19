import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ receipt: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => mocks.receipt }));
vi.mock('@/lib/lms.functions', () => ({ getReceipt: vi.fn() }));
import { ReceiptPreview } from './ReceiptPreview';

const props = { orderId: 'owned-order', receiptPath: 'owner/receipt.jpg', course: 'Strategy', amount: 75000 };
beforeEach(() => { vi.clearAllMocks(); mocks.receipt.mockResolvedValue({ url: 'https://example.test/private-receipt?token=fresh' }); });

it('never mounts an image or requests a receipt link before a click, including remount', async () => {
  const first = render(<ReceiptPreview {...props} />);
  await act(async () => {});
  expect(document.querySelector('img, object')).toBeNull();
  expect(mocks.receipt).not.toHaveBeenCalled();
  first.unmount();
  render(<ReceiptPreview {...props} />);
  await act(async () => {});
  expect(document.querySelector('img, object')).toBeNull();
  expect(mocks.receipt).not.toHaveBeenCalled();
});

it('fetches only after opening, removes private content on close, restores focus and reissues on reopening', async () => {
  render(<ReceiptPreview {...props} />);
  const trigger = screen.getByRole('button', { name: 'View receipt' });
  trigger.focus(); fireEvent.click(trigger);
  expect(screen.getByRole('dialog')).toHaveAccessibleName('Receipt preview');
  expect(await screen.findByRole('img', { name: 'Payment receipt' })).toHaveAttribute('src', 'https://example.test/private-receipt?token=fresh');
  expect(mocks.receipt).toHaveBeenCalledWith({ data: { orderId: 'owned-order' } });
  fireEvent.load(screen.getByRole('img'));
  fireEvent.click(screen.getByRole('button', { name: /^Close$/ }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.querySelector('img, object')).toBeNull();
  await waitFor(() => expect(trigger).toHaveFocus());
  mocks.receipt.mockResolvedValue({ url: 'https://example.test/private-receipt?token=second' });
  fireEvent.click(trigger);
  await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.test/private-receipt?token=second'));
  expect(mocks.receipt).toHaveBeenCalledTimes(2);
});

it('shows request failure without a link and retries explicitly with a new signed link', async () => {
  mocks.receipt.mockRejectedValueOnce(new Error('Unavailable'));
  render(<ReceiptPreview {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'View receipt' }));
  await screen.findByRole('alert');
  expect(document.querySelector('img, object')).toBeNull();
  expect(mocks.receipt).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('img');
  expect(mocks.receipt).toHaveBeenCalledTimes(2);
});

it('clears a broken image URL and keeps loading announced until image delivery succeeds', async () => {
  render(<ReceiptPreview {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'View receipt' }));
  const image = await screen.findByRole('img');
  expect(screen.getByRole('status')).toBeInTheDocument();
  fireEvent.error(image);
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(document.querySelector('img')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  fireEvent.load(await screen.findByRole('img'));
  expect(screen.queryByRole('status')).toBeNull();
});

it('ignores late private-link responses after closing', async () => {
  let finish: ((value: { url: string }) => void) | undefined;
  mocks.receipt.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  render(<ReceiptPreview {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'View receipt' }));
  fireEvent.click(screen.getByRole('button', { name: /^Close$/ }));
  await act(async () => { finish?.({ url: 'https://example.test/private-receipt?token=late' }); });
  expect(document.querySelector('img, object')).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('loads a PDF only in the open dialog and discards it on close', async () => {
  render(<ReceiptPreview {...props} receiptPath="owner/receipt.pdf" />);
  expect(document.querySelector('object')).toBeNull();
  expect(mocks.receipt).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'View receipt' }));
  await waitFor(() => expect(document.querySelector('object')).toHaveAttribute('data', 'https://example.test/private-receipt?token=fresh'));
  fireEvent.click(screen.getByRole('button', { name: /^Close$/ }));
  expect(document.querySelector('object')).toBeNull();
});