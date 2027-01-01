import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { hubApi } from '../api/hubApi';
import type { AuthUser, PublicConfig, TeamSummary, TrackItem } from '../types/ui';

interface HubContextValue {
  config: PublicConfig | null;
  user: AuthUser | null;
  team: TeamSummary | null;
  games: TrackItem[];
  loading: boolean;
  setSession: (user: AuthUser | null, team: TeamSummary | null) => void;
  setTeam: (team: TeamSummary | null) => void;
  refreshAll: () => Promise<void>;
  refreshGames: () => Promise<void>;
  logout: () => Promise<void>;
}

const HubContext = createContext<HubContextValue | null>(null);

export function HubProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [team, setTeam] = useState<TeamSummary | null>(null);
  const [games, setGames] = useState<TrackItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshGames = useCallback(async () => {
    try {
      const res = await hubApi.getGames();
      setGames(res.games);
    } catch {
      // Keep previous list if offline momentarily
    }
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [cfg, me, gms] = await Promise.all([
        hubApi.getConfig(),
        hubApi.me(),
        hubApi.getGames(),
      ]);
      setConfig(cfg);
      setUser(me.user);
      setTeam(me.team);
      setGames(gms.games);
    } catch {
      // Server may be starting up
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Pages stay open for hours: notice by themselves when the event starts, pauses, ends or opens Stage 2.
  useEffect(() => {
    const look = () => {
      if (document.hidden) return;
      hubApi.getConfig().then(setConfig).catch(() => {});
      void refreshGames();
    };
    const timer = window.setInterval(look, 15_000);
    document.addEventListener('visibilitychange', look);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', look); };
  }, [refreshGames]);

  const setSession = useCallback((nextUser: AuthUser | null, nextTeam: TeamSummary | null) => {
    setUser(nextUser);
    setTeam(nextTeam);
  }, []);

  const logout = useCallback(async () => {
    await hubApi.logout();
    setUser(null);
    setTeam(null);
    await refreshGames();
  }, [refreshGames]);

  return (
    <HubContext.Provider
      value={{
        config,
        user,
        team,
        games,
        loading,
        setSession,
        setTeam,
        refreshAll,
        refreshGames,
        logout,
      }}
    >
      {children}
    </HubContext.Provider>
  );
}

export function useHub() {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error('useHub must be used inside HubProvider');
  return ctx;
}
