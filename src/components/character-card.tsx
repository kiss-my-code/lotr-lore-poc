import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, type PressableProps, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { RaceBadge } from '@/components/race-badge';
import { characterPortraits } from '@/lore/character-portraits';
import type { MainCharacter } from '@/lore/main-character';
import { colors, fonts, shadows } from '@/theme/theme';

// expo-router's Link asChild merges its props into its child with object spread, which drops a style callback,
// so the Pressable and its style callback sit in this component, and Link asChild gets a plain style object.
function ScalingPressable({ style, ...props }: Omit<PressableProps, 'style'> & { style?: ViewStyle }) {
  return <Pressable {...props} style={({ pressed }) => [style, pressed && styles.pressed]} />;
}

export function CharacterCard({ character, index }: { character: MainCharacter; index: number }) {
  return (
    <Animated.View entering={FadeInDown.duration(400).delay(index * 60)} style={styles.cell}>
      <Link href={{ pathname: '/characters/[id]', params: { id: character.id } }} asChild>
        <ScalingPressable
          testID={`character-${character.id}`}
          accessible
          accessibilityRole="link"
          accessibilityLabel={`${character.name}, ${character.race}`}
          style={styles.card}
        >
          <Image source={characterPortraits[character.id]} style={styles.portrait} contentFit="cover" transition={200} />
          <View style={styles.body}>
            <Text numberOfLines={2} style={styles.name}>
              {character.name}
            </Text>
            <RaceBadge race={character.race} />
          </View>
        </ScalingPressable>
      </Link>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Each of the 2 cells of a row takes the same share of the row.
  cell: {
    flex: 1,
  },
  card: {
    backgroundColor: colors.parchmentDark,
    borderRadius: 12,
    boxShadow: shadows.card,
    overflow: 'hidden',
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
  portrait: {
    width: '100%',
    aspectRatio: 1,
  },
  body: {
    padding: 10,
    gap: 6,
  },
  name: {
    fontFamily: fonts.title,
    fontSize: 16,
    color: colors.ink,
  },
});
