export type ItemStatus = 'confirmed' | 'unclear' | 'missing';

export type ChecklistField =
  | 'deliverable'
  | 'pages'
  | 'features'
  | 'content_owner'
  | 'deadline'
  | 'budget'
  | 'definition_of_done'
  | 'style';

export interface EvidenceCheck {
  id: 'exact_quote' | 'value_supported' | 'not_negated' | 'not_tentative' | 'not_vague';
  passed: boolean;
  note?: string;
}

export interface BriefItem {
  id: string;
  field: ChecklistField;
  label: string;
  status: ItemStatus;
  value: string;
  quote: string | null;
  start: number | null;
  end: number | null;
  reason: string;
  ruleId?: string;
  question: string | null;
  priority: number;
  userEdited?: boolean;
  checks?: EvidenceCheck[];
  source?: 'rule' | 'llm' | 'user';
}

export interface ReviewResult {
  originalText: string;
  strippedHeaderCount: number;
  items: BriefItem[];
  rejectedQuotes: string[];
  engineMode: 'rules-only' | 'rules+llm';
  analyzedAt: string;
  durationMs?: number;
}