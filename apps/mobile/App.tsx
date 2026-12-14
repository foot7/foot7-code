import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  Easing,
  I18nManager,
  StyleSheet,
  View
} from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BottomTabs, type MainTabKey } from './src/components/BottomTabs';
import { TopHeader } from './src/components/TopHeader';
import { ApiRequestError, foot7Api, setRealtimeSyncVersion } from './src/lib/api';
import { clearAllCachedQueries, readCachedQuery, writeCachedQuery } from './src/lib/cacheSnapshot';
import {
  clearFanSession,
  markOnboardingSeen,
  readFanSession,
  readOnboardingSeen,
  writeFanSession
} from './src/lib/fanSession';
import { mobileRealtimeClient } from './src/lib/supabase';
import { AccountScreen } from './src/screens/AccountScreen';
import { ClubDetailScreen } from './src/screens/ClubDetailScreen';
import { ClubsScreen } from './src/screens/ClubsScreen';
import { FanAuthScreen } from './src/screens/FanAuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { OnboardingScreen, SplashScreen } from './src/screens/IntroScreens';
import { LeagueScreen } from './src/screens/LeagueScreen';
import { MatchDetailScreen } from './src/screens/MatchDetailScreen';
import { MatchesScreen } from './src/screens/MatchesScreen';
import { NewsDetailScreen } from './src/screens/NewsDetailScreen';
import { PlayerDetailScreen } from './src/screens/PlayerDetailScreen';
import { PlayersScreen } from './src/screens/PlayersScreen';
import { COLORS } from './src/theme/colors';
import type { FanSession, MatchRecord, NewsArticle } from './src/types';

I18nManager.allowRTL(true);
if (!I18nManager.isRTL) {
  I18nManager.forceRTL(true);
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 1000 * 60 * 60,
      retry: 2,
      refetchOnReconnect: true
    }
  }
});

type Route =
  | { name: 'splash' }
  | { name: 'onboarding' }
  | { name: 'auth' }
  | { name: 'tab'; tab: MainTabKey }
  | { name: 'matches' }
  | { name: 'match'; match: MatchRecord }
  | { name: 'news'; article: NewsArticle }
  | { name: 'club'; clubId: string }
  | { name: 'player'; playerId: string };

/** Keeps tab state mounted while playing a crisp 60fps native fade + rise on focus. */
function AnimatedTabPane({
  active,
  children
}: {
  active: boolean;
  children: React.ReactNode;
}) {
  const opacity = useRef(new Animated.Value(active ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(active ? 0 : 10)).current;

  useEffect(() => {
    if (!active) return;
    opacity.setValue(0.45);
    translateY.setValue(10);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.spring(translateY, {
        toValue: 0,
        friction: 9,
        tension: 110,
        useNativeDriver: true
      })
    ]).start();
  }, [active, opacity, translateY]);

  return (
    <Animated.View
      style={[
        styles.tabPane,
        !active && styles.hiddenPane,
        active && { opacity, transform: [{ translateY }] }
      ]}
    >
      {children}
    </Animated.View>
  );
}

export default function App() {
  const [stack, setStack] = useState<Route[]>([{ name: 'splash' }]);
  const [visitedTabs, setVisitedTabs] = useState<MainTabKey[]>(['home']);
  const [session, setSession] = useState<FanSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [onboardingSeen, setOnboardingSeen] = useState(false);
  const bootEpochRef = useRef(0);

  const sessionUserId = session?.fan.id ?? null;
  const current = stack[stack.length - 1];

  const pushRoute = useCallback((route: Route) => {
    setStack((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.name === route.name) {
        if (route.name === 'matches') return prev;
        if (route.name === 'club' && top.name === 'club' && top.clubId === route.clubId) {
          return prev;
        }
        if (route.name === 'player' && top.name === 'player' && top.playerId === route.playerId) {
          return prev;
        }
        if (route.name === 'match' && top.name === 'match' && top.match.id === route.match.id) {
          return prev;
        }
        if (route.name === 'news' && top.name === 'news' && top.article.id === route.article.id) {
          return prev;
        }
      }
      return [...prev, route];
    });
  }, []);

  const switchTab = useCallback((tab: MainTabKey) => {
    setVisitedTabs((prev) => (prev.includes(tab) ? prev : [...prev, tab]));
    setStack([{ name: 'tab', tab }]);
  }, []);

  const goBack = useCallback(() => {
    setStack((prev) =>
      prev.length > 1 ? prev.slice(0, -1) : [{ name: 'tab', tab: 'home' }]
    );
  }, []);

  // Hydrate and verify Fan session + one-time onboarding state on cold startup
  useEffect(() => {
    let cancelled = false;
    const myEpoch = bootEpochRef.current;
    (async () => {
      const [saved, seenOnb] = await Promise.all([
        readFanSession(),
        readOnboardingSeen()
      ]);
      if (cancelled || myEpoch !== bootEpochRef.current) return;
      setOnboardingSeen(seenOnb || Boolean(saved));
      if (saved) {
        if (!seenOnb) void markOnboardingSeen();
        setSession(saved);
        setSessionChecked(true);
        try {
          const verified = await foot7Api.verifyFanSession(saved.accessToken);
          if (!cancelled && myEpoch === bootEpochRef.current && verified?.fan) {
            const refreshed: FanSession = {
              fan: verified.fan,
              accessToken: saved.accessToken,
              refreshToken: saved.refreshToken
            };
            setSession(refreshed);
            void writeFanSession(refreshed);
          }
        } catch (err) {
          if (
            !cancelled &&
            myEpoch === bootEpochRef.current &&
            err instanceof ApiRequestError &&
            err.status === 401
          ) {
            if (saved.refreshToken) {
              try {
                const renewed = await foot7Api.refreshFanSession(saved.refreshToken);
                if (
                  !cancelled &&
                  myEpoch === bootEpochRef.current &&
                  renewed?.fan &&
                  renewed?.accessToken
                ) {
                  const nextSess: FanSession = {
                    fan: renewed.fan,
                    accessToken: renewed.accessToken,
                    refreshToken: renewed.refreshToken ?? saved.refreshToken
                  };
                  setSession(nextSess);
                  void writeFanSession(nextSess);
                  return;
                }
              } catch (refreshErr) {
                if (
                  cancelled ||
                  myEpoch !== bootEpochRef.current ||
                  !(refreshErr instanceof ApiRequestError && refreshErr.status === 401)
                ) {
                  return;
                }
              }
            }
            queryClient.clear();
            await Promise.all([clearFanSession(), clearAllCachedQueries()]);
            if (!cancelled && myEpoch === bootEpochRef.current) {
              setSession(null);
              setVisitedTabs(['home']);
              setStack([{ name: 'auth' }]);
            }
          }
        }
      } else {
        setSessionChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Only warm & prefetch league data AFTER Fan signs in
  useEffect(() => {
    if (!sessionUserId) return;
    let cancelled = false;
    (async () => {
      const [cHome, cLeague, cClubs, cPlayers] = await Promise.all([
        readCachedQuery('home'),
        readCachedQuery('league:group1'),
        readCachedQuery('clubs:all'),
        readCachedQuery('players:all')
      ]);
      if (cancelled) return;
      if (cHome) queryClient.setQueryData(['home'], cHome, { updatedAt: 0 });
      if (cLeague) queryClient.setQueryData(['league', 'group1'], cLeague, { updatedAt: 0 });
      if (cClubs) queryClient.setQueryData(['clubs', 'all'], cClubs, { updatedAt: 0 });
      if (cPlayers) queryClient.setQueryData(['players', 'all'], cPlayers, { updatedAt: 0 });

      void Promise.all([
        queryClient.prefetchQuery({
          queryKey: ['home'],
          queryFn: async ({ signal }) => {
            const d = await foot7Api.getHome(signal);
            void writeCachedQuery('home', d);
            return d;
          }
        }),
        queryClient.prefetchQuery({
          queryKey: ['league', 'group1'],
          queryFn: async ({ signal }) => {
            const d = await foot7Api.getLeagueOverview('group1', signal);
            void writeCachedQuery('league:group1', d);
            return d;
          }
        }),
        queryClient.prefetchQuery({
          queryKey: ['clubs', 'all'],
          queryFn: async ({ signal }) => {
            const d = await foot7Api.getClubs('all', signal);
            void writeCachedQuery('clubs:all', d);
            return d;
          }
        }),
        queryClient.prefetchQuery({
          queryKey: ['players', 'all'],
          queryFn: async ({ signal }) => {
            const d = await foot7Api.getPlayers(signal);
            void writeCachedQuery('players:all', d);
            return d;
          }
        })
      ]);
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionUserId]);

  // Global realtime sync across Home, League, Matches, Clubs, Players, and Detail screens
  const isAuthed = Boolean(sessionUserId);

  const invalidateAllLeagueData = useCallback(() => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ['home'] }),
      queryClient.invalidateQueries({ queryKey: ['matches'] }),
      queryClient.invalidateQueries({ queryKey: ['league'] }),
      queryClient.invalidateQueries({ queryKey: ['clubs'] }),
      queryClient.invalidateQueries({ queryKey: ['club'] }),
      queryClient.invalidateQueries({ queryKey: ['players'] }),
      queryClient.invalidateQueries({ queryKey: ['player'] })
    ]);
  }, []);

  useEffect(() => {
    const client = mobileRealtimeClient;
    if (!isAuthed || !client) return;

    const patchLiveMatchPayload = (payload: Record<string, unknown> | undefined) => {
      if (!payload || typeof payload.matchId !== 'string') return;
      const patchMatch = (m: MatchRecord): MatchRecord =>
        m.id === payload.matchId
          ? {
              ...m,
              status:
                payload.status === 'live' ||
                payload.status === 'upcoming' ||
                payload.status === 'finished' ||
                payload.status === 'postponed'
                  ? payload.status
                  : m.status,
              home_score:
                typeof payload.homeScore === 'number' ? payload.homeScore : m.home_score,
              away_score:
                typeof payload.awayScore === 'number' ? payload.awayScore : m.away_score,
              current_minute:
                typeof payload.currentMinute === 'string' || payload.currentMinute === null
                  ? payload.currentMinute
                  : m.current_minute,
              scorers: Array.isArray(payload.scorers)
                ? (payload.scorers as string[])
                : m.scorers
            }
          : m;

      queryClient.setQueriesData<{ matches?: MatchRecord[] }>(
        { queryKey: ['matches'] },
        (old) =>
          old && Array.isArray(old.matches)
            ? { ...old, matches: old.matches.map(patchMatch) }
            : old
      );
      queryClient.setQueryData<{ matches?: MatchRecord[] } & Record<string, unknown>>(
        ['home'],
        (old) =>
          old && Array.isArray(old.matches)
            ? { ...old, matches: old.matches.map(patchMatch) }
            : old
      );
    };

    const handleBroadcastSync = (
      eventName: 'match_update' | 'league_sync',
      msg: Record<string, unknown>
    ) => {
      const payload =
        msg?.payload && typeof msg.payload === 'object'
          ? (msg.payload as Record<string, unknown>)
          : undefined;
      if (payload && (typeof payload.syncVersion === 'string' || typeof payload.syncVersion === 'number')) {
        setRealtimeSyncVersion(payload.syncVersion);
      } else {
        setRealtimeSyncVersion(Date.now());
      }
      if (eventName === 'match_update') {
        patchLiveMatchPayload(payload);
      }
      invalidateAllLeagueData();
    };

    const channel = client
      .channel('foot7:live-matches')
      .on('broadcast', { event: 'match_update' }, (msg) =>
        handleBroadcastSync('match_update', msg)
      )
      .on('broadcast', { event: 'league_sync' }, (msg) =>
        handleBroadcastSync('league_sync', msg)
      )
      .subscribe();

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        setRealtimeSyncVersion(String(Math.floor(Date.now() / 5000)));
        invalidateAllLeagueData();
      }
    });

    return () => {
      appSub.remove();
      void client.removeChannel(channel);
    };
  }, [isAuthed, invalidateAllLeagueData]);

  const handleAuthenticated = useCallback((nextSession: FanSession) => {
    bootEpochRef.current += 1;
    setSession(nextSession);
    setVisitedTabs(['home']);
    setStack([{ name: 'tab', tab: 'home' }]);
  }, []);

  const handleLogout = useCallback(async () => {
    bootEpochRef.current += 1;
    queryClient.clear();
    await Promise.all([clearFanSession(), clearAllCachedQueries()]);
    setSession(null);
    setVisitedTabs(['home']);
    setStack([{ name: 'auth' }]);
  }, []);

  // Handle Android physical/system back button inside the navigation stack
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!session) return false;
      if (stack.length > 1) {
        goBack();
        return true;
      }
      if (current.name === 'tab' && current.tab !== 'home') {
        switchTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [session, stack.length, current, goBack, switchTab]);

  const activeBottomTab: MainTabKey | 'matches' =
    current.name === 'tab'
      ? current.tab
      : current.name === 'club'
      ? 'clubs'
      : current.name === 'player'
      ? 'players'
      : current.name === 'matches' || current.name === 'match'
      ? 'matches'
      : 'home';

  const isTabRoute = current.name === 'tab';

  const handleSplashEnter = useCallback(() => {
    if (!sessionChecked) return;
    if (session) {
      setStack([{ name: 'tab', tab: 'home' }]);
    } else if (onboardingSeen) {
      setStack([{ name: 'auth' }]);
    } else {
      setStack([{ name: 'onboarding' }]);
    }
  }, [sessionChecked, session, onboardingSeen]);

  const handleOnboardingDone = useCallback(() => {
    setOnboardingSeen(true);
    void markOnboardingSeen();
    setStack([session ? { name: 'tab', tab: 'home' } : { name: 'auth' }]);
  }, [session]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
          <StatusBar style="light" />
          {current.name === 'splash' ? (
            <SplashScreen ready={sessionChecked} onEnter={handleSplashEnter} />
          ) : current.name === 'onboarding' ? (
            <OnboardingScreen onDone={handleOnboardingDone} />
          ) : !session || current.name === 'auth' ? (
            <FanAuthScreen onAuthenticated={handleAuthenticated} />
          ) : (
            <View style={styles.root}>
              <TopHeader
                showBack={!isTabRoute}
                isMatches={current.name === 'matches' || current.name === 'match'}
                onBack={goBack}
                onOpenMatches={() => pushRoute({ name: 'matches' })}
              />

              <View style={styles.content}>
                {visitedTabs.includes('home') ? (
                  <AnimatedTabPane active={isTabRoute && current.tab === 'home'}>
                    <HomeScreen
                      onOpenMatches={() => pushRoute({ name: 'matches' })}
                      onOpenLeague={() => switchTab('league')}
                      onOpenMatch={(match) => pushRoute({ name: 'match', match })}
                      onOpenNews={(article) => pushRoute({ name: 'news', article })}
                    />
                  </AnimatedTabPane>
                ) : null}

                {visitedTabs.includes('league') ? (
                  <AnimatedTabPane active={isTabRoute && current.tab === 'league'}>
                    <LeagueScreen
                      onOpenClub={(clubId) => pushRoute({ name: 'club', clubId })}
                      onOpenPlayer={(playerId) => pushRoute({ name: 'player', playerId })}
                      onOpenMatches={() => pushRoute({ name: 'matches' })}
                      onOpenMatch={(match) => pushRoute({ name: 'match', match })}
                      onOpenPlayers={() => switchTab('players')}
                    />
                  </AnimatedTabPane>
                ) : null}

                {visitedTabs.includes('clubs') ? (
                  <AnimatedTabPane active={isTabRoute && current.tab === 'clubs'}>
                    <ClubsScreen onOpenClub={(clubId) => pushRoute({ name: 'club', clubId })} />
                  </AnimatedTabPane>
                ) : null}

                {visitedTabs.includes('players') ? (
                  <AnimatedTabPane active={isTabRoute && current.tab === 'players'}>
                    <PlayersScreen
                      onOpenPlayer={(playerId) => pushRoute({ name: 'player', playerId })}
                    />
                  </AnimatedTabPane>
                ) : null}

                {visitedTabs.includes('account') ? (
                  <AnimatedTabPane active={isTabRoute && current.tab === 'account'}>
                    <AccountScreen
                      fan={session.fan}
                      onOpenClub={(clubId) => pushRoute({ name: 'club', clubId })}
                      onLogout={() => {
                        void handleLogout();
                      }}
                    />
                  </AnimatedTabPane>
                ) : null}

                {current.name === 'matches' ? (
                  <View style={styles.tabPane}>
                    <MatchesScreen onOpenMatch={(match) => pushRoute({ name: 'match', match })} />
                  </View>
                ) : null}

                {current.name === 'match' ? (
                  <View style={styles.tabPane}>
                    <MatchDetailScreen initialMatch={current.match} />
                  </View>
                ) : null}

                {current.name === 'news' ? (
                  <View style={styles.tabPane}>
                    <NewsDetailScreen
                      initialArticle={current.article}
                      onOpenNews={(article) => pushRoute({ name: 'news', article })}
                    />
                  </View>
                ) : null}

                {current.name === 'club' ? (
                  <View style={styles.tabPane}>
                    <ClubDetailScreen
                      clubId={current.clubId}
                      onOpenPlayer={(playerId) => pushRoute({ name: 'player', playerId })}
                    />
                  </View>
                ) : null}

                {current.name === 'player' ? (
                  <View style={styles.tabPane}>
                    <PlayerDetailScreen playerId={current.playerId} />
                  </View>
                ) : null}
              </View>

              <BottomTabs activeTab={activeBottomTab} onSelect={switchTab} />
            </View>
          )}
        </SafeAreaView>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgApp
  },
  content: {
    flex: 1
  },
  tabPane: {
    flex: 1
  },
  hiddenPane: {
    display: 'none'
  }
});
