import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';

export function WindowControls({ fixed = false }: { fixed?: boolean }) {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    const appWindow = getCurrentWindow();
    appWindow.isMaximized().then(setIsMaximized);
  }, []);

  const handleMinimize = () => getCurrentWindow().minimize();
  const handleToggleMaximize = async () => {
    const appWindow = getCurrentWindow();
    await appWindow.toggleMaximize();
    setIsMaximized(await appWindow.isMaximized());
  };
  const handleClose = () => getCurrentWindow().close();

  return (
    <div className="window-controls" style={fixed ? { position: 'fixed', top: 8, right: 8, zIndex: 10000 } : undefined}>
      <button className="win-ctrl-btn" onClick={handleMinimize} title="Minimize">
        <svg width="12" height="12" viewBox="0 0 12 12"><line x1="2" y1="6" x2="10" y2="6" stroke="currentColor" strokeWidth="1.2"/></svg>
      </button>
      <button className="win-ctrl-btn" onClick={handleToggleMaximize} title={isMaximized ? 'Restore' : 'Maximize'}>
        <svg width="12" height="12" viewBox="0 0 12 12">
          {isMaximized ? (
            <><rect x="2.5" y="0.5" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.1" rx="0.5"/><rect x="0.5" y="2.5" width="7" height="7" fill="var(--bg)" stroke="currentColor" strokeWidth="1.1" rx="0.5"/></>
          ) : (
            <rect x="1" y="1" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.2" rx="1"/>
          )}
        </svg>
      </button>
      <button className="win-ctrl-btn close-btn" onClick={handleClose} title="Close">
        <svg width="12" height="12" viewBox="0 0 12 12"><line x1="2" y1="2" x2="10" y2="10" stroke="currentColor" strokeWidth="1.3"/><line x1="10" y1="2" x2="2" y2="10" stroke="currentColor" strokeWidth="1.3"/></svg>
      </button>
    </div>
  );
}
