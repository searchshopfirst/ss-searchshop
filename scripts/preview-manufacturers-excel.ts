import * as XLSX from 'xlsx';
import { readFileSync } from 'fs';
import * as path from 'path';

const filePath = path.join(process.cwd(), 'attached_assets', 'manufacturers_details_enriched_full_1762301249276.xlsx');

console.log('Reading Excel file:', filePath);

const buffer = readFileSync(filePath);
const workbook = XLSX.read(buffer, { type: 'buffer' });
const sheetName = workbook.SheetNames[0];
console.log('\nSheet name:', sheetName);

const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

console.log('\nTotal rows:', data.length);
console.log('\nFirst row columns:');
if (data.length > 0) {
  const firstRow = data[0] as any;
  Object.keys(firstRow).forEach((key, idx) => {
    const letter = String.fromCharCode(65 + idx); // A, B, C, etc
    console.log(`  Column ${letter}: "${key}" = "${firstRow[key]}"`);
  });
}

console.log('\nFirst 3 rows of data:');
console.log(JSON.stringify(data.slice(0, 3), null, 2));
