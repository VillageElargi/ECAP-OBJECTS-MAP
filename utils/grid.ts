export type GridCell = {
  row: number;
  col: number;
};

export function columnName(index: number): string {
  let n = index + 1;
  let result = "";

  while (n > 0) {
    n--;
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26);
  }

  return result;
}
