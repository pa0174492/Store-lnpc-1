/**
 * @fileOverview Local plagiarism detection using text similarity algorithms
 * Fallback when AI quota is exceeded
 */

export interface LocalPlagiarismResult {
  isPlagiarized: boolean;
  reason?: string;
  similarityScore?: number;
  detailedAnalysis?: string;
}

/**
 * Calculate Jaccard similarity between two texts
 */
function jaccardSimilarity(text1: string, text2: string): number {
  const set1 = new Set(text1.toLowerCase().split(/\s+/));
  const set2 = new Set(text2.toLowerCase().split(/\s+/));
  
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  
  return intersection.size / union.size;
}

/**
 * Calculate cosine similarity using word frequency
 */
function cosineSimilarity(text1: string, text2: string): number {
  const words1 = text1.toLowerCase().split(/\s+/);
  const words2 = text2.toLowerCase().split(/\s+/);
  
  const freq1: Record<string, number> = {};
  const freq2: Record<string, number> = {};
  
  words1.forEach(word => freq1[word] = (freq1[word] || 0) + 1);
  words2.forEach(word => freq2[word] = (freq2[word] || 0) + 1);
  
  const allWords = new Set([...words1, ...words2]);
  let dotProduct = 0;
  let magnitude1 = 0;
  let magnitude2 = 0;
  
  allWords.forEach(word => {
    const count1 = freq1[word] || 0;
    const count2 = freq2[word] || 0;
    
    dotProduct += count1 * count2;
    magnitude1 += count1 * count1;
    magnitude2 += count2 * count2;
  });
  
  if (magnitude1 === 0 || magnitude2 === 0) return 0;
  return dotProduct / (Math.sqrt(magnitude1) * Math.sqrt(magnitude2));
}

/**
 * Check for common plagiarism patterns
 */
function checkPlagiarismPatterns(sourceCode: string, documentation: string): { score: number; patterns: string[] } {
  const patterns: string[] = [];
  let score = 0;
  
  // Check for identical sentences
  const sourceSentences = sourceCode.split(/[.!?]+/).filter(s => s.trim().length > 10);
  const docSentences = documentation.split(/[.!?]+/).filter(s => s.trim().length > 10);
  
  let identicalCount = 0;
  sourceSentences.forEach(sentence => {
    if (docSentences.some(docSentence => 
      docSentence.trim().toLowerCase() === sentence.trim().toLowerCase()
    )) {
      identicalCount++;
    }
  });
  
  if (identicalCount > 0) {
    patterns.push(`${identicalCount} identical sentences found`);
    score += Math.min(identicalCount * 0.1, 0.3);
  }
  
  // Check for code comments in documentation
  const codeComments = sourceCode.match(/\/\/.*|\/\*[\s\S]*?\*\//g) || [];
  const commentsInDocs = codeComments.filter(comment => 
    documentation.toLowerCase().includes(comment.toLowerCase())
  );
  
  if (commentsInDocs.length > 0) {
    patterns.push(`${commentsInDocs.length} code comments found in documentation`);
    score += Math.min(commentsInDocs.length * 0.05, 0.2);
  }
  
  // Check for variable names in documentation
  const variableNames = sourceCode.match(/\b[a-z_][a-z0-9_]*\b/gi) || [];
  const commonVars = ['i', 'j', 'k', 'x', 'y', 'temp', 'result', 'data'];
  const uniqueVars = [...new Set(variableNames)].filter(v => !commonVars.includes(v.toLowerCase()));
  
  const varsInDocs = uniqueVars.filter(varName => 
    documentation.toLowerCase().includes(varName.toLowerCase())
  );
  
  if (varsInDocs.length > 2) {
    patterns.push(`${varsInDocs.length} unique variable names found in documentation`);
    score += Math.min(varsInDocs.length * 0.03, 0.25);
  }
  
  return { score: Math.min(score, 1), patterns };
}

/**
 * Local plagiarism check - fallback when AI quota exceeded
 */
export async function localPlagiarismCheck(
  sourceCodeText: string,
  documentationText: string
): Promise<LocalPlagiarismResult> {
  try {
    // Calculate similarities
    const jaccard = jaccardSimilarity(sourceCodeText, documentationText);
    const cosine = cosineSimilarity(sourceCodeText, documentationText);
    const { score: patternScore, patterns } = checkPlagiarismPatterns(sourceCodeText, documentationText);
    
    // Combined score (weighted average)
    const similarityScore = (jaccard * 0.3 + cosine * 0.3 + patternScore * 0.4) * 100;
    
    // Determine if plagiarized (threshold: 30% similarity)
    const isPlagiarized = similarityScore > 30;
    
    let reason = '';
    let detailedAnalysis = '';
    
    if (isPlagiarized) {
      reason = `Local analysis detected ${similarityScore.toFixed(1)}% similarity between code and documentation`;
      detailedAnalysis = `Similarity Scores:\n` +
        `- Jaccard similarity: ${(jaccard * 100).toFixed(1)}%\n` +
        `- Cosine similarity: ${(cosine * 100).toFixed(1)}%\n` +
        `- Pattern detection: ${(patternScore * 100).toFixed(1)}%\n`;
      
      if (patterns.length > 0) {
        detailedAnalysis += `\nDetected patterns:\n${patterns.map(p => `- ${p}`).join('\n')}`;
      }
    } else {
      reason = 'Local analysis found no significant plagiarism indicators';
      detailedAnalysis = `Similarity scores are below plagiarism threshold (30%):\n` +
        `- Overall similarity: ${similarityScore.toFixed(1)}%\n` +
        `- This suggests original work`;
    }
    
    return {
      isPlagiarized,
      reason,
      similarityScore,
      detailedAnalysis
    };
  } catch (error) {
    return {
      isPlagiarized: false,
      reason: 'Local plagiarism check failed - unable to analyze content',
      detailedAnalysis: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}