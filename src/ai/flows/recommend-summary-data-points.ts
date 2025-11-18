'use server';

/**
 * @fileOverview A GenAI powered assistant that suggests which data points to include in the user activity summary.
 *
 * - recommendSummaryDataPoints - A function that handles the recommendation of data points for the user activity summary.
 * - RecommendSummaryDataPointsInput - The input type for the recommendSummaryDataPoints function.
 * - RecommendSummaryDataPointsOutput - The return type for the recommendSummaryDataPoints function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const RecommendSummaryDataPointsInputSchema = z.object({
  timeSpentInsideGeofences: z.string().describe('Total time spent inside geofences.'),
  timeSpentOutsideGeofences: z.string().describe('Total time spent outside geofences.'),
  frequentlyVisitedLocations: z.string().describe('List of frequently visited locations.'),
  movementPatterns: z.string().describe('Description of movement patterns.'),
});
export type RecommendSummaryDataPointsInput = z.infer<typeof RecommendSummaryDataPointsInputSchema>;

const RecommendSummaryDataPointsOutputSchema = z.object({
  recommendedDataPoints: z
    .string()
    .describe(
      'A list of data points recommended for inclusion in the user activity summary.'
    ),
});
export type RecommendSummaryDataPointsOutput = z.infer<typeof RecommendSummaryDataPointsOutputSchema>;

export async function recommendSummaryDataPoints(
  input: RecommendSummaryDataPointsInput
): Promise<RecommendSummaryDataPointsOutput> {
  return recommendSummaryDataPointsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'recommendSummaryDataPointsPrompt',
  input: {schema: RecommendSummaryDataPointsInputSchema},
  output: {schema: RecommendSummaryDataPointsOutputSchema},
  prompt: `You are an AI assistant that helps admins create user activity summaries.
  Given the following user activity data, recommend which data points should be included in the summary.
  Consider the relevance and importance of each data point for providing a comprehensive overview of the user's activities.

  Time spent inside geofences: {{{timeSpentInsideGeofences}}}
  Time spent outside geofences: {{{timeSpentOutsideGeofences}}}
  Frequently visited locations: {{{frequentlyVisitedLocations}}}
  Movement patterns: {{{movementPatterns}}}

  Recommend the most important data points for the summary:
  `, // Added closing backtick
});

const recommendSummaryDataPointsFlow = ai.defineFlow(
  {
    name: 'recommendSummaryDataPointsFlow',
    inputSchema: RecommendSummaryDataPointsInputSchema,
    outputSchema: RecommendSummaryDataPointsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
