type GasGlobalName = 'PropertiesService' | 'HtmlService';

export interface FakeScriptProperties {
  getProperty(key: string): string | null;
  setProperty(key: string, value: string): void;
  getProperties(): Record<string, string>;
  deleteProperty(key: string): void;
}

export interface FakeHtmlOutput {
  fileName: string;
  setTitle(value: string): FakeHtmlOutput;
  getTitle(): string;
}

/**
 * Installs a fake Apps Script global for the duration of a test.
 * Returns a restore function that deletes the key if it was absent before,
 * or reinstates the previous value.
 */
export function stubGlobal(name: GasGlobalName, fake: object): () => void {
  const store = globalThis as unknown as Record<string, unknown>;
  const had = name in store;
  const previous = store[name];
  store[name] = fake;
  return () => {
    if (had) {
      store[name] = previous;
    } else {
      delete store[name];
    }
  };
}

export function createFakePropertiesService(seed: Record<string, string> = {}): {
  getScriptProperties(): FakeScriptProperties;
} {
  const store = new Map(Object.entries(seed));
  const scriptProperties: FakeScriptProperties = {
    getProperty: (key) => store.get(key) ?? null,
    setProperty: (key, value) => {
      store.set(key, value);
    },
    getProperties: () => Object.fromEntries(store),
    deleteProperty: (key) => {
      store.delete(key);
    },
  };
  return { getScriptProperties: () => scriptProperties };
}

export function createFakeHtmlService(): {
  createHtmlOutputFromFile(fileName: string): FakeHtmlOutput;
} {
  return {
    createHtmlOutputFromFile(fileName: string): FakeHtmlOutput {
      let title = '';
      const output: FakeHtmlOutput = {
        fileName,
        setTitle(value: string) {
          title = value;
          return output;
        },
        getTitle() {
          return title;
        },
      };
      return output;
    },
  };
}
