'use server';

/**
 * @fileOverview An AI agent for checking project source code and documentation for plagiarism.
 *
 * - aiProjectPlagiarismCheck - A function that handles the plagiarism checking process.
 * - AIProjectPlagiarismCheckInput - The input type for the aiProjectPlagiarismCheck function.
 * - AIProjectPlagiarismCheckOutput - The return type for the aiProjectPlagiarismCheck function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

// Input Schema: extracted text content of source code and documentation
const AIProjectPlagiarismCheckInputSchema = z.object({
  sourceCodeText: z
    .string()
    .describe('The extracted text content of the project source code.'),
  documentationText: z
    .string()
    .describe('The extracted text content of the project documentation (PDF).'),
});
export type AIProjectPlagiarismCheckInput = z.infer<
  typeof AIProjectPlagiarismCheckInputSchema
>;

// Output Schema: plagiarism check result
const AIProjectPlagiarismCheckOutputSchema = z.object({
  isPlagiarized: z
    .boolean()
    .describe('True if the project content is likely plagiarized, false otherwise.'),
  reason: z
    .string()
    .optional()
    .describe(
      'An explanation for the plagiarism determination, especially if plagiarized.'
    ),
  similarityScore: z
    .number()
    .optional()
    .describe(
      'An optional numerical score indicating the likelihood or degree of plagiarism (e.g., 0-100).'
    ),
  detailedAnalysis: z
    .string()
    .optional()
    .describe(
      'A more detailed breakdown of the analysis, including specific sections or code snippets that show similarities.'
    ),
});
export type AIProjectPlagiarismCheckOutput = z.infer<
  typeof AIProjectPlagiarismCheckOutputSchema
>;

// Prompt definition
const plagiarismPrompt = ai.definePrompt({
  name: 'plagiarismCheckPrompt',
  input: {schema: AIProjectPlagiarismCheckInputSchema},
  output: {schema: AIProjectPlagiarismCheckOutputSchema},
  prompt: `You are an expert academic plagiarism detection system. Your task is to analyze provided project source code and its accompanying documentation to determine if there are signs of plagiarism.

Carefully review the 'Source Code' and 'Documentation' provided. Look for patterns, structures, unique identifiers, or textual similarities that suggest the content might have been copied from existing sources without proper attribution.

Focus on identifying substantial similarities, not just common programming constructs or standard phrases.

If you detect plagiarism, provide a clear 'reason' for your determination, a 'similarityScore' if quantifiable (e.g., a percentage of similarity), and 'detailedAnalysis' pointing to specific areas of concern.
If you find no significant plagiarism, set 'isPlagiarized' to false and provide a brief confirmation in 'reason'.

### Source Code:
{{{sourceCodeText}}}

### Documentation:
{{{documentationText}}}`,
  config: {
    safetySettings: [
      {
        category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
        threshold: 'BLOCK_NONE', // Plagiarism detection might involve content that could be flagged, allow it.
      },
      {
        category: 'HARM_CATEGORY_HARASSMENT',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_HATE_SPEECH',
        threshold: 'BLOCK_NONE',
      },
      {
        category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
        threshold: 'BLOCK_NONE',
      },
    ],
  },
});

// Flow definition
const aiProjectPlagiarismCheckFlow = ai.defineFlow(
  {
    name: 'aiProjectPlagiarismCheckFlow',
    inputSchema: AIProjectPlagiarismCheckInputSchema,
    outputSchema: AIProjectPlagiarismCheckOutputSchema,
  },
  async (input) => {
    // Call the plagiarism detection prompt with the input.
    const {output} = await plagiarismPrompt(input);

    if (!output) {
      throw new Error('Plagiarism check prompt did not return any output.');
    }

    return output;
  }
);

// Import local fallbacks
import { localPlagiarismCheck } from '@/ai/utils/local-plagiarism-check';
import { simplePlagiarismCheck, skipPlagiarismCheck } from '@/ai/utils/simple-plagiarism-check';

// Wrapper function to expose the flow with fallback
export async function aiProjectPlagiarismCheck(
  input: AIProjectPlagiarismCheckInput
): Promise<AIProjectPlagiarismCheckOutput> {
  try {
    return await aiProjectPlagiarismCheckFlow(input);
  } catch (error) {
    // Check if it's a quota error
    const errorMessage = error instanceof Error ? error.message : String(error);
    const isQuotaError = errorMessage.toLowerCase().includes('quota') || 
                        errorMessage.toLowerCase().includes('limit exceeded') ||
                        errorMessage.toLowerCase().includes('al quota exceeded');
    
    if (isQuotaError) {
      console.warn('AI quota exceeded, falling back to local plagiarism check');
      
      // Try local analysis first, then simple check if local fails
      try {
        const localResult = await localPlagiarismCheck(input.sourceCodeText, input.documentationText);
        
        return {
          ...localResult,
          reason: `${localResult.reason} (Local analysis - AI quota exceeded)`,
          detailedAnalysis: `${localResult.detailedAnalysis}\n\nNote: This is a local analysis due to AI service quota limitations. For more accurate results, try again later or upgrade your AI service plan.`
        };
      } catch (localError) {
        console.warn('Local plagiarism check failed, using simple fallback');
        const simpleResult = simplePlagiarismCheck(input.sourceCodeText, input.documentationText);
        
        return {
          isPlagiarized: simpleResult.isPlagiarized,
          similarityScore: simpleResult.confidence,
          reason: `${simpleResult.reason} (Basic analysis - AI quota exceeded)`,
          detailedAnalysis: `This is a basic text analysis due to AI service quota limitations. \n${simpleResult.reason}\n\nFor more accurate results, try again later or upgrade your AI service plan.`
        };
      }
    }
    
    // Re-throw non-quota errors
    throw error;
  }
}
