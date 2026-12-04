import { useCallback, useEffect, useState } from 'react';
import { LanternDB, Repository } from '../data/repository';
import { deriveAll, type TaskState } from '../domain/revisionGraph';

export const repo = new Repository(new LanternDB());

export function useTasks() {
  const [tasks, setTasks] = useState<TaskState[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      setTasks(deriveAll(await repo.all()));
      setError(null);
    } catch (e) {
      setError(`Local storage unavailable: ${(e as Error).message}. Private browsing or disabled storage can cause this.`);
      setTasks([]);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return { tasks, error, refresh };
}

export type Readiness = 'checking' | 'ready' | 'not-ready' | 'unsupported';

/** "Ready offline" only when a service worker controls this page AND the precache holds the app shell. */
export function useOfflineReadiness() {
  const [state, setState] = useState<Readiness>('checking');
  const [online, setOnline] = useState(navigator.onLine);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    let cancelled = false;
    const check = async () => {
      if (!('serviceWorker' in navigator) || !('caches' in window)) return setState('unsupported');
      const controlled = !!navigator.serviceWorker.controller;
      let cached = false;
      try {
        cached = !!(await caches.match('/index.html', { ignoreSearch: true })) || !!(await caches.match('index.html', { ignoreSearch: true }));
      } catch {
        cached = false;
      }
      if (!cancelled) setState(controlled && cached ? 'ready' : 'not-ready');
    };
    void check();
    navigator.serviceWorker?.addEventListener('controllerchange', check);
    const t = window.setInterval(check, 3000);
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
    return () => {
      cancelled = true;
      window.clearInterval(t);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
      navigator.serviceWorker?.removeEventListener('controllerchange', check);
    };
  }, []);
  const requestPersist = async () => setPersisted((await navigator.storage?.persist?.()) ?? null);
  return { state, online, persisted, requestPersist };
}
