/**
 * @fileOverview Simple text-based plagiarism detection utilities
 * Ultra-lightweight fallback for when AI quota is exceeded
 */

/**
 * Simple plagiarism check using basic text analysis
 * No external dependencies, completely free
 */
export function simplePlagiarismCheck(
  sourceCode: string,
  documentation: string
): { isPlagiarized: boolean; confidence: number; reason: string } {
  // Basic checks
  if (!sourceCode.trim() || !documentation.trim()) {
    return { isPlagiarized: false, confidence: 0, reason: "Insufficient content for analysis" };
  }

  // Convert to lowercase for comparison
  const code = sourceCode.toLowerCase().trim();
  const docs = documentation.toLowerCase().trim();

  // Check 1: Exact sentence matches
  const codeSentences = code.split(/[.!?]+/).filter(s => s.trim().length > 15);
  const docSentences = docs.split(/[.!?]+/).filter(s => s.trim().length > 15);
  
  let exactMatches = 0;
  codeSentences.forEach(sentence => {
    if (docSentences.some(docSentence => 
      docSentence.trim() === sentence.trim()
    )) {
      exactMatches++;
    }
  });

  // Check 2: Code comments in documentation
  const singleLineComments = code.match(/\/\/.*$/gm) || [];
  const multiLineComments = code.match(/\/\*[\s\S]*?\*\//g) || [];
  const allComments = [...singleLineComments, ...multiLineComments];
  
  const commentsInDocs = allComments.filter(comment => 
    docs.includes(comment.toLowerCase())
  ).length;

  // Check 3: Function/variable names
  const functionNames = code.match(/function\s+(\w+)|const\s+(\w+)\s*=|let\s+(\w+)\s*=|var\s+(\w+)\s*=/g) || [];
  const uniqueNames = [...new Set(functionNames.map(name => name.replace(/function|const|let|var|\s|=/g, '')))];
  
  const namesInDocs = uniqueNames.filter(name => 
    name.length > 2 && docs.includes(name.toLowerCase())
  ).length;

  // Calculate confidence score
  const sentenceMatchScore = Math.min(exactMatches * 0.2, 0.4);
  const commentScore = Math.min(commentsInDocs * 0.1, 0.3);
  const nameScore = Math.min(namesInDocs * 0.05, 0.3);
  
  const totalScore = sentenceMatchScore + commentScore + nameScore;
  const confidence = Math.round(totalScore * 100);

  // Determine if plagiarized (threshold: 25%)
  const isPlagiarized = totalScore > 0.25;

  let reason = '';
  if (exactMatches > 0) reason += `${exactMatches} exact sentence matches. `;
  if (commentsInDocs > 0) reason += `${commentsInDocs} code comments found in docs. `;
  if (namesInDocs > 0) reason += `${namesInDocs} variable names found in docs. `;
  if (!reason) reason = "No significant similarities found. ";

  return {
    isPlagiarized,
    confidence,
    reason: `${reason}(Basic analysis - ${confidence}% confidence)`
  };
}

/**
 * Skip AI verification option - for development/testing
 */
export function skipPlagiarismCheck(): { isPlagiarized: boolean; confidence: number; reason: string } {
  return {
    isPlagiarized: false,
    confidence: 0,
    reason: "AI verification skipped - manual review required"
  };
}