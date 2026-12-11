import { useMutation } from '@tanstack/react-query';
import { importFile, importText } from '../api/importApi';
import type { ImportSource } from '../model/types';

/** Reads pasted text or a file and returns the proposed structure (HU-07, HU-09). */
export function useImportNotes() {
  return useMutation({
    mutationFn: (source: ImportSource) =>
      source.mode === 'text' ? importText(source.text) : importFile(source.file),
  });
}
