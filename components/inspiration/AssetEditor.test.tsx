import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AssetEditor } from './AssetEditor';
import type { AssetAnalysis, InspirationAsset } from '@/lib/inspiration/types';

it('requires classification or tags and saves explicit user confirmation', async () => {
  // jsdom does not implement the native modal top layer.
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  const save = vi.fn().mockResolvedValue(undefined);
  render(<AssetEditor asset={{ id: 'test', fileName: 'random.png' } as InspirationAsset} analysis={null} onSave={save} onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: '保存并确认' }));
  expect(save).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('名称'), { target: { value: '蓝色品牌' } });
  fireEvent.change(screen.getByLabelText('分类'), { target: { value: '品牌设计' } });
  fireEvent.change(screen.getByLabelText('标签'), { target: { value: '蓝色，几何' } });
  fireEvent.click(screen.getByRole('button', { name: '保存并确认' }));
  await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ displayName: '蓝色品牌', userDesignTypes: ['品牌设计'], userTags: ['蓝色', '几何'] })));
});

it('shows AI suggestions for unconfirmed assets with empty migrated tags', () => {
  render(<AssetEditor asset={{ id: 'suggest', fileName: 'random.png', userTags: [], userDesignTypes: [] } as unknown as InspirationAsset} analysis={{ designTypes: ['品牌设计'], keywords: ['蓝色'] } as AssetAnalysis} onSave={vi.fn()} onClose={vi.fn()} />);
  expect(screen.getByLabelText('分类')).toHaveValue('品牌设计');
  expect(screen.getByLabelText('标签')).toHaveValue('蓝色');
});

it('allows renaming without confirming organization', async () => {
  const rename = vi.fn().mockResolvedValue(undefined);
  const save = vi.fn();
  render(<AssetEditor asset={{ id: 'name', fileName: 'random.png' } as InspirationAsset} analysis={null} onSave={save} onRename={rename} onClose={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('名称'), { target: { value: '新名称' } });
  fireEvent.click(screen.getByRole('button', { name: '仅保存名称' }));
  await waitFor(() => expect(rename).toHaveBeenCalledWith('新名称'));
  expect(save).not.toHaveBeenCalled();
});
