import { loadConfig } from './services/sample-svc.ts';
import { formatDate } from './utils/date-util.ts';

export function doGet(_event: GoogleAppsScript.Events.DoGet): GoogleAppsScript.HTML.HtmlOutput {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('clasp-gas-starter');
}

export function hello(name = 'world'): string {
  return `${loadConfig().greeting}, ${name}`;
}

export function today(): string {
  return formatDate(new Date());
}
