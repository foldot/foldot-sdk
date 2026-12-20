import { fromGraph } from './contract';
export type SavedVersion = { id: string; name: string; time: number; revision: number };
export function sharedVersions(endpoint: string, room: string) {
  async function request(action: 'save' | 'read' | 'list', fields: Record<string, string> = {}) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'error',
      body: JSON.stringify({ action, room, ...fields }),
    });
    if (!response.ok) throw Error('Unable to access shared versions');
    return response.json();
  }
  return {
    list: (): Promise<SavedVersion[]> => request('list'),
    save: (name: string): Promise<SavedVersion> => request('save', { name }),
    read: async (id: string) => fromGraph(await request('read', { id })),
  };
}
