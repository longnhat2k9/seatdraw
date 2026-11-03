import * as XLSX from 'xlsx';

// Đọc workbook từ file .xlsx hoặc .csv (CSV giải mã UTF-8, tự nhận dấu phân cách , ; hoặc tab)
function readWorkbook(arrayBuffer, fileName = '') {
  if (/\.csv$/i.test(fileName)) {
    const text = new TextDecoder('utf-8').decode(arrayBuffer);
    const firstLine = text.split(/\r?\n/, 1)[0] || '';
    const counts = {
      ',': (firstLine.match(/,/g) || []).length,
      ';': (firstLine.match(/;/g) || []).length,
      '\t': (firstLine.match(/\t/g) || []).length,
    };
    const FS = Object.keys(counts).reduce((best, k) => (counts[k] > counts[best] ? k : best), ',');
    return XLSX.read(text, { type: 'string', FS });
  }
  return XLSX.read(arrayBuffer, { type: 'array' });
}

// Đọc file .xlsx layout chỗ ngồi: mỗi ô có số là 1 chỗ ngồi tại đúng vị trí (row, col) đó trong sheet.
// Trả về { seats: [{row, col, number}], rows, cols }
export function parseSeatLayoutFile(arrayBuffer, fileName) {
  const wb = readWorkbook(arrayBuffer, fileName);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  const seats = [];
  let maxRow = 0;
  let maxCol = 0;

  data.forEach((rowArr, r) => {
    rowArr.forEach((cell, c) => {
      const num = Number(cell);
      if (cell !== '' && !Number.isNaN(num)) {
        seats.push({ row: r, col: c, number: num });
        if (r > maxRow) maxRow = r;
        if (c > maxCol) maxCol = c;
      }
    });
  });

  return { seats, rows: maxRow + 1, cols: maxCol + 1 };
}

// Đọc file .xlsx thứ tự bốc: cột A = số thứ tự, cột B = tên
// Trả về [{orderNum, name}]
export function parseDrawOrderFile(arrayBuffer, fileName) {
  const wb = readWorkbook(arrayBuffer, fileName);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  const result = [];
  data.forEach((rowArr) => {
    const [a, b] = rowArr;
    const orderNum = Number(a);
    const name = (b ?? '').toString().trim();
    if (!Number.isNaN(orderNum) && a !== '' && name !== '') {
      result.push({ orderNum, name });
    }
  });

  return result;
}
