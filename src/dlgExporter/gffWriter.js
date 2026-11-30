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

const utf8Encoder = new TextEncoder();

function encodeUtf8(str) {
  return utf8Encoder.encode(str || '');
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
    const strBytes = encodeUtf8(text);
    const hasText = strBytes.length > 0;
    const stringCount = hasText ? 1 : 0;
    const entrySize = hasText ? 8 + strBytes.length : 0;
    const totalInnerSize = 8 + entrySize;

    const offset = fieldData.appendUint32(totalInnerSize);
    fieldData.appendInt32(-1); // StringRef = -1 (не из dialog.tlk)
    fieldData.appendUint32(stringCount);

    if (hasText) {
      fieldData.appendUint32(0); // LanguageID = 0 (UTF-8 / default)
      fieldData.appendUint32(strBytes.length);
      fieldData.appendBytes(strBytes);
    }
    return offset;
  }

  function writeExoString(text) {
    const strBytes = encodeUtf8(text);
    const offset = fieldData.appendUint32(strBytes.length);
    if (strBytes.length > 0) {
      fieldData.appendBytes(strBytes);
    }
    return offset;
  }

  function writeResRef(resref) {
    const trimmed = (resref || '').slice(0, 16);
    const strBytes = encodeUtf8(trimmed);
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

  outBytes.set(encodeUtf8(fileType.padEnd(4, ' ').slice(0, 4)), 0);
  outBytes.set(encodeUtf8(fileVersion.padEnd(4, ' ').slice(0, 4)), 4);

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
    const bytes = encodeUtf8(lbl.slice(0, LABEL_SIZE));
    outBytes.set(bytes, base);
  });

  outBytes.set(fieldDataBytes, fieldDataOffset);
  outBytes.set(fieldIndicesBytes, fieldIndicesOffset);
  outBytes.set(listIndicesBytes, listIndicesOffset);

  return outBuf;
}

export { FIELD_TYPES };
