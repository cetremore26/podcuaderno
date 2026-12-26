/** How the structure was found: the Markdown headings or Word styles, or one concept per paragraph (HU-09). */
export type StructureSource = 'HEADINGS' | 'PARAGRAPHS';

/** Content that cannot be listened to and was left out of the preview. */
export interface OmittedElement {
  readonly kind:
    | 'CODE_BLOCK'
    | 'IMAGE'
    | 'TABLE'
    | 'HTML'
    | 'TEXT_BOX'
    | 'EQUATION'
    | 'FOOTNOTE'
    | 'TABLE_OF_CONTENTS';
  readonly count: number;
}

export interface PreviewConcept {
  readonly title: string;
  readonly text: string;
}

export interface PreviewTopic {
  readonly title: string;
  readonly concepts: readonly PreviewConcept[];
}

/** Answer of POST /api/v1/imports: the proposed notebook, without ids. Nothing is stored yet. */
export interface ImportPreview {
  readonly suggestedTitle: string;
  readonly structure: StructureSource;
  readonly topicCount: number;
  readonly conceptCount: number;
  readonly characterCount: number;
  readonly omitted: readonly OmittedElement[];
  readonly topics: readonly PreviewTopic[];
}

/** What the student sends to preview: pasted text or one file. */
export type ImportSource =
  { readonly mode: 'text'; readonly text: string } | { readonly mode: 'file'; readonly file: File };
