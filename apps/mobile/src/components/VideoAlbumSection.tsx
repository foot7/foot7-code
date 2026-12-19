import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { VideoView, useVideoPlayer } from 'expo-video';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { EmptyState, InlineSectionHead } from './UiPrimitives';
import { isSafeExternalHttpUrl } from '../lib/api';
import { COLORS } from '../theme/colors';

export interface VideoAlbumItem {
  id: string;
  title: string;
  url: string;
}

export function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') return parsed.searchParams.get('v');
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function InlineExoStage({
  url,
  title,
  autoPlay,
  posterUri,
  subtitleFallback
}: {
  url: string;
  title: string;
  autoPlay: boolean;
  posterUri: string | null;
  subtitleFallback: string;
}) {
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [hasError, setHasError] = useState(false);

  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
    if (autoPlay) {
      p.play();
    }
  });

  useEffect(() => {
    const playSub = player.addListener('playingChange', ({ isPlaying: nextPlaying }) => {
      setIsPlaying(nextPlaying);
    });
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') {
        setHasError(true);
      } else if (status === 'readyToPlay') {
        setHasError(false);
      }
    });
    return () => {
      playSub.remove();
      statusSub.remove();
    };
  }, [player]);

  const togglePlay = () => {
    if (player.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  return (
    <View style={styles.videoCard}>
      <View style={styles.videoStage}>
        {hasError ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              void Linking.openURL(url).catch(() => {});
            }}
            style={styles.videoErrorOverlay}
          >
            <View style={styles.playCircle}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="#000000">
                <Path d="M8 5.5v13l11-6.5-11-6.5z" />
              </Svg>
            </View>
            <Text style={styles.mutedSmall}>اضغط لفتح الفيديو خارجياً</Text>
          </TouchableOpacity>
        ) : (
          <>
            <VideoView
              player={player}
              style={styles.videoThumb}
              contentFit="contain"
              nativeControls
              surfaceType="textureView"
              fullscreenOptions={{ enable: true }}
              useExoShutter={false}
              onFirstFrameRender={() => setFirstFrameReady(true)}
            />
            {!firstFrameReady ? (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={togglePlay}
                style={styles.videoPosterCover}
              >
                {posterUri ? (
                  <Image source={{ uri: posterUri }} style={styles.videoThumb} resizeMode="cover" />
                ) : null}
                <View style={styles.videoScrim}>
                  {posterUri ? (
                    <View style={styles.playCircle}>
                      <Svg width={20} height={20} viewBox="0 0 24 24" fill="#000000">
                        <Path d="M8 5.5v13l11-6.5-11-6.5z" />
                      </Svg>
                    </View>
                  ) : (
                    <ActivityIndicator size="small" color={COLORS.lime} />
                  )}
                </View>
              </TouchableOpacity>
            ) : null}
          </>
        )}
      </View>

      <TouchableOpacity activeOpacity={0.82} style={styles.videoMeta} onPress={togglePlay}>
        <View style={{ flex: 1 }}>
          <Text style={styles.boldWhite} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.limeSmall}>
            {isPlaying ? 'جاري التشغيل • اضغط للتحكم أو التكبير' : subtitleFallback}
          </Text>
        </View>
        <Text style={styles.videoPlayPill}>{isPlaying ? 'إيقاف' : 'تشغيل'}</Text>
      </TouchableOpacity>
    </View>
  );
}

function DirectVideoCard({
  video,
  autoMountPlayer,
  subtitleFallback
}: {
  video: VideoAlbumItem;
  autoMountPlayer: boolean;
  subtitleFallback: string;
}) {
  const [thumbUri, setThumbUri] = useState<string | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setThumbUri(null);
    setThumbFailed(false);
    setActivated(false);

    getThumbnailAsync(video.url, { time: 500, quality: 0.78 })
      .then((res) => {
        if (!cancelled && res?.uri) {
          setThumbUri(res.uri);
        } else if (!cancelled) {
          setThumbFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setThumbFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [video.url]);

  if (autoMountPlayer || activated || thumbFailed) {
    return (
      <InlineExoStage
        url={video.url}
        title={video.title}
        autoPlay={activated}
        posterUri={thumbUri}
        subtitleFallback={subtitleFallback}
      />
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.videoCard}
      onPress={() => setActivated(true)}
    >
      <View style={styles.videoStage}>
        {thumbUri ? (
          <Image source={{ uri: thumbUri }} style={styles.videoThumb} resizeMode="cover" />
        ) : null}
        <View style={styles.videoScrim}>
          {thumbUri ? (
            <View style={styles.playCircle}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="#000000">
                <Path d="M8 5.5v13l11-6.5-11-6.5z" />
              </Svg>
            </View>
          ) : (
            <ActivityIndicator size="small" color={COLORS.lime} />
          )}
        </View>
      </View>
      <View style={styles.videoMeta}>
        <View style={{ flex: 1 }}>
          <Text style={styles.boldWhite} numberOfLines={1}>
            {video.title}
          </Text>
          <Text style={styles.limeSmall}>{subtitleFallback}</Text>
        </View>
        <Text style={styles.videoPlayPill}>تشغيل</Text>
      </View>
    </TouchableOpacity>
  );
}

/**
 * Reusable in-app video album section supporting uploaded direct videos (expo-video + frame thumbnails)
 * and external YouTube clips. Used by both PlayerDetailScreen and ClubDetailScreen.
 */
export function VideoAlbumSection({
  contextKey,
  title,
  videos,
  emptyMessage,
  subtitleFallback = 'فيديو • اضغط للتشغيل داخل التطبيق'
}: {
  contextKey: string;
  title: string;
  videos: VideoAlbumItem[];
  emptyMessage?: string;
  subtitleFallback?: string;
}) {
  if (videos.length === 0) {
    if (!emptyMessage) return null;
    return (
      <>
        <InlineSectionHead title={title} />
        <EmptyState message={emptyMessage} />
      </>
    );
  }

  return (
    <>
      <InlineSectionHead title={title} />
      <View style={styles.listGap}>
        {videos.map((v, idx) => {
          const ytId = extractYouTubeId(v.url);
          if (!ytId) {
            return (
              <DirectVideoCard
                key={`${contextKey}-${v.id || v.url}-${idx}`}
                video={v}
                autoMountPlayer={idx === 0}
                subtitleFallback={subtitleFallback}
              />
            );
          }
          return (
            <TouchableOpacity
              key={`${contextKey}-${v.id || v.url}-${idx}`}
              activeOpacity={0.85}
              style={styles.videoCard}
              onPress={() => {
                if (isSafeExternalHttpUrl(v.url)) {
                  void Linking.openURL(v.url).catch(() => {});
                }
              }}
            >
              <View style={styles.videoStage}>
                <Image
                  source={{ uri: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` }}
                  style={styles.videoThumb}
                  resizeMode="cover"
                />
                <View style={styles.videoScrim}>
                  <View style={styles.playCircle}>
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="#000000">
                      <Path d="M8 5.5v13l11-6.5-11-6.5z" />
                    </Svg>
                  </View>
                </View>
              </View>
              <View style={styles.videoMeta}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.boldWhite} numberOfLines={1}>
                    {v.title}
                  </Text>
                  <Text style={styles.limeSmall}>YouTube • اضغط للمشاهدة</Text>
                </View>
                <Text style={styles.videoPlayPill}>تشغيل</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  listGap: { gap: 10 },
  boldWhite: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain, flexShrink: 1 },
  mutedSmall: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  limeSmall: { fontSize: 11.5, fontWeight: '800', color: COLORS.lime },
  videoCard: {
    backgroundColor: '#070a08',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    overflow: 'hidden'
  },
  videoStage: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#050705',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center'
  },
  videoThumb: {
    width: '100%',
    height: '100%'
  },
  videoPosterCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#050705',
    alignItems: 'center',
    justifyContent: 'center'
  },
  videoErrorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#050705',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  videoScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.38)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  playCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  videoMeta: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  videoPlayPill: {
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    color: COLORS.lime,
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    overflow: 'hidden'
  }
});
