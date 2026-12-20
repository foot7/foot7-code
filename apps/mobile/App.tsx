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
  readFanSession,
  writeFanSession
} from './src/lib/fanSession';
import { mobileRealtimeClient } from './src/lib/supabase';
import { AccountInfoScreen, type AccountInfoSectionKey } from './src/screens/AccountInfoScreen';
import { AccountScreen } from './src/screens/AccountScreen';
import { ClubDetailScreen } from './src/screens/ClubDetailScreen';
import { ClubsScreen } from './src/screens/ClubsScreen';
import { FanAuthScreen } from './src/screens/FanAuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SplashScreen } from './src/screens/IntroScreens';
import { LeagueScreen } from './src/screens/LeagueScreen';
import { NewsDetailScreen } from './src/screens/NewsDetailScreen';
import { PlayerDetailScreen } from './src/screens/PlayerDetailScreen';
import { PlayersScreen } from './src/screens/PlayersScreen';
import { COLORS } from './src/theme/colors';
import type { FanSession, NewsArticle } from './src/types';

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
  | { name: 'auth' }
  | { name: 'tab'; tab: MainTabKey }
  | { name: 'news'; article: NewsArticle }
  | { name: 'club'; clubId: string }
  | { name: 'player'; playerId: string }
  | { name: 'account_info'; section: AccountInfoSectionKey };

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
  const bootEpochRef = useRef(0);

  const sessionUserId = session?.fan.id ?? null;
  const current = stack[stack.length - 1];

  const pushRoute = useCallback((route: Route) => {
    setStack((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.name === route.name) {
        if (route.name === 'club' && top.name === 'club' && top.clubId === route.clubId) {
          return prev;
        }
        if (route.name === 'player' && top.name === 'player' && top.playerId === route.playerId) {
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

  // Hydrate and verify Fan session on cold startup
  useEffect(() => {
    let cancelled = false;
    const myEpoch = bootEpochRef.current;
    (async () => {
      const saved = await readFanSession();
      if (cancelled || myEpoch !== bootEpochRef.current) return;
      if (saved) {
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
      const [cHome, cLeague, cClubs, cPlayers, cAbout] = await Promise.all([
        readCachedQuery('home'),
        readCachedQuery('league:group1'),
        readCachedQuery('clubs:all'),
        readCachedQuery('players:all'),
        readCachedQuery('about')
      ]);
      if (cancelled) return;
      if (cHome) queryClient.setQueryData(['home'], cHome, { updatedAt: 0 });
      if (cLeague) queryClient.setQueryData(['league', 'group1'], cLeague, { updatedAt: 0 });
      if (cClubs) queryClient.setQueryData(['clubs', 'all'], cClubs, { updatedAt: 0 });
      if (cPlayers) queryClient.setQueryData(['players', 'all'], cPlayers, { updatedAt: 0 });
      if (cAbout) queryClient.setQueryData(['about'], cAbout, { updatedAt: 0 });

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
          queryKey: ['about'],
          queryFn: async ({ signal }) => {
            const d = await foot7Api.getAbout(signal);
            void writeCachedQuery('about', d);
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

  // Global realtime sync across Home, League, Clubs, Transfers, and Detail screens
  const isAuthed = Boolean(sessionUserId);

  const invalidateAllLeagueData = useCallback(() => {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ['home'] }),
      queryClient.invalidateQueries({ queryKey: ['about'] }),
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

    const handleBroadcastSync = (msg: Record<string, unknown>) => {
      const payload =
        msg?.payload && typeof msg.payload === 'object'
          ? (msg.payload as Record<string, unknown>)
          : undefined;
      if (payload && (typeof payload.syncVersion === 'string' || typeof payload.syncVersion === 'number')) {
        setRealtimeSyncVersion(payload.syncVersion);
      } else {
        setRealtimeSyncVersion(Date.now());
      }
      invalidateAllLeagueData();
    };

    const channel = client
      .channel('foot7:live-matches')
      .on('broadcast', { event: 'match_update' }, handleBroadcastSync)
      .on('broadcast', { event: 'league_sync' }, handleBroadcastSync)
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

  const activeBottomTab: MainTabKey =
    current.name === 'tab'
      ? current.tab
      : current.name === 'club'
      ? 'clubs'
      : current.name === 'player'
      ? 'players'
      : current.name === 'account_info'
      ? 'account'
      : 'home';

  const isTabRoute = current.name === 'tab';

  const handleSplashEnter = useCallback(() => {
    if (!sessionChecked) return;
    setStack([session ? { name: 'tab', tab: 'home' } : { name: 'auth' }]);
  }, [sessionChecked, session]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
          <StatusBar style="light" />
          {current.name === 'splash' ? (
            <SplashScreen ready={sessionChecked} onEnter={handleSplashEnter} />
          ) : !session || current.name === 'auth' ? (
            <FanAuthScreen onAuthenticated={handleAuthenticated} />
          ) : (
            <View style={styles.root}>
              <TopHeader showBack={!isTabRoute} onBack={goBack} />

              <View style={styles.content}>
                {visitedTabs.includes('home') ? (
                  <AnimatedTabPane active={isTabRoute && current.tab === 'home'}>
                    <HomeScreen
                      onOpenLeague={() => switchTab('league')}
                      onOpenNews={(article) => pushRoute({ name: 'news', article })}
                    />
                  </AnimatedTabPane>
                ) : null}

                {visitedTabs.includes('league') ? (
                  <AnimatedTabPane active={isTabRoute && current.tab === 'league'}>
                    <LeagueScreen
                      onOpenClub={(clubId) => pushRoute({ name: 'club', clubId })}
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
                      onOpenInfoSection={(section) => pushRoute({ name: 'account_info', section })}
                      onLogout={() => {
                        void handleLogout();
                      }}
                    />
                  </AnimatedTabPane>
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

                {current.name === 'account_info' ? (
                  <View style={styles.tabPane}>
                    <AccountInfoScreen initialSection={current.section} />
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
