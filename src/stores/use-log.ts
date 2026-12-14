import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync } from 'expo-sqlite';
import { create } from 'zustand';
import { migrate } from '../database/connection';
import { Repository } from '../database/repository';
import type { Profile, Settings, Targets } from '../domain/models';
import { INITIAL_SETTINGS } from '../domain/models';

type GoalVersion = { date: string; targets: Targets };

interface LogState {
  repository: Repository | null;
  profile: Profile | null;
  settings: Settings;
  goals: GoalVersion[];
  revision: number;
  openedDate: string | null;
  refresh: () => void;
  openDate: (date: string | null) => void;
}

export const useLog = create<LogState>((set, get) => ({
  repository: null, profile: null, settings: INITIAL_SETTINGS, goals: [], revision: 0, openedDate: null,
  refresh: () => {
    const repo = get().repository;
    if (!repo) return;
    const profile = repo.profile();
    set(state => ({
      revision: state.revision + 1, profile, settings: repo.settings(),
      goals: profile ? repo.goalVersions() : [],
      openedDate: profile ? state.openedDate : null,
    }));
  },
  openDate: openedDate => set({ openedDate }),
}));

let initialization: Promise<void> | null = null;

export function initializeLog() {
  initialization ??= (async () => {
    const db = await openDatabaseAsync('macrolog.sqlite');
    try {
      migrate(db);
      useLog.setState({ repository: new Repository(db, randomUUID) });
      useLog.getState().refresh();
      const { initializeCloud } = await import('./cloud');
      await initializeCloud(db);
    } catch (error) {
      await db.closeAsync();
      useLog.setState({ repository: null });
      throw error;
    }
  })().catch(error => {
    initialization = null;
    throw error;
  });
  return initialization;
}

export function useRepo(): Repository {
  const repo = useLog(state => state.repository);
  if (!repo) throw new Error('No se pudo abrir la base de datos.');
  return repo;
}

export function targetFor(goals: GoalVersion[], day: string): Targets | undefined {
  return (goals.find(goal => goal.date <= day) ?? goals.at(-1))?.targets;
}
