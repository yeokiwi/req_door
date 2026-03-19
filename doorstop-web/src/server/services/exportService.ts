import ExcelJS from 'exceljs';
import { getBridge, DoorstopItem } from './doorstopBridge.js';

export async function exportToExcel(prefix: string, items?: DoorstopItem[]): Promise<Buffer> {
  const bridge = getBridge();

  if (!items) {
    const result = await bridge.getItems(prefix);
    if (!result.ok || !result.data) throw new Error('Failed to fetch items');
    items = result.data;
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Doorstop Web';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(prefix);

  // Determine extended attribute columns from first items
  const extKeys = new Set<string>();
  for (const item of items.slice(0, 20)) {
    Object.keys(item.extended).forEach((k) => extKeys.add(k));
  }

  const columns: ExcelJS.Column[] = [
    { header: 'UID', key: 'uid', width: 12 },
    { header: 'Level', key: 'level', width: 10 },
    { header: 'Header', key: 'header', width: 40 },
    { header: 'Text', key: 'text', width: 60 },
    { header: 'Active', key: 'active', width: 8 },
    { header: 'Derived', key: 'derived', width: 8 },
    { header: 'Normative', key: 'normative', width: 10 },
    { header: 'Links', key: 'links', width: 20 },
    { header: 'Ref', key: 'ref', width: 20 },
    ...Array.from(extKeys).map((k) => ({ header: k, key: k, width: 15 })),
  ];

  sheet.columns = columns;

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1A2332' },
  };
  headerRow.font = { bold: true, color: { argb: 'FFE8EAED' } };

  for (const item of items) {
    const row: Record<string, unknown> = {
      uid: item.uid,
      level: item.level,
      header: item.header,
      text: item.text,
      active: item.active,
      derived: item.derived,
      normative: item.normative,
      links: item.links.map((l) => l.uid).join(', '),
      ref: item.ref,
    };
    for (const key of extKeys) {
      row[key] = item.extended[key] ?? '';
    }
    sheet.addRow(row);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function exportToCSV(prefix: string): Promise<string> {
  const bridge = getBridge();
  const result = await bridge.getItems(prefix);
  if (!result.ok || !result.data) throw new Error('Failed to fetch items');

  const items = result.data;
  const extKeys = new Set<string>();
  items.forEach((item) => Object.keys(item.extended).forEach((k) => extKeys.add(k)));

  const headers = ['UID', 'Level', 'Header', 'Text', 'Active', 'Derived', 'Normative', 'Links', 'Ref', ...extKeys];
  const rows = [headers.join(',')];

  for (const item of items) {
    const values = [
      item.uid,
      item.level,
      `"${(item.header || '').replace(/"/g, '""')}"`,
      `"${(item.text || '').replace(/"/g, '""')}"`,
      String(item.active),
      String(item.derived),
      String(item.normative),
      item.links.map((l) => l.uid).join(';'),
      item.ref || '',
      ...Array.from(extKeys).map((k) => `"${String(item.extended[k] ?? '').replace(/"/g, '""')}"`),
    ];
    rows.push(values.join(','));
  }

  return rows.join('\n');
}
