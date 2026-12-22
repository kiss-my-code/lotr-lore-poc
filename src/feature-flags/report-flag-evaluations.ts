import { DdRum } from '@datadog/mobile-react-native';
import type { Hook } from '@openfeature/web-sdk';

const ignoreFailure = (): void => undefined;

export const reportFlagEvaluations: Hook = {
  after: (hookContext, evaluationDetails) => {
    try {
      DdRum.addFeatureFlagEvaluation(hookContext.flagKey, evaluationDetails.value).catch(ignoreFailure);
    } catch {
      // Reporting to RUM must never break a flag read, even before RUM starts.
    }
  },
};
