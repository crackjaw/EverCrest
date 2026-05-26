import type { SaveData } from '@/data/types';
import { slugify } from '@/utils/Slugify';
import { Logger } from '@/utils/Logger';

export const ExportHandler = {
  buildFilename(characterName: string, updatedAt: string): string {
    const slug = slugify(characterName);
    const safeTs = updatedAt.replace(/[:.]/g, '-');
    return `evercrest_save_${slug}_${safeTs}.json`;
  },

  buildPrettyJson(saveData: SaveData): string {
    return JSON.stringify(saveData, null, 2);
  },

  download(saveData: SaveData): void {
    const filename = ExportHandler.buildFilename(saveData.characterName, saveData.updatedAt);
    const content = ExportHandler.buildPrettyJson(saveData);
    ExportHandler.triggerBrowserDownload(filename, content, 'application/json');
    Logger.info('save_exported', { filename, bytes: content.length });
  },

  downloadRawBroken(slot: number, raw: string): void {
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `evercrest_save_broken_slot${slot}_${ts}.json`;
    ExportHandler.triggerBrowserDownload(filename, raw, 'application/json');
    Logger.info('broken_save_exported', { filename, bytes: raw.length });
  },

  triggerBrowserDownload(filename: string, content: string, mime: string): void {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
};
