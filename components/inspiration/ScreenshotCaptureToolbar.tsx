'use client';

import { Camera, Images, LoaderCircle, RotateCw } from 'lucide-react';
import type { ScreenshotCapture } from './useScreenshotCapture';

export function ScreenshotCaptureToolbar({ capture, compact = false, onOpenLibrary }: {
  capture: ScreenshotCapture; compact?: boolean; onOpenLibrary?: () => void;
}) {
  const active = capture.phase === 'collecting';
  const busy = capture.phase === 'starting' || capture.phase === 'stopping';
  const status = capture.phase === 'starting' ? '正在开启' : capture.phase === 'stopping' ? '正在停止'
    : active ? `正在收集 · 已保存 ${capture.savedCount} 张` : capture.phase === 'error' ? '收集已暂停'
    : capture.availability === 'checking' ? '正在连接' : `已关闭${capture.savedCount ? ` · 已保存 ${capture.savedCount} 张` : ''}`;

  return <div className={`shrink-0 border-y border-white/8 py-3 ${compact ? 'mb-3' : 'mt-5'}`}>
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <div className="flex min-w-0 items-center gap-2 text-sm text-zinc-200"><Camera size={17} className={active ? 'text-cyan-300' : 'text-zinc-400'} /><span>截图收集</span></div>
      <label className="flex h-8 cursor-pointer items-center gap-2.5 text-xs text-zinc-300" title="收集开启后保存到桌面的系统截图">
        <input type="checkbox" role="switch" aria-label="截图收集" className="peer sr-only" checked={active || capture.phase === 'starting'} disabled={busy || capture.availability !== 'available'} onChange={() => { void (active ? capture.stop() : capture.start()); }} />
        <span className="relative h-5 w-9 shrink-0 rounded-full bg-white/15 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-zinc-200 after:transition-transform peer-checked:bg-cyan-500/70 peer-checked:after:translate-x-4 peer-disabled:opacity-40 peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-300" />
        {busy || capture.availability === 'checking' ? <LoaderCircle size={14} className="animate-spin" /> : null}
        <span role="status" aria-live="polite" className={active ? 'text-cyan-200' : 'text-zinc-400'}>{status}</span>
      </label>
      {!compact && <label className="flex h-8 cursor-pointer items-center gap-2 text-xs text-zinc-400">
        <input type="checkbox" checked={capture.cleanupDesktop} disabled={active || busy} onChange={(event) => capture.setCleanupDesktop(event.target.checked)} className="h-3.5 w-3.5 accent-cyan-400" />入库后移至废纸篓
      </label>}
      {capture.trashedCount > 0 && !compact && <span className="text-xs text-zinc-500">已移至废纸篓 {capture.trashedCount} 张</span>}
      {onOpenLibrary && <button type="button" onClick={onOpenLibrary} title="查看已收集的素材" className="ml-auto flex h-8 items-center gap-2 text-xs text-zinc-300 hover:text-white"><Images size={15} />查看素材</button>}
      {capture.availability === 'unavailable' && <button type="button" aria-label="重新连接截图收集" title="重新连接截图收集" onClick={() => { void capture.retry(); }} className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"><RotateCw size={15} /></button>}
    </div>
    {capture.error && <p role="alert" className={`mt-2 break-words text-xs ${capture.availability === 'unavailable' ? 'text-zinc-500' : 'text-rose-300'}`}>{capture.error}</p>}
    {capture.warning && <p role="alert" className="mt-2 break-words text-xs text-amber-200">{capture.warning}</p>}
  </div>;
}
