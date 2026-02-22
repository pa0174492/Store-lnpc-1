'use server';
/**
 * @fileOverview An AI agent that recommends academic projects to buyers based on their history.
 *
 * - recommendProjects - A function that handles the project recommendation process.
 * - ProjectRecommendationInput - The input type for the recommendProjects function.
 * - ProjectRecommendationOutput - The return type for the recommendProjects function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

/**
 * Represents the input for the project recommendation flow.
 * It includes the user's browsing history, past purchases, and all available projects.
 */
const ProjectRecommendationInputSchema = z.object({
  browsingHistory: z
    .array(z.string())
    .describe('A list of unique project IDs the user has recently viewed.'),
  pastPurchases: z
    .array(z.string())
    .describe('A list of unique project IDs the user has previously purchased.'),
  allAvailableProjects: z
    .array(
      z.object({
        id: z.string().describe('The unique identifier of the project.'),
        title: z.string().describe('The title of the project.'),
        description: z.string().describe('A brief description of the project.'),
        category: z.string().describe('The category of the project (e.g., "Web Development", "Data Science").'),
        techStack: z.array(z.string()).describe('A list of technologies used in the project (e.g., "React", "Python").'),
      })
    )
    .describe('A comprehensive list of all projects currently available on the platform, including their details for AI analysis.'),
});
export type ProjectRecommendationInput = z.infer<typeof ProjectRecommendationInputSchema>;

/**
 * Represents the output for the project recommendation flow.
 * It contains a list of recommended project IDs.
 */
const ProjectRecommendationOutputSchema = z.object({
  recommendedProjectIds: z
    .array(z.string())
    .describe('A list of unique project IDs recommended to the user, based on their history and available projects. Each ID must exist in the allAvailableProjects list and must not be in the user\u0027s browsingHistory or pastPurchases. Max 5 recommendations.'),
});
export type ProjectRecommendationOutput = z.infer<typeof ProjectRecommendationOutputSchema>;

function isQuotaOrAuthError(error: unknown) {
  const message = String((error as any)?.message || error || '').toLowerCase();
  return (
    message.includes('resource_exhausted') ||
    message.includes('quota') ||
    message.includes('429') ||
    message.includes('permission_denied') ||
    message.includes('unregistered callers') ||
    message.includes('api key')
  );
}

/**
 * Recommends academic projects to a buyer based on their browsing history and past purchases.
 * @param input - The ProjectRecommendationInput containing user history and available projects.
 * @returns A Promise that resolves to ProjectRecommendationOutput with a list of recommended project IDs.
 */
export async function recommendProjects(
  input: ProjectRecommendationInput
): Promise<ProjectRecommendationOutput> {
  return aiProjectRecommendationFlow(input);
}

/**
 * Defines the Genkit prompt for generating project recommendations.
 * This prompt instructs the LLM to act as a recommendation engine.
 */
const prompt = ai.definePrompt({
  name: 'projectRecommendationPrompt',
  input: {schema: ProjectRecommendationInputSchema},
  output: {schema: ProjectRecommendationOutputSchema},
  prompt: `You are an AI-powered academic project recommendation engine.
Your task is to recommend academic projects to a buyer based on their browsing history and past purchases.

YouCarefully consider the user's past interactions and the details of available projects.

### User Information:

**Browsing History (Project IDs):**
{{#if browsingHistory}}
  {{#each browsingHistory}} - {{{this}}}
  {{/each}}
{{else}} - No browsing history available.
{{/if}}

**Past Purchases (Project IDs):**
{{#if pastPurchases}}
  {{#each pastPurchases}} - {{{this}}}
  {{/each}}
{{else}} - No past purchases available.
{{/if}}

### All Available Projects:

Below is a list of all projects available on the platform. Review their details carefully.
{{#each allAvailableProjects}}
  - ID: {{{id}}}, Title: "{{{title}}}", Category: "{{{category}}}", Tech Stack: [{{#each techStack}}{{{this}}}{{#unless @last}}, {{/unless}}{{/each}}], Description: "{{{description}}}"
{{/each}}

### Recommendation Guidelines:

1.  **Relevance**: Recommend projects that align with the user's past browsing and purchasing patterns in terms of category, tech stack, or general interest.
2.  **Uniqueness**: ONLY recommend project IDs that are present in the 'All Available Projects' list AND are NOT in the user's 'Browsing History' or 'Past Purchases'.
3.  **Quantity**: Provide a maximum of 5 unique recommended project IDs.
4.  **Format**: Your output MUST strictly adhere to the ProjectRecommendationOutputSchema, providing only a JSON array of recommended project IDs.

Based on the above information, generate a list of recommended project IDs for the user.

Recommended project IDs:`,
});

/**
 * Defines the Genkit flow for generating AI-powered project recommendations.
 * This flow orchestrates the call to the project recommendation prompt.
 */
const aiProjectRecommendationFlow = ai.defineFlow(
  {
    name: 'aiProjectRecommendationFlow',
    inputSchema: ProjectRecommendationInputSchema,
    outputSchema: ProjectRecommendationOutputSchema,
  },
  async input => {
    try {
      const {output} = await prompt(input);
      if (!output) {
        throw new Error('Failed to get project recommendations from the AI model.');
      }
      return output;
    } catch (error) {
      if (isQuotaOrAuthError(error)) {
        return {recommendedProjectIds: []};
      }
      throw error;
    }
  }
);
