import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { InspirationLibraryView } from './InspirationLibraryView';
import type { ReturnTypeOfLibrary } from './libraryTypes';

vi.mock('./ReferenceCover', () => ({ ReferenceCover: () => null }));
vi.mock('./AssetPreviewDialog', () => ({ AssetPreviewDialog: () => null }));

it('renders all thirteen images inside the scrollable library without a twelve-item limit', () => {
  const assets = Array.from({ length: 13 }, (_, index) => ({ id: `image-${index}`, fileName: `图片${index + 1}.png`, relativePath: `图片${index + 1}.png`, sourceId: 'test' }));
  const { container } = render(<InspirationLibraryView library={{
    assets, visibleAssets: assets, analyses: [], sources: [], selection: { kind: 'system', view: 'all' },
    query: '', setQuery: vi.fn(), saveLink: vi.fn(), analyzingAssetIds: new Set(),
  } as unknown as ReturnTypeOfLibrary} />);
  expect(screen.getAllByRole('article')).toHaveLength(13);
  expect(screen.getByRole('button', { name: '打开 图片13.png' })).toBeInTheDocument();
  expect(container.querySelector('.muse-library-scroll')).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto');
});
