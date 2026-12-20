const CONFIG_KEY = 'APP_CONFIG';

export interface AppConfig {
  greeting: string;
  sheetId: string | null;
}

export const DEFAULT_CONFIG: AppConfig = {
  greeting: 'Hello from Apps Script',
  sheetId: null,
};

/** Reads the JSON config from script properties, falling back field-wise. */
export function loadConfig(): AppConfig {
  const raw = PropertiesService.getScriptProperties().getProperty(CONFIG_KEY);
  if (raw === null) {
    return { ...DEFAULT_CONFIG };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Invalid config JSON in script properties');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Invalid config JSON in script properties');
  }

  const candidate = parsed as { greeting?: unknown; sheetId?: unknown };
  return {
    greeting: typeof candidate.greeting === 'string' ? candidate.greeting : DEFAULT_CONFIG.greeting,
    sheetId: typeof candidate.sheetId === 'string' ? candidate.sheetId : null,
  };
}

/** Persists the config to script properties as JSON. */
export function saveConfig(config: AppConfig): void {
  PropertiesService.getScriptProperties().setProperty(CONFIG_KEY, JSON.stringify(config));
}
