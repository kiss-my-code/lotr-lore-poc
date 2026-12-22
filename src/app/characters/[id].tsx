import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useCharactersListEnabled } from '@/feature-flags/characters-list-flag';
import { useMiddleEarthThemeEnabled } from '@/feature-flags/middle-earth-theme-flag';
import { characterSummaries } from '@/lore/main-character-summaries';
import { mainCharacters } from '@/lore/main-characters.generated';
import { RedirectHome } from '@/navigation/redirect-home';
import { useScrollBottomPadding } from '@/navigation/use-scroll-bottom-padding';
import { colors, fonts, plainColors } from '@/theme/theme';

export default function CharacterDetailScreen() {
  const charactersListEnabled = useCharactersListEnabled();
  const themeEnabled = useMiddleEarthThemeEnabled();
  const { id } = useLocalSearchParams<{ id: string }>();
  const paddingBottom = useScrollBottomPadding(16);

  if (!charactersListEnabled) {
    return <RedirectHome />;
  }

  const character = mainCharacters.find((mainCharacter) => mainCharacter.id === id);

  if (!character) {
    return (
      <View style={styles.notFound}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text style={[styles.name, themeEnabled && themedStyles.name]}>Character not found</Text>
        <Link dismissTo href="/characters" style={[styles.link, themeEnabled && themedStyles.link]}>
          Back to Characters
        </Link>
      </View>
    );
  }

  return (
    <ScrollView
      testID="character-detail-scroll"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.detail, { paddingBottom }]}
    >
      <Stack.Screen options={{ title: character.name }} />
      <View testID="character-detail" style={styles.content}>
        <Text style={[styles.name, themeEnabled && themedStyles.name]}>{character.name}</Text>
        <Text style={[styles.race, themeEnabled && themedStyles.race]}>{character.race}</Text>
        <Text style={[styles.summary, themeEnabled && themedStyles.summary]}>{characterSummaries[character.id]}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  detail: {
    padding: 16,
  },
  content: {
    gap: 8,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
  },
  name: {
    fontSize: 24,
    fontWeight: '700',
  },
  race: {
    fontSize: 16,
    color: plainColors.textMuted,
  },
  summary: {
    fontSize: 16,
    lineHeight: 24,
  },
  link: {
    fontSize: 18,
    color: plainColors.link,
    paddingVertical: 8,
  },
});

// LOTR-5: the Middle-earth theme overrides, used when the middle-earth-theme flag is on.
// The name entry is shared by the character name and "Character not found": both are fonts.title 26 colors.ink.
const themedStyles = StyleSheet.create({
  name: {
    fontFamily: fonts.title,
    fontSize: 26,
    fontWeight: 'normal',
    color: colors.ink,
  },
  race: {
    fontFamily: fonts.text,
    fontSize: 17,
    color: colors.inkMuted,
  },
  summary: {
    fontFamily: fonts.text,
    fontSize: 18,
    lineHeight: 28,
    color: colors.ink,
  },
  link: {
    fontFamily: fonts.textBold,
    fontSize: 20,
    color: colors.accent,
  },
});
