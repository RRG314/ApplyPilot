export interface OptionalQuestionAiService {
  draftAnswer(question: string, profileSummary: string): Promise<string | undefined>;
}

export function createDisabledAiService(): OptionalQuestionAiService {
  return {
    async draftAnswer() {
      return undefined;
    }
  };
}
