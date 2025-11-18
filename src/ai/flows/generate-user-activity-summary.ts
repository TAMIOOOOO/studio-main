'use server';

/**
 * @fileOverview A flow for generating monthly summaries of user activity patterns within and around geofenced areas.
 *
 * - generateUserActivitySummary - A function that generates the user activity summary.
 * - GenerateUserActivitySummaryInput - The input type for the generateUserActivitySummary function.
 * - GenerateUserActivitySummaryOutput - The return type for the generateUserActivitySummary function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateUserActivitySummaryInputSchema = z.object({
  userId: z.string().describe('The ID of the user to generate the activity summary for.'),
  month: z.string().describe('The month for which to generate the activity summary (e.g., YYYY-MM).'),
  locationHistory: z.string().describe('Historical location data for the user in JSON format.'),
  geofenceData: z.string().describe('Geofence data including both radial and polygon geofences in JSON format.'),
});
export type GenerateUserActivitySummaryInput = z.infer<typeof GenerateUserActivitySummaryInputSchema>;

const GenerateUserActivitySummaryOutputSchema = z.object({
  summary: z.string().describe('A summary of the user activity patterns within and around geofenced areas.'),
});
export type GenerateUserActivitySummaryOutput = z.infer<typeof GenerateUserActivitySummaryOutputSchema>;

export async function generateUserActivitySummary(input: GenerateUserActivitySummaryInput): Promise<GenerateUserActivitySummaryOutput> {
  return generateUserActivitySummaryFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateUserActivitySummaryPrompt',
  input: {schema: GenerateUserActivitySummaryInputSchema},
  output: {schema: GenerateUserActivitySummaryOutputSchema},
  prompt: `You are an AI assistant that analyzes user activity data and generates a monthly summary of their behavior within and around geofenced areas.

  Analyze the following user's location history and geofence data for the month of {{month}} to identify notable trends and insights.
  Provide a concise summary of their activity patterns within and around the defined geofences.

  User ID: {{userId}}
  Location History: {{{locationHistory}}}
  Geofence Data: {{{geofenceData}}}

  Focus on:
  - Time spent inside vs outside geofences
  - Frequency of visits to specific geofenced areas
  - Any unusual or noteworthy patterns in their movements

  Present the summary in a clear and understandable format for an admin user.
  Make sure to include the user ID in the summary.
  Make sure to include the month in the summary.
  Do not include any personal opinions or assumptions, just factual observations.
  Keep in mind you are talking to a human, so be as specific as possible while keeping in mind that the output should not be too long.

  Summary: `,
});

const generateUserActivitySummaryFlow = ai.defineFlow(
  {
    name: 'generateUserActivitySummaryFlow',
    inputSchema: GenerateUserActivitySummaryInputSchema,
    outputSchema: GenerateUserActivitySummaryOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
