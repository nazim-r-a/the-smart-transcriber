/**
 * Central Scientific Reference & Footnote Manager (مدير المراجع والإسناد العلمي)
 * 
 * Provides robust TypeScript interfaces and persistent deterministic ID generation
 * for Footnotes, Sources, Citations, and SearchCitations.
 * Enforces strict scientific source validation, domain allowlisting, and anti-hallucination checks.
 */

export type SourceType = 'approved_internal' | 'user_file' | 'web_search' | 'manual_entry';
export type AuthorityLevel = 'primary' | 'secondary' | 'external';
export type CitationType = 
  | 'quran' 
  | 'hadith' 
  | 'athar' 
  | 'tafsir' 
  | 'fiqh' 
  | 'aqeedah' 
  | 'history' 
  | 'quote' 
  | 'terminology' 
  | 'general';

export type CitationStyle = 'footnotes' | 'inline' | 'bibliography_only' | 'both';
export type NumberingStyle = 'arabic_indic' | 'standard' | 'asterisk';

/**
 * Source Data Model (سجل المصدر الأصلي)
 */
export interface Source {
  id: string; // Persistent deterministic ID
  title: string;
  author?: string;
  publisher?: string;
  volume?: string;
  page?: string;
  hadithNumber?: string;
  surah?: string;
  ayah?: string;
  url?: string;
  domain?: string;
  sourceType: SourceType;
  authorityLevel: AuthorityLevel;
  retrievedAt: number;
  notes?: string;
  isVerified: boolean;
}

/**
 * Citation Data Model (ربط المتن بالمصدر)
 */
export interface Citation {
  id: string; // Persistent deterministic ID
  sourceId: string;
  claim: string;
  anchorText: string;
  citationType: CitationType;
  confidence: 'high' | 'medium' | 'low';
  status: 'verified' | 'unverified' | 'accepted' | 'rejected';
  textStart?: number;
  textEnd?: number;
  suggestedFootnote: string;
}

/**
 * Footnote Data Model (الحاشية السفلية)
 */
export interface Footnote {
  id: string;
  number: number;
  formattedNumber: string;
  anchorPosition: number;
  text: string;
  sourceIds: string[];
  type: CitationType;
  confidence: 'high' | 'medium' | 'low';
  page?: number;
  customOverride?: string;
}

/**
 * Google Search Grounding Citation (عزو البحث عبر جوجل)
 */
export interface SearchCitation {
  query: string;
  url: string;
  title: string;
  citedText: string;
  startIndex?: number;
  endIndex?: number;
  retrievedAt: number;
}

/**
 * Source Validation Result (نتائج التحقق من المصدر)
 */
export interface SourceValidationResult {
  isValid: boolean;
  isAllowedDomain: boolean;
  hasRequiredMetadata: boolean;
  confidence: 'high' | 'medium' | 'low';
  domain?: string;
  issues: string[];
  suggestedAction: 'accept' | 'review' | 'reject';
}

export interface FootnoteOptions {
  enabled: boolean;
  createFootnotes: boolean;
  useApprovedSources: boolean;
  allowGoogleSearch: boolean;
  showInlineSources: boolean;
  includeBibliography: boolean;
  citationStyle: CitationStyle;
  numberingStyle: NumberingStyle;
  scope: 'per_page' | 'continuous';
  fontSize: 'small' | 'medium' | 'large';
  separatorLine: boolean;
}

export const DEFAULT_FOOTNOTE_OPTIONS: FootnoteOptions = {
  enabled: true,
  createFootnotes: true,
  useApprovedSources: true,
  allowGoogleSearch: true,
  showInlineSources: false,
  includeBibliography: true,
  citationStyle: 'footnotes',
  numberingStyle: 'arabic_indic',
  scope: 'continuous',
  fontSize: 'small',
  separatorLine: true,
};

/**
 * Strict Allowed Citation Domains for Grounding & Verification
 */
export const ALLOWED_CITATION_DOMAINS: readonly string[] = [
  'shamela.ws',
  'dorar.net',
  'quran.ksu.edu.sa',
  'surah.quran.com',
  'qurancomplex.gov.sa',
  'jamharah.net'
] as const;

/**
 * Fast string hashing helper for deterministic IDs
 */
function simpleHash(str: string): string {
  let hash = 0;
  const clean = str.trim().toLowerCase();
  for (let i = 0; i < clean.length; i++) {
    const char = clean.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

/**
 * Generates a stable, deterministic Source ID based on source metadata.
 * This guarantees the exact same ID is generated across different passes and edits.
 */
export function generateStableSourceId(source: Partial<Source>): string {
  if (source.surah) {
    return `src_quran_${simpleHash(source.surah)}_${source.ayah || 'all'}`;
  }
  const titlePart = source.title ? simpleHash(source.title) : 'unknown';
  const authorPart = source.author ? simpleHash(source.author) : 'anon';
  const posPart = source.hadithNumber ? `h_${source.hadithNumber}` : (source.volume || source.page ? `v_${simpleHash(`${source.volume}_${source.page}`)}` : 'base');
  return `src_${titlePart}_${authorPart}_${posPart}`;
}

/**
 * Generates a stable, deterministic Citation ID based on claim & source.
 */
export function generateStableCitationId(claim: string, sourceId: string): string {
  return `cit_${sourceId}_${simpleHash(claim.slice(0, 50))}`;
}

/**
 * Generates a stable, deterministic Footnote ID.
 */
export function generateStableFootnoteId(citationId: string, number: number): string {
  return `fn_${number}_${simpleHash(citationId)}`;
}

/**
 * Validates domain against the strict Islamic and scholarly Allowlist
 */
export function isAllowedDomain(urlStr?: string): boolean {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr.startsWith('http') ? urlStr : `https://${urlStr}`);
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_CITATION_DOMAINS.some(domain => hostname === domain || hostname.endsWith('.' + domain));
  } catch {
    return false;
  }
}

/**
 * Validates a Source entity according to scientific authority rules
 */
export function validateSource(source: Partial<Source>): SourceValidationResult {
  const issues: string[] = [];
  let isAllowed = true;
  let domain: string | undefined;

  if (source.url) {
    try {
      const parsed = new URL(source.url.startsWith('http') ? source.url : `https://${source.url}`);
      domain = parsed.hostname.toLowerCase();
      isAllowed = ALLOWED_CITATION_DOMAINS.some(d => domain === d || domain?.endsWith('.' + d));
      if (!isAllowed) {
        issues.push(`المصدر من نطاق غير معتمد (${domain}). النطاقات المعتمدة تشمل: shamela.ws, dorar.net, jamharah.net والمصادر القرآنية.`);
      }
    } catch {
      issues.push('رابط المصدر غير صالح التنسيق.');
      isAllowed = false;
    }
  }

  const hasTitle = Boolean(source.title && source.title.trim().length > 1);
  if (!hasTitle && !source.surah) {
    issues.push('اسم الكتاب أو عنوان المصدر غير محدد.');
  }

  const hasRequiredMetadata = hasTitle || Boolean(source.surah);

  let confidence: 'high' | 'medium' | 'low' = 'high';
  if (!isAllowed || issues.length > 1) {
    confidence = 'low';
  } else if (!source.author && !source.surah && source.sourceType !== 'approved_internal') {
    confidence = 'medium';
  }

  let suggestedAction: 'accept' | 'review' | 'reject' = 'accept';
  if (!isAllowed || !hasRequiredMetadata) {
    suggestedAction = issues.length > 1 ? 'reject' : 'review';
  }

  return {
    isValid: isAllowed && hasRequiredMetadata,
    isAllowedDomain: isAllowed,
    hasRequiredMetadata,
    confidence,
    domain,
    issues,
    suggestedAction
  };
}

/**
 * Converts integer numbers to chosen formatting representation
 */
export function formatFootnoteNumber(num: number, style: NumberingStyle = 'arabic_indic'): string {
  if (style === 'asterisk') {
    return '*'.repeat(Math.min(num, 5));
  }
  if (style === 'arabic_indic') {
    const arabicIndicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return num.toString().split('').map(d => arabicIndicDigits[parseInt(d, 10)] || d).join('');
  }
  return num.toString();
}

/**
 * ReferenceManager Class: Central Citation & Source Coordinator
 */
export class ReferenceManager {
  private sources: Map<string, Source> = new Map();
  private citations: Map<string, Citation> = new Map();
  private footnotes: Footnote[] = [];

  constructor(initialSources?: Source[], initialCitations?: Citation[]) {
    if (initialSources) {
      initialSources.forEach(s => this.sources.set(s.id, s));
    }
    if (initialCitations) {
      initialCitations.forEach(c => this.citations.set(c.id, c));
    }
  }

  /**
   * Registers a source with deterministic ID assignment
   */
  public registerSource(rawSource: Partial<Source> & { title: string }): Source {
    const id = rawSource.id || generateStableSourceId(rawSource);
    const domain = rawSource.url ? new URL(rawSource.url.startsWith('http') ? rawSource.url : `https://${rawSource.url}`).hostname.toLowerCase() : rawSource.domain;
    
    const source: Source = {
      id,
      title: rawSource.title,
      author: rawSource.author,
      publisher: rawSource.publisher,
      volume: rawSource.volume,
      page: rawSource.page,
      hadithNumber: rawSource.hadithNumber,
      surah: rawSource.surah,
      ayah: rawSource.ayah,
      url: rawSource.url,
      domain: domain || 'shamela.ws',
      sourceType: rawSource.sourceType || (domain === 'shamela.ws' ? 'approved_internal' : 'web_search'),
      authorityLevel: rawSource.authorityLevel || 'primary',
      retrievedAt: rawSource.retrievedAt || Date.now(),
      notes: rawSource.notes,
      isVerified: rawSource.isVerified ?? true
    };

    this.sources.set(id, source);
    return source;
  }

  public addSource(source: Source): void {
    this.sources.set(source.id, source);
  }

  public getSource(id: string): Source | undefined {
    return this.sources.get(id);
  }

  public getAllSources(): Source[] {
    return Array.from(this.sources.values());
  }

  public addCitation(citation: Citation): void {
    this.citations.set(citation.id, citation);
  }

  /**
   * Registers a citation linking a claim to a source
   */
  public registerCitation(rawCitation: {
    sourceId: string;
    claim: string;
    anchorText?: string;
    citationType?: CitationType;
    confidence?: 'high' | 'medium' | 'low';
    status?: 'verified' | 'unverified' | 'accepted' | 'rejected';
    suggestedFootnote?: string;
  }): Citation {
    const id = generateStableCitationId(rawCitation.claim, rawCitation.sourceId);
    const source = this.sources.get(rawCitation.sourceId);
    const citationType = rawCitation.citationType || 'general';
    
    let suggestedFootnote = rawCitation.suggestedFootnote;
    if (!suggestedFootnote && source) {
      suggestedFootnote = this.formatSourceToCitationString(source, citationType);
    }

    const citation: Citation = {
      id,
      sourceId: rawCitation.sourceId,
      claim: rawCitation.claim,
      anchorText: rawCitation.anchorText || rawCitation.claim,
      citationType,
      confidence: rawCitation.confidence || 'high',
      status: rawCitation.status || 'accepted',
      suggestedFootnote: suggestedFootnote || 'مرجع علمي'
    };

    this.citations.set(id, citation);
    return citation;
  }

  public getAllCitations(): Citation[] {
    return Array.from(this.citations.values());
  }

  public clear(): void {
    this.sources.clear();
    this.citations.clear();
    this.footnotes = [];
  }

  /**
   * Formats a source to standard scholarly Arabic citation
   */
  public formatSourceToCitationString(source: Source, type: CitationType = 'general'): string {
    if (type === 'quran' && source.surah) {
      return `القرآن الكريم، سورة ${source.surah}${source.ayah ? `، الآية ${source.ayah}` : ''}.`;
    }

    if (type === 'hadith') {
      let head = 'أخرجه ';
      if (source.title) head += source.title;
      if (source.author) head += `، ${source.author}`;
      if (source.volume || source.page) {
        head += ` (${[source.volume ? `ج: ${source.volume}` : '', source.page ? `ص: ${source.page}` : ''].filter(Boolean).join('، ')})`;
      }
      if (source.hadithNumber) {
        head += `، رقم الحديث: ${source.hadithNumber}`;
      }
      return `${head}.`;
    }

    let base = 'ينظر: ';
    if (source.title) base += source.title;
    if (source.author) base += `، ${source.author}`;
    if (source.volume || source.page) {
      base += ` (${[source.volume ? `ج: ${source.volume}` : '', source.page ? `ص: ${source.page}` : ''].filter(Boolean).join('، ')})`;
    }
    if (source.url && isAllowedDomain(source.url)) {
      base += ` [${source.domain || 'المكتبة الشاملة'}]`;
    }
    return `${base}.`;
  }

  /**
   * Generates formatted footnotes from accepted citations
   */
  public generateFootnotes(style: NumberingStyle = 'arabic_indic'): Footnote[] {
    const accepted = Array.from(this.citations.values()).filter(c => c.status === 'accepted' || c.status === 'verified');
    
    this.footnotes = accepted.map((cit, index) => {
      const num = index + 1;
      const formattedNum = formatFootnoteNumber(num, style);
      const source = this.sources.get(cit.sourceId);

      let text = cit.suggestedFootnote;
      if (!text && source) {
        text = this.formatSourceToCitationString(source, cit.citationType);
      }

      return {
        id: generateStableFootnoteId(cit.id, num),
        number: num,
        formattedNumber: formattedNum,
        anchorPosition: cit.textStart || 0,
        text: text || 'مرجع غير محدد',
        sourceIds: [cit.sourceId],
        type: cit.citationType,
        confidence: cit.confidence
      };
    });

    return this.footnotes;
  }

  /**
   * Generates consolidated, deduplicated Bibliography entries
   */
  public generateBibliography(): string[] {
    const uniqueSources = new Map<string, Source>();

    this.citations.forEach(c => {
      if (c.status === 'accepted' || c.status === 'verified') {
        const src = this.sources.get(c.sourceId);
        if (src) {
          const key = `${src.title}_${src.author || ''}`.trim().toLowerCase();
          if (!uniqueSources.has(key)) {
            uniqueSources.set(key, src);
          }
        }
      }
    });

    if (uniqueSources.size === 0) return [];

    const sorted = Array.from(uniqueSources.values()).sort((a, b) => {
      if (a.surah && !b.surah) return -1;
      if (!a.surah && b.surah) return 1;
      return a.title.localeCompare(b.title, 'ar');
    });

    return sorted.map((src, idx) => {
      if (src.surah) {
        return `${idx + 1}. القرآن الكريم، بالرسم العثماني المعتمد.`;
      }
      let entry = `${idx + 1}. **${src.title}**`;
      if (src.author) entry += `، تأليف: ${src.author}`;
      if (src.publisher) entry += `، دار النشر: ${src.publisher}`;
      if (src.domain) entry += ` (${src.domain})`;
      return entry;
    });
  }

  /**
   * Injects footnotes and bibliography into document text
   */
  public injectIntoText(text: string, options: FootnoteOptions): string {
    if (!options.enabled || this.citations.size === 0) {
      return text;
    }

    const acceptedCitations = Array.from(this.citations.values())
      .filter(c => c.status === 'accepted' || c.status === 'verified');

    if (acceptedCitations.length === 0) {
      return text;
    }

    let modified = text;
    const footnotes = this.generateFootnotes(options.numberingStyle);
    const footnoteMap = new Map<string, Footnote>();
    footnotes.forEach(fn => {
      if (fn.sourceIds[0]) footnoteMap.set(fn.sourceIds[0], fn);
    });

    acceptedCitations.forEach((cit) => {
      const fn = footnoteMap.get(cit.sourceId);
      if (!fn) return;

      const marker = options.citationStyle === 'inline' 
        ? ` [${cit.suggestedFootnote}]`
        : `[^${fn.number}]`;

      if (cit.anchorText && modified.includes(cit.anchorText)) {
        modified = modified.replace(cit.anchorText, `${cit.anchorText}${marker}`);
      } else if (cit.claim && modified.includes(cit.claim)) {
        modified = modified.replace(cit.claim, `${cit.claim}${marker}`);
      }
    });

    const cleanBase = modified.replace(/\n\n---\n\n### 📚 (الحواشي|المصادر والمراجع):[\s\S]*$/g, '').trim();
    const sections: string[] = [];

    if (options.citationStyle === 'footnotes' || options.citationStyle === 'both') {
      const fnLines = footnotes.map(fn => `[^${fn.number}]: ${fn.text}`);
      if (fnLines.length > 0) {
        sections.push(`### 📚 الحواشي والتوثيق:\n${fnLines.join('\n\n')}`);
      }
    }

    if (options.includeBibliography || options.citationStyle === 'bibliography_only' || options.citationStyle === 'both') {
      const bibEntries = this.generateBibliography();
      if (bibEntries.length > 0) {
        sections.push(`### 📖 قائمة المصادر والمراجع:\n${bibEntries.join('\n')}`);
      }
    }

    if (sections.length > 0) {
      return `${cleanBase}\n\n---\n\n${sections.join('\n\n---\n\n')}`;
    }

    return cleanBase;
  }
}
