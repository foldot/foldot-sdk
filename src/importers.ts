import { importBoard, parseBoard, toGraph, type DocumentData, type Graph } from './contract';

/** Only throw this error for short guidance that is safe to show in the editor. */
export class FileImportError extends Error {}

/** Trusted readers return board data. Only the editor places the imported objects. */
export type FileImporter = (file: File) => DocumentData | Graph | Promise<DocumentData | Graph>;
export type FileImporters = Readonly<Record<string, FileImporter>>;

export function importerFor(name: string, importers?: FileImporters) {
  const extension = /\.([a-z0-9_-]+)$/i.exec(name)?.[1]?.toLowerCase();
  if (!extension || extension === 'foldot' || !importers || !Object.hasOwn(importers, extension)) return;
  return importers[extension];
}

export async function readBoardFile(file: File, importers?: FileImporters) {
  if (file.size > 32 * 1024 * 1024) throw new FileImportError('Choose a file under 32 MiB.');
  const reader = importerFor(file.name, importers);
  if (!reader) return importBoard(JSON.parse(await file.text()), file.name.split('.').at(-1));
  const data = await reader(file);
  if ('contract' in data) return parseBoard(data);
  // Validate relationships before filtering the source page or remapping IDs.
  toGraph(data);
  return data;
}
