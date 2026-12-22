import { StyleSheet, Text, View } from 'react-native';

import { raceColorOf } from '@/theme/race-colors';
import { colors, fonts } from '@/theme/theme';

export function RaceBadge({ race }: { race: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: raceColorOf(race) }]}>
      <Text style={styles.race}>{race}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    // The pill is only as wide as its text, also in a column that stretches its children.
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  race: {
    fontFamily: fonts.textBold,
    fontSize: 13,
    color: colors.parchment,
  },
});
