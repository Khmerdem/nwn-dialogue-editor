const GFF_HEADER_SIZE = 56;
const STRUCT_ENTRY_SIZE = 12;
const FIELD_ENTRY_SIZE = 12;
const LABEL_SIZE = 16;

const FIELD_TYPES = {
  BYTE: 0,
  WORD: 2,
  DWORD: 4,
  INT: 5,
  FLOAT: 8,
  CEXOSTRING: 10,
  RESREF: 11,
  CEXOLOCSTRING: 12,
  STRUCT: 14,
  LIST: 15,
};

// Таблица перевода Unicode -> Windows-1251 для корректной кириллицы в Aurora Toolset
function encodeWindows1251(str) {
  const text = str || '';
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes[i] = code;
    } else if (code >= 0x0410 && code <= 0x044f) {
      bytes[i] = code - 0x0350; // А-Я (0xC0-0xDF), а-я (0xE0-0xFF)
    } else if (code === 0x0401) {
      bytes[i] = 0xa8; // Ё
    } else if (code === 0x0451) {
      bytes[i] = 0xb8; // ё
    } else if (code === 0x2116) {
      bytes[i] = 0xb9; // №
    } else if (code === 0x2013 || code === 0x2014) {
      bytes[i] = 0x96; // тире -> en-dash
    } else if (code === 0x00ab) {
      bytes[i] = 0xab; // «
    } else if (code === 0x00bb) {
      bytes[i] = 0xbb; // »
    } else {
      bytes[i] = 0x3f; // '?' для прочих спецсимволов
    }
  }
  return bytes;
}

function align4(offset) {
  return (offset + 3) & ~3;
}

class ByteBuilder {
  constructor() {
    this.chunks = [];
    this.length = 0;
  }

  appendBytes(uint8Arr) {
    const offset = this.length;
    this.chunks.push(uint8Arr);
    this.length += uint8Arr.length;
    return offset;
  }

  appendUint32(val) {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setUint32(0, val >>> 0, true);
    return this.appendBytes(new Uint8Array(buf));
  }

  appendInt32(val) {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setInt32(0, val | 0, true);
    return this.appendBytes(new Uint8Array(buf));
  }

  toUint8Array() {
    const result = new Uint8Array(this.length);
    let pos = 0;
    for (const chunk of this.chunks) {
      result.set(chunk, pos);
      pos += chunk.length;
    }
    return result;
  }
}

export function buildGffBinary(rootStruct, fileType = 'DLG ', fileVersion = 'V3.2') {
  const structs = [];
  const fields = [];
  const labels = [];
  const labelIndexMap = new Map();
  const fieldData = new ByteBuilder();
  const fieldIndices = new ByteBuilder();
  const listIndices = new ByteBuilder();

  function getLabelIndex(name) {
    if (labelIndexMap.has(name)) return labelIndexMap.get(name);
    const idx = labels.length;
    labels.push(name);
    labelIndexMap.set(name, idx);
    return idx;
  }

  function writeLocString(text) {
    const strBytes = encodeWindows1251(text);
    const hasText = strBytes.length > 0;
    const stringCount = hasText ? 1 : 0;
    const entrySize = hasText ? 8 + strBytes.length : 0;
    const totalInnerSize = 8 + entrySize;

    const offset = fieldData.appendUint32(totalInnerSize);
    fieldData.appendInt32(-1);
    fieldData.appendUint32(stringCount);

    if (hasText) {
      fieldData.appendUint32(0); // LanguageID = 0
      fieldData.appendUint32(strBytes.length);
      fieldData.appendBytes(strBytes);
    }
    return offset;
  }

  function writeExoString(text) {
    const strBytes = encodeWindows1251(text);
    const offset = fieldData.appendUint32(strBytes.length);
    if (strBytes.length > 0) {
      fieldData.appendBytes(strBytes);
    }
    return offset;
  }

  function writeResRef(resref) {
    const trimmed = (resref || '').slice(0, 16);
    const strBytes = encodeWindows1251(trimmed);
    const offset = fieldData.appendBytes(new Uint8Array([strBytes.length]));
    if (strBytes.length > 0) {
      fieldData.appendBytes(strBytes);
    }
    return offset;
  }

  function addStruct(structObj) {
    const structIdx = structs.length;
    const structRecord = { type: structObj.type >>> 0, dataOrOffset: 0, fieldCount: 0 };
    structs.push(structRecord);

    const entries = structObj.fields || [];
    structRecord.fieldCount = entries.length;
    if (entries.length === 0) return structIdx;

    const createdFieldIndices = [];
    for (const f of entries) {
      const fIdx = fields.length;
      const labelIdx = getLabelIndex(f.label);
      let dataOrOffset = 0;

      if (f.type === FIELD_TYPES.BYTE) {
        dataOrOffset = f.value & 0xff;
      } else if (f.type === FIELD_TYPES.WORD) {
        dataOrOffset = f.value & 0xffff;
      } else if (f.type === FIELD_TYPES.DWORD) {
        dataOrOffset = f.value >>> 0;
      } else if (f.type === FIELD_TYPES.INT) {
        dataOrOffset = f.value | 0;
      } else if (f.type === FIELD_TYPES.FLOAT) {
        const buf = new ArrayBuffer(4);
        new DataView(buf).setFloat32(0, f.value, true);
        dataOrOffset = new DataView(buf).getUint32(0, true);
      } else if (f.type === FIELD_TYPES.CEXOSTRING) {
        dataOrOffset = writeExoString(f.value);
      } else if (f.type === FIELD_TYPES.RESREF) {
        dataOrOffset = writeResRef(f.value);
      } else if (f.type === FIELD_TYPES.CEXOLOCSTRING) {
        dataOrOffset = writeLocString(f.value);
      } else if (f.type === FIELD_TYPES.STRUCT) {
        dataOrOffset = addStruct(f.value);
      } else if (f.type === FIELD_TYPES.LIST) {
        const listItems = f.value || [];
        const itemStructIndices = listItems.map((item) => addStruct(item));
        dataOrOffset = listIndices.appendUint32(itemStructIndices.length);
        for (const sIdx of itemStructIndices) {
          listIndices.appendUint32(sIdx);
        }
      }

      fields.push({ type: f.type, labelIdx, dataOrOffset });
      createdFieldIndices.push(fIdx);
    }

    if (createdFieldIndices.length === 1) {
      structRecord.dataOrOffset = createdFieldIndices;
    } else {
      structRecord.dataOrOffset = fieldIndices.length;
      for (const idx of createdFieldIndices) {
        fieldIndices.appendUint32(idx);
      }
    }

    return structIdx;
  }

  addStruct(rootStruct);

  const fieldDataBytes = fieldData.toUint8Array();
  const fieldIndicesBytes = fieldIndices.toUint8Array();
  const listIndicesBytes = listIndices.toUint8Array();

  const structOffset = GFF_HEADER_SIZE;
  const fieldOffset = structOffset + structs.length * STRUCT_ENTRY_SIZE;
  const labelOffset = fieldOffset + fields.length * FIELD_ENTRY_SIZE;
  const fieldDataOffset = labelOffset + labels.length * LABEL_SIZE;
  const fieldIndicesOffset = align4(fieldDataOffset + fieldDataBytes.length);
  const listIndicesOffset = align4(fieldIndicesOffset + fieldIndicesBytes.length);
  const totalSize = align4(listIndicesOffset + listIndicesBytes.length);

  const outBuf = new ArrayBuffer(totalSize);
  const view = new DataView(outBuf);
  const outBytes = new Uint8Array(outBuf);

  outBytes.set(encodeWindows1251(fileType.padEnd(4, ' ').slice(0, 4)), 0);
  outBytes.set(encodeWindows1251(fileVersion.padEnd(4, ' ').slice(0, 4)), 4);

  view.setUint32(8, structOffset, true);
  view.setUint32(12, structs.length, true);
  view.setUint32(16, fieldOffset, true);
  view.setUint32(20, fields.length, true);
  view.setUint32(24, labelOffset, true);
  view.setUint32(28, labels.length, true);
  view.setUint32(32, fieldDataOffset, true);
  view.setUint32(36, fieldDataBytes.length, true);
  view.setUint32(40, fieldIndicesOffset, true);
  view.setUint32(44, fieldIndicesBytes.length, true);
  view.setUint32(48, listIndicesOffset, true);
  view.setUint32(52, listIndicesBytes.length, true);

  structs.forEach((s, i) => {
    const base = structOffset + i * STRUCT_ENTRY_SIZE;
    view.setUint32(base, s.type, true);
    view.setUint32(base + 4, s.dataOrOffset >>> 0, true);
    view.setUint32(base + 8, s.fieldCount, true);
  });

  fields.forEach((f, i) => {
    const base = fieldOffset + i * FIELD_ENTRY_SIZE;
    view.setUint32(base, f.type, true);
    view.setUint32(base + 4, f.labelIdx, true);
    view.setUint32(base + 8, f.dataOrOffset >>> 0, true);
  });

  labels.forEach((lbl, i) => {
    const base = labelOffset + i * LABEL_SIZE;
    const bytes = encodeWindows1251(lbl.slice(0, LABEL_SIZE));
    outBytes.set(bytes, base);
  });

  outBytes.set(fieldDataBytes, fieldDataOffset);
  outBytes.set(fieldIndicesBytes, fieldIndicesOffset);
  outBytes.set(listIndicesBytes, listIndicesOffset);

  return outBuf;
}

export { FIELD_TYPES };
