import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AppLanguageProvider } from './AppLanguageProvider';
import { useSettingsLanguage } from './settings/SettingsLanguageProvider';
import { setLandingLocale, useLandingLocale } from './landing/LandingShell';

const state = vi.hoisted(() => ({ path: '/', user: { id: 'one' }, get: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => state.path }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: state.user, loading: false }) }));
vi.mock('@/services/personal-profile', () => ({ personalProfileService: { get: state.get } }));
vi.mock('@/components/ui/header-3', () => ({ Header: () => null }));
vi.mock('./landing/footer-column', () => ({ default: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
function Probe() {
  const app = useSettingsLanguage();
  const landing = useLandingLocale();
  return <><output>{app.language}/{landing.locale}</output>
    <button onClick={() => app.applyLanguage('ar')}>confirmed save</button>
    <button onClick={landing.toggleLocale}>visitor choice</button></>;
}
async function render() { await act(async () => root.render(<AppLanguageProvider><Probe /></AppLanguageProvider>)); }
beforeEach(async () => {
  vi.restoreAllMocks(); state.get.mockReset(); state.path = '/'; state.user = { id: 'one' };
  localStorage.clear();
  window.dispatchEvent(new StorageEvent('storage', { key: 'landing-locale' }));
  Object.defineProperty(navigator, 'languages', { configurable: true, value: ['en-US'] });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await render();
  await act(async () => window.dispatchEvent(new StorageEvent('storage', { key: 'landing-locale' })));
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

it('uses the browser on first public visit, then keeps the explicit visitor choice', async () => {
  Object.defineProperty(navigator, 'languages', { configurable: true, value: ['ar-EG', 'en-US'] });
  await render(); expect(host.textContent).toContain('en/ar'); expect(state.get).not.toHaveBeenCalled();
  await act(async () => setLandingLocale('en'));
  expect(localStorage.getItem('landing-locale')).toBe('en');
  state.path = '/about'; await render(); expect(host.textContent).toContain('en/en');
});
it('ignores invalid stored locales and honors saved choices ahead of the browser', async () => {
  localStorage.setItem('landing-locale', 'invalid'); await render(); expect(host.textContent).toContain('en/en');
  localStorage.setItem('landing-locale', 'ar');
  await act(async () => window.dispatchEvent(new StorageEvent('storage', { key: 'landing-locale' })));
  expect(host.textContent).toContain('en/ar');
});
it('keeps a manual choice usable when storage is blocked', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  await render(); expect(host.textContent).toContain('en/en');
  await act(async () => setLandingLocale('ar')); expect(host.textContent).toContain('en/ar');
});
it('loads the personal language throughout the app without changing the public preference', async () => {
  state.path = '/contacts'; state.get.mockResolvedValue({ language: 'ar' });
  await render(); expect(host.textContent).toContain('ar/en');
  state.path = '/settings/general'; await render(); expect(state.get).toHaveBeenCalledTimes(1);
  state.path = '/about'; await render(); expect(host.textContent).toContain('en/en');
  expect(localStorage.getItem('landing-locale')).toBeNull();
});
it('does not let an earlier profile read overwrite a confirmed save', async () => {
  let resolve!: (profile: { language: string }) => void;
  state.get.mockImplementation(() => new Promise(done => { resolve = done; })); state.path = '/contacts';
  await render();
  await act(async () => host.querySelector('button')!.click());
  await act(async () => resolve({ language: 'en' }));
  expect(host.textContent).toContain('ar/en');
});
it('clears the previous user language and ignores their delayed response', async () => {
  let resolve!: (profile: { language: string }) => void;
  state.path = '/contacts'; state.get.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  await render(); state.user = { id: 'two' }; state.get.mockResolvedValue({ language: 'en' }); await render();
  await act(async () => resolve({ language: 'ar' })); expect(host.textContent).toContain('en/en');
});
