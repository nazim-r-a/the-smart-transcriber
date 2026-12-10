export interface DiffChunk {
  added?: boolean;
  removed?: boolean;
  value: string;
}

export interface DiffParagraph {
  type: 'added' | 'removed' | 'modified' | 'equal';
  oldText?: string;
  newText?: string;
  wordDiffs?: DiffChunk[];
}

export function diffWords(oldStr: string, newStr: string): DiffChunk[] {
  // Split both strings by spaces and punctuation, but retaining them
  // This helps to diff Arabic correctly with all its diacritics
  const oldWords = oldStr.split(/(\s+)/).filter(Boolean);
  const newWords = newStr.split(/(\s+)/).filter(Boolean);
  
  const dp: number[][] = Array(oldWords.length + 1).fill(0).map(() => Array(newWords.length + 1).fill(0));
  
  for (let i = 1; i <= oldWords.length; i++) {
    for (let j = 1; j <= newWords.length; j++) {
      if (oldWords[i-1] === newWords[j-1]) {
        dp[i][j] = dp[i-1][j-1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i-1][j], dp[i][j-1]);
      }
    }
  }
  
  const result: DiffChunk[] = [];
  let i = oldWords.length;
  let j = newWords.length;
  
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldWords[i-1] === newWords[j-1]) {
      result.unshift({ value: oldWords[i-1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j-1] >= dp[i-1][j])) {
      result.unshift({ value: newWords[j-1], added: true });
      j--;
    } else {
      result.unshift({ value: oldWords[i-1], removed: true });
      i--;
    }
  }
  
  // Combine consecutive chunks of the same type to have a cleaner output
  const combined: DiffChunk[] = [];
  for (const chunk of result) {
    const last = combined[combined.length - 1];
    if (last && ((chunk.added && last.added) || (chunk.removed && last.removed) || (!chunk.added && !chunk.removed && !last.added && !last.removed))) {
      last.value += chunk.value;
    } else {
      combined.push(chunk);
    }
  }
  
  return combined;
}

export function diffParagraphs(oldStr: string, newStr: string): DiffParagraph[] {
  // Split text by lines
  const oldLines = (oldStr || '').split('\n').map(l => l.trimEnd());
  const newLines = (newStr || '').split('\n').map(l => l.trimEnd());
  
  const dp: number[][] = Array(oldLines.length + 1).fill(0).map(() => Array(newLines.length + 1).fill(0));
  
  for (let i = 1; i <= oldLines.length; i++) {
    for (let j = 1; j <= newLines.length; j++) {
      if (oldLines[i-1].trim() === newLines[j-1].trim()) {
        dp[i][j] = dp[i-1][j-1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i-1][j], dp[i][j-1]);
      }
    }
  }
  
  const result: DiffParagraph[] = [];
  let i = oldLines.length;
  let j = newLines.length;
  
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i-1].trim() === newLines[j-1].trim()) {
      result.unshift({ type: 'equal', oldText: oldLines[i-1], newText: newLines[j-1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j-1] >= dp[i-1][j])) {
      result.unshift({ type: 'added', newText: newLines[j-1] });
      j--;
    } else {
      result.unshift({ type: 'removed', oldText: oldLines[i-1] });
      i--;
    }
  }
  
  // Combine a consecutive single "removed" followed by a single "added" into a single "modified" paragraph
  const optimized: DiffParagraph[] = [];
  for (let k = 0; k < result.length; k++) {
    const current = result[k];
    const next = result[k + 1];
    
    // Check if current is removed and next is added, make it modified
    if (current.type === 'removed' && next && next.type === 'added') {
      // Avoid doing word-by-word diff if lines are extremely large to prevent browser hang
      const oldLen = current.oldText?.length || 0;
      const newLen = next.newText?.length || 0;
      
      let wordDiffs: DiffChunk[] | undefined;
      if (oldLen < 5000 && newLen < 5000) {
        wordDiffs = diffWords(current.oldText || '', next.newText || '');
      } else {
        wordDiffs = [
          { value: current.oldText || '', removed: true },
          { value: next.newText || '', added: true }
        ];
      }
      
      optimized.push({
        type: 'modified',
        oldText: current.oldText,
        newText: next.newText,
        wordDiffs
      });
      k++; // Skip next
    } else {
      optimized.push(current);
    }
  }
  
  return optimized;
}
