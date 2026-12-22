import { Image } from 'expo-image';
import { Link, Stack } from 'expo-router';
import { Pressable, type PressableProps, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { useCharacterQuizVariant } from '@/feature-flags/character-quiz-flag';
import { useCharactersListEnabled } from '@/feature-flags/characters-list-flag';
import { useHomeHeroEnabled } from '@/feature-flags/home-hero-flag';
import { useMediaLibraryEnabled } from '@/feature-flags/media-library-flag';
import { useMiddleEarthThemeEnabled } from '@/feature-flags/middle-earth-theme-flag';
import { useScrollBottomPadding } from '@/navigation/use-scroll-bottom-padding';
import { colors, fonts, gradients, plainColors, shadows } from '@/theme/theme';

type HomeCard = {
  testID: string;
  href: '/characters' | '/works' | '/quiz';
  title: string;
  description: string;
};

export default function HomeScreen() {
  const charactersListEnabled = useCharactersListEnabled();
  const mediaLibraryEnabled = useMediaLibraryEnabled();
  const characterQuizVariant = useCharacterQuizVariant();
  const themeEnabled = useMiddleEarthThemeEnabled();
  const homeHeroEnabled = useHomeHeroEnabled();

  if (homeHeroEnabled) {
    // The same links, in the same order and behind the same flags, as the old home screen.
    const cards: HomeCard[] = [
      charactersListEnabled && {
        testID: 'home-card-characters',
        href: '/characters' as const,
        title: 'Characters',
        description: 'The heroes and villains of the War of the Ring.',
      },
      mediaLibraryEnabled && {
        testID: 'home-card-works',
        href: '/works' as const,
        title: 'Books and screen',
        description: 'The books, the movies and the TV show.',
      },
      characterQuizVariant !== 'off' && {
        testID: 'home-card-quiz',
        href: '/quiz' as const,
        title: 'Which character are you?',
        description: 'Answer a few questions and find out.',
      },
    ].filter((card) => card !== false);

    return <HeroHome cards={cards} />;
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Home' }} />
      <Text style={[styles.title, themeEnabled && themedStyles.title]}>Middle-earth Lore</Text>
      <Text style={[styles.subtitle, themeEnabled && themedStyles.subtitle]}>Characters, books, movies and shows.</Text>
      {charactersListEnabled && (
        <Link href="/characters" style={[styles.link, themeEnabled && themedStyles.link]}>
          Characters
        </Link>
      )}
      {mediaLibraryEnabled && (
        <Link href="/works" style={[styles.link, themeEnabled && themedStyles.link]}>
          Books and screen
        </Link>
      )}
      {characterQuizVariant !== 'off' && (
        <Link href="/quiz" style={[styles.link, themeEnabled && themedStyles.link]}>
          Which character are you?
        </Link>
      )}
    </View>
  );
}

// LOTR-10: the home screen with the hero image and cards, used when the home-hero flag is on.
function HeroHome({ cards }: { cards: HomeCard[] }) {
  const paddingBottom = useScrollBottomPadding(24);

  return (
    <View style={heroStyles.screen}>
      {/* The Middle-earth theme gives every header a parchment background and no shadow: keep this one see-through. */}
      <Stack.Screen
        options={{
          title: 'Home',
          headerTransparent: true,
          headerTintColor: colors.parchment,
          headerStyle: { backgroundColor: 'transparent' },
          headerShadowVisible: false,
        }}
      />
      {/* Decorative: screen readers skip the image. */}
      <Image
        testID="home-hero-image"
        source={require('../../assets/images/home/hero.webp')}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, heroStyles.overlay]} />
      <ScrollView
        testID="home-scroll"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[heroStyles.content, { paddingBottom }]}
      >
        <Animated.View entering={FadeIn.duration(600)}>
          <Text style={heroStyles.title}>Middle-earth Lore</Text>
          <Text style={heroStyles.subtitle}>Characters, books, movies and shows.</Text>
        </Animated.View>
        {cards.map((card, index) => (
          <Animated.View key={card.testID} entering={FadeInDown.duration(500).delay(200 + index * 120)}>
            <Link href={card.href} asChild>
              <CardPressable testID={card.testID} title={card.title} description={card.description} />
            </Link>
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

type CardPressableProps = PressableProps & Pick<HomeCard, 'title' | 'description'>;

// Link asChild merges the style of its child into one object, which drops a Pressable style callback.
// So Link passes its props to this component, and the Pressable here keeps its own style callback.
function CardPressable({ title, description, ...pressableProps }: CardPressableProps) {
  return (
    <Pressable
      {...pressableProps}
      accessibilityRole="link"
      style={({ pressed }) => [heroStyles.card, pressed && heroStyles.cardPressed]}
    >
      <Text style={heroStyles.cardTitle}>{title}</Text>
      <Text style={heroStyles.cardDescription}>{description}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
  },
  link: {
    fontSize: 18,
    color: plainColors.link,
    paddingVertical: 8,
  },
});

// LOTR-5: the Middle-earth theme overrides, used when the middle-earth-theme flag is on.
const themedStyles = StyleSheet.create({
  title: {
    fontFamily: fonts.title,
    fontSize: 32,
    fontWeight: 'normal',
    color: colors.ink,
  },
  subtitle: {
    fontFamily: fonts.text,
    fontSize: 18,
    color: colors.inkMuted,
  },
  link: {
    fontFamily: fonts.textBold,
    fontSize: 20,
    color: colors.accent,
  },
});

const heroStyles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  overlay: {
    backgroundImage: gradients.heroOverlay,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    padding: 24,
    gap: 12,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 40,
    color: colors.parchment,
  },
  subtitle: {
    fontFamily: fonts.text,
    fontSize: 18,
    color: colors.parchment,
  },
  card: {
    backgroundColor: colors.cardOnImage,
    borderRadius: 16,
    padding: 16,
    boxShadow: shadows.card,
  },
  cardPressed: {
    transform: [{ scale: 0.97 }],
  },
  cardTitle: {
    fontFamily: fonts.title,
    fontSize: 20,
    color: colors.ink,
  },
  cardDescription: {
    fontFamily: fonts.text,
    fontSize: 15,
    color: colors.inkMuted,
  },
});
