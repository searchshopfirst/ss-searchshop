import XLSX from 'xlsx';

const workbook = XLSX.readFile('./attached_assets/netsourcemedia_export_1761829966596.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

console.log('Total rows:', data.length);
console.log('Total columns:', Object.keys(data[0] || {}).length);
console.log('\nAll column names (sorted):');
const columns = Object.keys(data[0] || {}).sort();
columns.forEach((col: string, idx: number) => {
  console.log(`${(idx + 1).toString().padStart(3, ' ')}. ${col}`);
});
