import { useState, useEffect, useCallback } from 'react';
import { useUIStore } from '@/stores/ui-store';
import { usePasswordStrength } from '@/hooks/usePasswordStrength';
import { useClipboardClear } from '@/hooks/useClipboardClear';
import * as bridge from '@/lib/tauri-bridge';
import { t } from '@/lib/i18n';

export function PasswordGeneratorDialog() {
  const { generatorOpen, setGeneratorOpen } = useUIStore();
  const { copy } = useClipboardClear();
  const [length, setLength] = useState(24);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const strength = usePasswordStrength(password);

  const generate = useCallback(async () => {
    try {
      const pw = await bridge.generatePassword({
        length,
        uppercase,
        lowercase,
        digits,
        symbols,
        exclude_ambiguous: excludeAmbiguous,
      });
      setPassword(pw);
      setCopied(false);
    } catch (err) {
      console.error('Generate failed:', err);
    }
  }, [length, uppercase, lowercase, digits, symbols, excludeAmbiguous]);

  useEffect(() => {
    if (generatorOpen) generate();
  }, [generatorOpen, generate]);

  const handleCopy = async () => {
    await copy(password, 'password');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!generatorOpen) return null;

  return (
    <div className="generator-overlay show" onClick={(e) => { if (e.target === e.currentTarget) setGeneratorOpen(false); }}>
      <div className="generator-dialog">
        <div className="generator-header">
          <div className="generator-header-left">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5M18 5l2-2-2 2"/></svg>
            <h2>{t('generator.title')}</h2>
          </div>
          <button onClick={() => setGeneratorOpen(false)} className="modal-close">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <div className="generator-body">
          <div className="generator-output">
            <p className="generator-output-text">
              {password || t('generator.clickGenerate')}
            </p>
          </div>

          <div className="generator-btns">
            <button className="btn-regenerate" onClick={generate}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
              {t('generator.regenerate')}
            </button>
            <button className="btn-copy" onClick={handleCopy}>
              {copied ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                  {t('generator.copied')}
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  {t('generator.copy')}
                </>
              )}
            </button>
          </div>

          <div className="gen-length">
            <div className="gen-length-header">
              <span className="gen-section-label" style={{ marginBottom: 0 }}>{t('generator.length')}</span>
              <span className="gen-length-value">{length}</span>
            </div>
            <input
              type="range"
              min={8}
              max={48}
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
            />
          </div>

          <div className="score-gauge-card" style={{ marginBottom: '20px' }}>
            <div className="score-title-row">
              <span>{t('generator.strengthLabel')}：<span style={{ color: strength.color?.includes('red') ? 'var(--red)' : strength.color?.includes('amber') || strength.color?.includes('yellow') ? 'var(--amber)' : 'var(--green)' }}>{strength.label}</span></span>
              <span style={{ color: 'var(--accent)' }}>{strength.percentage}%</span>
            </div>
            <div className="score-bar-bg">
              <div className="score-bar-fill" style={{
                width: `${strength.percentage}%`,
                background: strength.color?.includes('red') ? 'var(--red)' : strength.color?.includes('amber') || strength.color?.includes('yellow') ? 'var(--amber)' : 'var(--green)',
              }} />
            </div>
          </div>

          <div className="gen-checkboxes">
            <label className={`gen-checkbox${uppercase ? ' checked' : ''}`} onClick={(e) => { e.preventDefault(); setUppercase(!uppercase); }}>
              <div className="checkbox">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span className="gen-checkbox-label">{t('generator.uppercase')} A-Z</span>
            </label>
            <label className={`gen-checkbox${lowercase ? ' checked' : ''}`} onClick={(e) => { e.preventDefault(); setLowercase(!lowercase); }}>
              <div className="checkbox">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span className="gen-checkbox-label">{t('generator.lowercase')} a-z</span>
            </label>
            <label className={`gen-checkbox${digits ? ' checked' : ''}`} onClick={(e) => { e.preventDefault(); setDigits(!digits); }}>
              <div className="checkbox">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span className="gen-checkbox-label">{t('generator.digits')} 0-9</span>
            </label>
            <label className={`gen-checkbox${symbols ? ' checked' : ''}`} onClick={(e) => { e.preventDefault(); setSymbols(!symbols); }}>
              <div className="checkbox">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span className="gen-checkbox-label">{t('generator.symbols')} !@#$</span>
            </label>
            <label className={`gen-checkbox${excludeAmbiguous ? ' checked' : ''}`} onClick={(e) => { e.preventDefault(); setExcludeAmbiguous(!excludeAmbiguous); }}>
              <div className="checkbox">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <span className="gen-checkbox-label">{t('generator.excludeAmbiguous')} 0O 1lI</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
