import ExcelJS from 'exceljs';
import { getBridge } from './doorstopBridge.js';
import { sseManager } from './sseManager.js';

export interface ImportMapping {
  uid?: string;
  level?: string;
  header?: string;
  text?: string;
  [key: string]: string | undefined;
}

export interface ImportOptions {
  mode: 'create' | 'update' | 'skip';
  prefix: string;
  mapping: ImportMapping;
}

export interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
}

export async function importFromExcel(
  filePath: string,
  options: ImportOptions,
  clientId?: string
): Promise<ImportResult> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const sheet = workbook.worksheets[0];
  const bridge = getBridge();

  // Get header row
  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell((cell) => {
    headers.push(String(cell.value || '').trim().toLowerCase());
  });

  // Auto-detect common column names
  const autoMapping: ImportMapping = { ...options.mapping };
  const commonMappings: Record<string, string> = {
    'uid': 'uid', 'id': 'uid', 'requirement id': 'uid', 'req id': 'uid',
    'level': 'level', 'section': 'level',
    'header': 'header', 'title': 'header', 'name': 'header',
    'text': 'text', 'description': 'text', 'requirement': 'text', 'body': 'text',
  };
  for (const [h, field] of Object.entries(commonMappings)) {
    const idx = headers.indexOf(h);
    if (idx >= 0 && !autoMapping[field]) {
      autoMapping[field] = headers[idx];
    }
  }

  // Get existing items for conflict detection
  const existingResult = await bridge.getItems(options.prefix);
  const existingUids = new Set(
    (existingResult.ok && existingResult.data ? existingResult.data : []).map((i) => i.uid)
  );

  const result: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };
  const totalRows = sheet.rowCount - 1;

  for (let rowNum = 2; rowNum <= sheet.rowCount; rowNum++) {
    const row = sheet.getRow(rowNum);
    const rowData: Record<string, string> = {};

    row.eachCell((cell, colNumber) => {
      const header = headers[colNumber - 1];
      if (header) {
        rowData[header] = String(cell.value ?? '');
      }
    });

    // Skip empty rows
    if (Object.values(rowData).every((v) => !v.trim())) continue;

    // Map columns to doorstop fields
    const itemData: Record<string, unknown> = {};
    const extended: Record<string, string> = {};

    for (const [field, colName] of Object.entries(autoMapping)) {
      if (colName && rowData[colName] !== undefined) {
        if (['uid', 'level', 'header', 'text'].includes(field)) {
          itemData[field] = rowData[colName];
        } else {
          extended[field] = rowData[colName];
        }
      }
    }

    // Also import unmapped columns as extended attributes
    for (const [col, val] of Object.entries(rowData)) {
      const isStandardField = Object.values(autoMapping).includes(col);
      if (!isStandardField && !['uid'].includes(col)) {
        extended[col] = val;
      }
    }

    if (Object.keys(extended).length > 0) {
      itemData.extended = extended;
    }

    const uid = itemData.uid as string | undefined;

    try {
      if (uid && existingUids.has(uid)) {
        if (options.mode === 'skip') {
          result.skipped++;
        } else if (options.mode === 'update') {
          await bridge.editItem(uid, itemData as Record<string, unknown> & { extended?: Record<string, unknown> });
          result.updated++;
        } else {
          await bridge.addItem(options.prefix, itemData as Record<string, unknown>);
          result.created++;
        }
      } else {
        await bridge.addItem(options.prefix, itemData as Record<string, unknown>);
        result.created++;
      }

      if (clientId) {
        sseManager.sendToClient(clientId, 'import_progress', {
          phase: 'importing',
          current: rowNum - 1,
          total: totalRows,
          prefix: options.prefix,
        });
      }
    } catch (e) {
      result.errors.push(`Row ${rowNum}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return result;
}
