import { DdRum, RumActionType } from '@datadog/mobile-react-native';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { useCharacterQuizVariant } from '@/feature-flags/character-quiz-flag';
import { useMiddleEarthThemeEnabled } from '@/feature-flags/middle-earth-theme-flag';
import { type QuizVariant, questionsForVariant, quizResultSentences, scoreQuiz } from '@/lore/character-quiz';
import { RedirectHome } from '@/navigation/redirect-home';
import { useScrollBottomPadding } from '@/navigation/use-scroll-bottom-padding';
import { colors, fonts, plainColors } from '@/theme/theme';

export default function QuizScreen() {
  const variant = useCharacterQuizVariant();

  if (variant === 'off') {
    return <RedirectHome />;
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Which character are you?' }} />
      {/* A new variant starts a new quiz, so answers never mix two question lists. */}
      <Quiz key={variant} variant={variant} />
    </>
  );
}

// The answers live in this screen only: leaving the screen loses them.
function Quiz({ variant }: { variant: QuizVariant }) {
  const questions = questionsForVariant(variant);
  const [answerIndexes, setAnswerIndexes] = useState<readonly number[]>([]);
  const themeEnabled = useMiddleEarthThemeEnabled();
  const paddingBottom = useScrollBottomPadding(16);

  const started = answerIndexes.length === 0;
  const result = answerIndexes.length === questions.length ? scoreQuiz(questions, answerIndexes) : undefined;

  useEffect(() => {
    if (started) {
      DdRum.addAction(RumActionType.CUSTOM, 'quiz_started', { variant });
    }
  }, [started, variant]);

  useEffect(() => {
    if (result) {
      DdRum.addAction(RumActionType.CUSTOM, 'quiz_completed', { variant, result: result.id });
    }
  }, [result, variant]);

  if (result) {
    return (
      <ScrollView
        testID="quiz-result"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom }]}
      >
        <Text accessibilityRole="header" style={[styles.title, themeEnabled && themedStyles.title]}>
          {`You are ${result.name}!`}
        </Text>
        <Text style={[styles.sentence, themeEnabled && themedStyles.sentence]}>{quizResultSentences[result.id]}</Text>
        <Pressable
          accessibilityRole="button"
          style={[styles.button, themeEnabled && themedStyles.button]}
          onPress={() => setAnswerIndexes([])}
        >
          <Text style={[styles.buttonText, themeEnabled && themedStyles.buttonText]}>Retake quiz</Text>
        </Pressable>
      </ScrollView>
    );
  }

  const question = questions[answerIndexes.length];

  return (
    <ScrollView
      testID="quiz-questions"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.content, { paddingBottom }]}
    >
      <Text style={[styles.progress, themeEnabled && themedStyles.progress]}>
        {`Question ${answerIndexes.length + 1} of ${questions.length}`}
      </Text>
      <Text accessibilityRole="header" style={[styles.title, themeEnabled && themedStyles.title]}>
        {question.text}
      </Text>
      {question.answers.map((answer, answerIndex) => (
        <Pressable
          key={answer.text}
          accessibilityRole="button"
          style={[styles.button, themeEnabled && themedStyles.button]}
          onPress={() => setAnswerIndexes([...answerIndexes, answerIndex])}
        >
          <Text style={[styles.buttonText, themeEnabled && themedStyles.buttonText]}>{answer.text}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
    padding: 16,
  },
  progress: {
    fontSize: 14,
    color: plainColors.textMuted,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  sentence: {
    fontSize: 16,
    lineHeight: 24,
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: plainColors.link,
  },
  buttonText: {
    fontSize: 18,
    color: plainColors.link,
  },
});

// LOTR-5: the Middle-earth theme overrides, used when the middle-earth-theme flag is on.
const themedStyles = StyleSheet.create({
  progress: {
    fontFamily: fonts.text,
    fontSize: 15,
    color: colors.inkMuted,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 24,
    fontWeight: 'normal',
    color: colors.ink,
  },
  sentence: {
    fontFamily: fonts.text,
    fontSize: 18,
    lineHeight: 28,
    color: colors.ink,
  },
  button: {
    backgroundColor: colors.parchmentDark,
    borderColor: colors.accent,
  },
  // Ink, not accent: accent on parchmentDark is only 3.8:1 contrast.
  buttonText: {
    fontFamily: fonts.textBold,
    fontSize: 18,
    color: colors.ink,
  },
});
