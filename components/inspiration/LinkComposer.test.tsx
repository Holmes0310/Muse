import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { LinkComposer } from './LinkComposer';

it('keeps the entered link when saving fails and clears it after retry succeeds', async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error('保存失败')).mockResolvedValue(undefined);
  render(<LinkComposer onSave={save} />);
  const input = screen.getByRole('textbox', { name: '保存设计链接' });
  fireEvent.change(input, { target: { value: 'https://example.com/design' } });
  fireEvent.click(screen.getByRole('button', { name: '保存链接' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('保存失败'));
  expect(input).toHaveValue('https://example.com/design');
  fireEvent.click(screen.getByRole('button', { name: '保存链接' }));
  await waitFor(() => expect(input).toHaveValue(''));
});
