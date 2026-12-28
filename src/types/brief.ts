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
}

export interface ReviewResult {
  originalText: string;
  strippedHeaderCount: number;
  items: BriefItem[];
  rejectedQuotes: string[];
  engineMode: 'rules-only' | 'rules+llm';
  analyzedAt: string;
}