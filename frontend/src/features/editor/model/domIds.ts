// Ids of the elements the editor moves the focus to after an action (sketch B24). Topic and concept ids are
// UUIDs, unique in the page.

export const conceptHandleId = (conceptId: string) => `concept-${conceptId}-handle`;
export const conceptToggleId = (conceptId: string) => `concept-${conceptId}-toggle`;
export const conceptActionsId = (conceptId: string) => `concept-${conceptId}-actions`;
export const conceptTitleId = (conceptId: string) => `concept-${conceptId}-title`;
export const conceptPanelId = (conceptId: string) => `concept-${conceptId}-panel`;
export const conceptTextId = (conceptId: string) => `concept-${conceptId}-text`;
export const conceptSpokenTextId = (conceptId: string) => `concept-${conceptId}-spoken-text`;
export const conceptSplitId = (conceptId: string) => `concept-${conceptId}-split`;
export const topicHandleId = (topicId: string) => `topic-${topicId}-handle`;
export const topicHeadingId = (topicId: string) => `topic-${topicId}-heading`;
export const topicActionsId = (topicId: string) => `topic-${topicId}-actions`;
export const addConceptId = (topicId: string) => `topic-${topicId}-add-concept`;
export const ADD_TOPIC_ID = 'editor-add-topic';
