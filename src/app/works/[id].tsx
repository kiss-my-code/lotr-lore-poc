import { Image } from 'expo-image';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useMediaLibraryEnabled } from '@/feature-flags/media-library-flag';
import { useWorksGalleryEnabled } from '@/feature-flags/works-gallery-flag';
import { type MiddleEarthWork, middleEarthWorks } from '@/lore/middle-earth-works';
import { workCovers } from '@/lore/work-covers';
import { RedirectHome } from '@/navigation/redirect-home';
import { useScrollBottomPadding } from '@/navigation/use-scroll-bottom-padding';
import { colors, fonts, shadows } from '@/theme/theme';

const kindNames: Readonly<Record<MiddleEarthWork['kind'], string>> = {
  book: 'Book',
  movie: 'Movie',
  'tv-show': 'TV show',
};

// LOTR-13: the work detail screen, opened from the works gallery only. Behind the media-library and works-gallery flags.
export default function WorkDetailScreen() {
  const mediaLibraryEnabled = useMediaLibraryEnabled();
  const worksGalleryEnabled = useWorksGalleryEnabled();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const paddingBottom = useScrollBottomPadding(16);

  if (!mediaLibraryEnabled || !worksGalleryEnabled) {
    return <RedirectHome />;
  }

  const work = middleEarthWorks.find((middleEarthWork) => middleEarthWork.id === id);

  if (!work) {
    return (
      <View style={styles.notFound}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text style={styles.title}>Work not found</Text>
        <Link dismissTo href="/works" style={styles.link}>
          Back to Books and screen
        </Link>
      </View>
    );
  }

  const kind = kindNames[work.kind];
  const coverWidth = width * 0.6;

  return (
    <ScrollView
      testID="work-detail-scroll"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.detail, { paddingBottom }]}
    >
      <Stack.Screen options={{ title: kind }} />
      <View testID="work-detail" style={styles.content}>
        <Animated.View entering={FadeIn.duration(400)}>
          <Image source={workCovers[work.id]} style={[styles.cover, { width: coverWidth }]} />
        </Animated.View>
        <Text style={styles.title}>{work.title}</Text>
        <Text style={styles.kind}>{`${kind}, ${work.year}`}</Text>
        <Text style={styles.summary}>{work.summary}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  detail: {
    padding: 16,
  },
  content: {
    alignItems: 'center',
    gap: 8,
  },
  cover: {
    aspectRatio: 2 / 3,
    borderRadius: 12,
    boxShadow: shadows.card,
    marginBottom: 8,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 26,
    color: colors.ink,
    textAlign: 'center',
  },
  kind: {
    fontFamily: fonts.text,
    fontSize: 16,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  summary: {
    alignSelf: 'stretch',
    fontFamily: fonts.text,
    fontSize: 18,
    lineHeight: 28,
    color: colors.ink,
    textAlign: 'left',
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
  },
  link: {
    fontFamily: fonts.textBold,
    fontSize: 20,
    color: colors.accent,
    paddingVertical: 8,
  },
});
