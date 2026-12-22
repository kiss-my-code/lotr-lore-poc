import { Image } from 'expo-image';
import { Link, Stack } from 'expo-router';
import { FlatList, Pressable, type PressableProps, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';

import { useMediaLibraryEnabled } from '@/feature-flags/media-library-flag';
import { useMiddleEarthThemeEnabled } from '@/feature-flags/middle-earth-theme-flag';
import { useWorksGalleryEnabled } from '@/feature-flags/works-gallery-flag';
import { type MiddleEarthWork, middleEarthWorks } from '@/lore/middle-earth-works';
import { workCovers } from '@/lore/work-covers';
import { RedirectHome } from '@/navigation/redirect-home';
import { useScrollBottomPadding } from '@/navigation/use-scroll-bottom-padding';
import { colors, fonts, plainColors, shadows } from '@/theme/theme';

const sections: { title: string; data: MiddleEarthWork[] }[] = [
  { title: 'Books', data: middleEarthWorks.filter((work) => work.kind === 'book') },
  { title: 'Movies', data: middleEarthWorks.filter((work) => work.kind === 'movie') },
  { title: 'TV shows', data: middleEarthWorks.filter((work) => work.kind === 'tv-show') },
];

export default function WorksScreen() {
  const mediaLibraryEnabled = useMediaLibraryEnabled();
  const worksGalleryEnabled = useWorksGalleryEnabled();
  const themeEnabled = useMiddleEarthThemeEnabled();
  const paddingBottom = useScrollBottomPadding(16);

  if (!mediaLibraryEnabled) {
    return <RedirectHome />;
  }

  if (worksGalleryEnabled) {
    return (
      <>
        <Stack.Screen options={{ title: 'Books and screen' }} />
        <WorksGallery paddingBottom={paddingBottom} />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Books and screen' }} />
      <SectionList
        testID="works-list"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.list, { paddingBottom }]}
        sections={sections}
        keyExtractor={(work) => work.id}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text accessibilityRole="header" style={[styles.section, themeEnabled && themedStyles.section]}>
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <View testID={`work-${item.id}`} accessible style={[styles.row, themeEnabled && themedStyles.row]}>
            <Text style={[styles.title, themeEnabled && themedStyles.title]}>{item.title}</Text>
            <Text style={[styles.year, themeEnabled && themedStyles.year]}>{item.year}</Text>
            <Text style={[styles.summary, themeEnabled && themedStyles.summary]}>{item.summary}</Text>
          </View>
        )}
      />
    </>
  );
}

// LOTR-13: rows of covers scrolled sideways, behind the works-gallery flag. The cards open /works/<id>.
function WorksGallery({ paddingBottom }: { paddingBottom: number }) {
  return (
    <ScrollView
      testID="works-gallery"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[galleryStyles.gallery, { paddingBottom }]}
    >
      {sections.map((section) => (
        <View key={section.title} style={galleryStyles.section}>
          <Text accessibilityRole="header" style={galleryStyles.sectionTitle}>
            {section.title}
          </Text>
          <FlatList
            horizontal
            data={section.data}
            keyExtractor={(work) => work.id}
            contentContainerStyle={galleryStyles.row}
            showsHorizontalScrollIndicator={false}
            snapToInterval={CARD_WIDTH + CARD_GAP}
            decelerationRate="fast"
            renderItem={({ item }) => <WorkCard work={item} />}
          />
        </View>
      ))}
    </ScrollView>
  );
}

function WorkCard({ work }: { work: MiddleEarthWork }) {
  return (
    <Link href={{ pathname: '/works/[id]', params: { id: work.id } }} asChild>
      <CardPressable
        testID={`work-${work.id}`}
        accessibilityRole="link"
        accessibilityLabel={`${work.title}, ${work.year}`}
      >
        <Image source={workCovers[work.id]} style={galleryStyles.cover} transition={200} />
        <Text numberOfLines={2} style={galleryStyles.cardTitle}>
          {work.title}
        </Text>
        <Text style={galleryStyles.cardYear}>{work.year}</Text>
      </CardPressable>
    </Link>
  );
}

// expo-router's Link asChild merges its style into the child's style as an object, which drops a style callback.
// So the Pressable and its style callback sit in this component, and Link passes its props (onPress, href, ref) through.
function CardPressable(props: Omit<PressableProps, 'style'>) {
  return (
    <Pressable {...props} style={({ pressed }) => [galleryStyles.card, pressed && galleryStyles.cardPressed]} />
  );
}

const CARD_WIDTH = 140;
const CARD_GAP = 12;

const styles = StyleSheet.create({
  list: {
    padding: 16,
  },
  section: {
    fontSize: 24,
    fontWeight: '700',
    paddingTop: 16,
    paddingBottom: 4,
  },
  row: {
    gap: 4,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: plainColors.border,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  year: {
    fontSize: 14,
    color: plainColors.textMuted,
  },
  summary: {
    fontSize: 16,
    lineHeight: 24,
  },
});

// LOTR-5: the Middle-earth theme overrides, used when the middle-earth-theme flag is on.
const themedStyles = StyleSheet.create({
  section: {
    fontFamily: fonts.title,
    fontSize: 24,
    fontWeight: 'normal',
    color: colors.ink,
  },
  row: {
    borderBottomColor: colors.border,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 17,
    fontWeight: 'normal',
    color: colors.ink,
  },
  year: {
    fontFamily: fonts.text,
    fontSize: 15,
    color: colors.inkMuted,
  },
  summary: {
    fontFamily: fonts.text,
    fontSize: 17,
    lineHeight: 26,
    color: colors.ink,
  },
});

// LOTR-13: the gallery is new, so it only has the Middle-earth theme look.
const galleryStyles = StyleSheet.create({
  gallery: {
    paddingTop: 16,
    gap: 24,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontFamily: fonts.title,
    fontSize: 24,
    color: colors.ink,
    paddingHorizontal: 16,
  },
  row: {
    gap: CARD_GAP,
    paddingHorizontal: 16,
  },
  card: {
    width: CARD_WIDTH,
    gap: 6,
  },
  cardPressed: {
    transform: [{ scale: 0.97 }],
  },
  cover: {
    width: CARD_WIDTH,
    height: 210,
    borderRadius: 8,
    boxShadow: shadows.card,
  },
  cardTitle: {
    fontFamily: fonts.title,
    fontSize: 14,
    color: colors.ink,
  },
  cardYear: {
    fontFamily: fonts.text,
    fontSize: 13,
    color: colors.inkMuted,
  },
});
