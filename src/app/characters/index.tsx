import { Link, Stack } from 'expo-router';
import { FlatList, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { CharacterCard } from '@/components/character-card';
import { useCharacterGridEnabled } from '@/feature-flags/character-grid-flag';
import { useCharactersListEnabled } from '@/feature-flags/characters-list-flag';
import { useMiddleEarthThemeEnabled } from '@/feature-flags/middle-earth-theme-flag';
import { mainCharacters } from '@/lore/main-characters.generated';
import { RedirectHome } from '@/navigation/redirect-home';
import { useScrollBottomPadding } from '@/navigation/use-scroll-bottom-padding';
import { colors, fonts, plainColors } from '@/theme/theme';

export default function CharactersScreen() {
  const charactersListEnabled = useCharactersListEnabled();
  const characterGridEnabled = useCharacterGridEnabled();
  const themeEnabled = useMiddleEarthThemeEnabled();
  const paddingBottom = useScrollBottomPadding(16);

  if (!charactersListEnabled) {
    return <RedirectHome />;
  }

  // LOTR-11: the grid of portrait cards, used when the character-grid flag is on.
  if (characterGridEnabled) {
    return (
      <>
        <Stack.Screen options={{ title: 'Characters' }} />
        <FlatList
          testID="characters-grid"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[styles.grid, { paddingBottom }]}
          columnWrapperStyle={styles.gridRow}
          numColumns={2}
          data={mainCharacters}
          keyExtractor={(character) => character.id}
          renderItem={({ item, index }) => <CharacterCard character={item} index={index} />}
        />
      </>
    );
  }

  return (
    <ScrollView
      testID="characters-list"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.list, { paddingBottom }]}
    >
      <Stack.Screen options={{ title: 'Characters' }} />
      {mainCharacters.map((character) => (
        <Link key={character.id} href={{ pathname: '/characters/[id]', params: { id: character.id } }} asChild>
          {/* expo-router's Link asChild (Slot) warns on an array style, so the style is flattened; do not change it back to an array (5 Characters tests fail). */}
          <Pressable
            testID={`character-${character.id}`}
            accessible
            accessibilityRole="link"
            style={StyleSheet.flatten([styles.row, themeEnabled && themedStyles.row])}
          >
            <Text style={[styles.name, themeEnabled && themedStyles.name]}>{character.name}</Text>
            <Text style={[styles.race, themeEnabled && themedStyles.race]}>{character.race}</Text>
          </Pressable>
        </Link>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
  },
  grid: {
    padding: 16,
    gap: 12,
  },
  gridRow: {
    gap: 12,
  },
  row: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: plainColors.border,
  },
  name: {
    fontSize: 18,
    fontWeight: '600',
  },
  race: {
    fontSize: 14,
    color: plainColors.textMuted,
  },
});

// LOTR-5: the Middle-earth theme overrides, used when the middle-earth-theme flag is on.
const themedStyles = StyleSheet.create({
  row: {
    borderBottomColor: colors.border,
  },
  name: {
    fontFamily: fonts.title,
    fontSize: 18,
    fontWeight: 'normal',
    color: colors.ink,
  },
  race: {
    fontFamily: fonts.text,
    fontSize: 15,
    color: colors.inkMuted,
  },
});
