const STRUCT_ENTRY_SIZE = 12;
const FIELD_ENTRY_SIZE = 12;
const LABEL_SIZE = 16;

const FIELD_TYPES = {
  BYTE: 0,
  CHAR: 1,
  WORD: 2,
  SHORT: 3,
  DWORD: 4,
  INT: 5,
  DWORD64: 6,
  INT64: 7,
  FLOAT: 8,
  DOUBLE: 9,
  CEXOSTRING: 10,
  RESREF: 11,
  CEXOLOCSTRING: 12,
  VOID: 13,
  STRUCT: 14,
  LIST: 15,
};

const win1251Decoder = new TextDecoder('windows-1251');
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

function decodeTextSmart(uint8Arr) {
  if (!uint8Arr || uint8Arr.length === 0) return '';
  try {
    return utf8Decoder.decode(uint8Arr);
  } catch {
    return win1251Decoder.decode(uint8Arr);
  }
}

export function parseGffBinary(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  const bytes = new Uint8Array(arrayBuffer);

  const fileType = win1251Decoder.decode(bytes.slice(0, 4));
  const fileVersion = win1251Decoder.decode(bytes.slice(4, 8));
  if (fileType !== 'DLG ' || fileVersion !== 'V3.2') {
    throw new Error(`Неподдерживаемый формат файла: "${fileType}${fileVersion}" (ожидается DLG V3.2)`);
  }

  const structOffset = view.getUint32(8, true);
  const structCount = view.getUint32(12, true);
  const fieldOffset = view.getUint32(16, true);
  const fieldCount = view.getUint32(20, true);
  const labelOffset = view.getUint32(24, true);
  const labelCount = view.getUint32(28, true);
  const fieldDataOffset = view.getUint32(32, true);
  const fieldIndicesOffset = view.getUint32(40, true);
  const listIndicesOffset = view.getUint32(48, true);

  const labels = [];
  for (let i = 0; i < labelCount; i += 1) {
    const start = labelOffset + i * LABEL_SIZE;
    let end = start;
    while (end < start + LABEL_SIZE && bytes[end] !== 0) {
      end += 1;
    }
    labels.push(win1251Decoder.decode(bytes.slice(start, end)));
  }

  function readExoString(relOffset) {
    const abs = fieldDataOffset + relOffset;
    const len = view.getUint32(abs, true);
    return decodeTextSmart(bytes.slice(abs + 4, abs + 4 + len));
  }

  function readResRef(relOffset) {
    const abs = fieldDataOffset + relOffset;
    const len = bytes[abs];
    return decodeTextSmart(bytes.slice(abs + 1, abs + 1 + len));
  }

  function readLocString(relOffset) {
    const abs = fieldDataOffset + relOffset;
    const strCount = view.getUint32(abs + 8, true);
    if (strCount === 0) return '';

    let cursor = abs + 12;
    let firstText = '';
    for (let i = 0; i < strCount; i += 1) {
      const langId = view.getUint32(cursor, true);
      const len = view.getUint32(cursor + 4, true);
      const text = decodeTextSmart(bytes.slice(cursor + 8, cursor + 8 + len));
      if (i === 0) firstText = text;
      if (langId === 0) return text;
      cursor += 8 + len;
    }
    return firstText;
  }

  function readField(fieldIdx) {
    const base = fieldOffset + fieldIdx * FIELD_ENTRY_SIZE;
    const type = view.getUint32(base, true);
    const labelIdx = view.getUint32(base + 4, true);
    const dataOrOffset = view.getUint32(base + 8, true);
    const label = labels[labelIdx] || '';

    let value = null;
    if (type === FIELD_TYPES.BYTE) {
      value = dataOrOffset & 0xff;
    } else if (type === FIELD_TYPES.WORD) {
      value = dataOrOffset & 0xffff;
    } else if (type === FIELD_TYPES.DWORD) {
      value = dataOrOffset >>> 0;
    } else if (type === FIELD_TYPES.INT) {
      value = view.getInt32(base + 8, true);
    } else if (type === FIELD_TYPES.FLOAT) {
      value = view.getFloat32(base + 8, true);
    } else if (type === FIELD_TYPES.CEXOSTRING) {
      value = readExoString(dataOrOffset);
    } else if (type === FIELD_TYPES.RESREF) {
      value = readResRef(dataOrOffset);
    } else if (type === FIELD_TYPES.CEXOLOCSTRING) {
      value = readLocString(dataOrOffset);
    } else if (type === FIELD_TYPES.STRUCT) {
      value = readStruct(dataOrOffset);
    } else if (type === FIELD_TYPES.LIST) {
      const listAbs = listIndicesOffset + dataOrOffset;
      const count = view.getUint32(listAbs, true);
      const listArr = [];
      for (let i = 0; i < count; i += 1) {
        const childStructIdx = view.getUint32(listAbs + 4 + i * 4, true);
        listArr.push(readStruct(childStructIdx));
      }
      value = listArr;
    }

    return { label, value };
  }

  function readStruct(structIdx) {
    if (structIdx >= structCount) return {};
    const base = structOffset + structIdx * STRUCT_ENTRY_SIZE;
    const dataOrOffset = view.getUint32(base + 4, true);
    const count = view.getUint32(base + 8, true);

    const obj = {};
    if (count === 0) return obj;

    if (count === 1) {
      const f = readField(dataOrOffset);
      obj[f.label] = f.value;
      return obj;
    }

    const idxAbs = fieldIndicesOffset + dataOrOffset;
    for (let i = 0; i < count; i += 1) {
      const fIdx = view.getUint32(idxAbs + i * 4, true);
      const f = readField(fIdx);
      obj[f.label] = f.value;
    }
    return obj;
  }

  return readStruct(0);
}
