/**
 * Generador local de códigos QR (ISO/IEC 18004, modo Byte, Nivel L, Versiones 1 a 15).
 * Sin dependencias externas ni peticiones a servidores de terceros.
 */
(function (global) {
  // Tabla por versión [1..15] para Nivel L: [totalDataCodewords, ecCodewordsPerBlock, group1Blocks, group1DataCW, group2Blocks, group2DataCW]
  const VERSION_TABLE_L = [
    null,
    [19, 7, 1, 19, 0, 0],     // V1 (21x21)
    [34, 10, 1, 34, 0, 0],    // V2 (25x25)
    [55, 15, 1, 55, 0, 0],    // V3 (29x29)
    [80, 20, 1, 80, 0, 0],    // V4 (33x33)
    [108, 26, 1, 108, 0, 0],  // V5 (37x37)
    [136, 18, 2, 68, 0, 0],   // V6 (41x41)
    [156, 20, 2, 78, 0, 0],   // V7 (45x45)
    [194, 24, 2, 97, 0, 0],   // V8 (49x49)
    [232, 30, 2, 116, 0, 0],  // V9 (53x53)
    [274, 18, 2, 68, 2, 69],  // V10 (57x57)
    [324, 20, 4, 81, 0, 0],   // V11 (61x61)
    [370, 24, 2, 92, 2, 93],  // V12 (65x65)
    [428, 26, 4, 107, 0, 0],  // V13 (69x69)
    [461, 30, 3, 115, 1, 116],// V14 (73x73)
    [523, 22, 5, 87, 1, 88],  // V15 (77x77)
  ];

  // Posiciones de patrones de alineamiento por versión [1..15]
  const ALIGNMENT_POS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70],
  ];

  // Tablas GF(256) con polinomio primitivo 0x11d (285)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEC(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function encodeUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const utf8 = unescape(encodeURIComponent(str));
    const arr = [];
    for (let i = 0; i < utf8.length; i++) arr.push(utf8.charCodeAt(i));
    return arr;
  }

  function selectVersion(byteLen) {
    for (let v = 1; v < VERSION_TABLE_L.length; v++) {
      const cap = VERSION_TABLE_L[v][0];
      const headerBits = 4 + (v <= 9 ? 8 : 16);
      const totalBits = headerBits + byteLen * 8;
      if (Math.ceil(totalBits / 8) <= cap) {
        return v;
      }
    }
    return -1;
  }

  function buildCodewords(bytes, version) {
    const [totalDataCW, ecPerBlock, g1Blocks, g1DataCW, g2Blocks, g2DataCW] = VERSION_TABLE_L[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Modo Byte: 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = totalDataCW * 8;
    const terminator = Math.min(4, maxBits - bits.length);
    pushBits(0, terminator);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCW = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byteVal = 0;
      for (let j = 0; j < 8; j++) byteVal = (byteVal << 1) | bits[i + j];
      dataCW.push(byteVal);
    }

    const pads = [0xec, 0x11];
    let padIdx = 0;
    while (dataCW.length < totalDataCW) {
      dataCW.push(pads[padIdx % 2]);
      padIdx++;
    }

    // Dividir en bloques y calcular ECC
    const blocks = [];
    const ecBlocks = [];
    let offset = 0;

    for (let b = 0; b < g1Blocks; b++) {
      const slice = dataCW.slice(offset, offset + g1DataCW);
      offset += g1DataCW;
      blocks.push(slice);
      ecBlocks.push(Array.from(rsComputeEC(slice, ecPerBlock)));
    }
    for (let b = 0; b < g2Blocks; b++) {
      const slice = dataCW.slice(offset, offset + g2DataCW);
      offset += g2DataCW;
      blocks.push(slice);
      ecBlocks.push(Array.from(rsComputeEC(slice, ecPerBlock)));
    }

    // Intercalar datos y ECC
    const finalCW = [];
    const maxDataLen = Math.max(g1DataCW, g2DataCW || 0);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < blocks.length; b++) {
        if (i < blocks[b].length) finalCW.push(blocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalCW.push(ecBlocks[b][i]);
      }
    }
    return finalCW;
  }

  function createMatrix(version) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(null));
    const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        modules[r][c] = Boolean(val);
        isFunc[r][c] = true;
      }
    };

    const drawFinder = (top, left) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r;
          const cc = left + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFunc(rr, cc, inBox && (onBorder || inCenter));
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    const pos = ALIGNMENT_POS[version];
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const cr = pos[i];
        const cc = pos[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const val = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setFunc(cr + dr, cc + dc, val);
          }
        }
      }
    }

    // Dark module
    setFunc(size - 8, 8, true);

    // Reservar áreas de formato
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        setFunc(8, i, false);
        setFunc(i, 8, false);
      }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, false);
      setFunc(size - 1 - i, 8, false);
    }

    // Reservar áreas de versión si version >= 7
    if (version >= 7) {
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 3; j++) {
          setFunc(size - 11 + j, i, false);
          setFunc(i, size - 11 + j, false);
        }
      }
    }

    return { size, modules, isFunc };
  }

  function placeData(matrix, codewords) {
    const { size, modules, isFunc } = matrix;
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let up = true;

    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (!isFunc[r][c]) {
            let bit = false;
            if (bitIdx < totalBits) {
              const cw = codewords[bitIdx >>> 3];
              bit = ((cw >>> (7 - (bitIdx & 7))) & 1) === 1;
              bitIdx++;
            }
            modules[r][c] = bit;
          }
        }
      }
      up = !up;
    }
  }

  function applyMaskAndFormat(matrix, version, maskIdx) {
    const { size, modules, isFunc } = matrix;
    const out = modules.map((row) => row.slice());

    const maskFn = (r, c) => {
      switch (maskIdx) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      }
    };

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && maskFn(r, c)) {
          out[r][c] = !out[r][c];
        }
      }
    }

    // Nivel L = 01 (2 bits) + maskIdx (3 bits) -> BCH(15,5) + mask 0x5412
    const data5 = (0b01 << 3) | maskIdx;
    let rem = data5 << 10;
    for (let i = 14; i >= 10; i--) {
      if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
    }
    const fmt = ((data5 << 10) | rem) ^ 0x5412;

    // Copia 1 (alrededor del patrón superior izquierdo): MSB (bit 14) en (8,0) .. LSB (bit 0) en (0,8)
    for (let i = 0; i < 6; i++) out[8][i] = ((fmt >>> (14 - i)) & 1) === 1;
    out[8][7] = ((fmt >>> 8) & 1) === 1;
    out[8][8] = ((fmt >>> 7) & 1) === 1;
    out[7][8] = ((fmt >>> 6) & 1) === 1;
    for (let i = 0; i < 6; i++) out[5 - i][8] = ((fmt >>> (5 - i)) & 1) === 1;

    // Copia 2 (inferior izquierdo y superior derecho): bit 14..8 en col 8, bit 7..0 en fila 8
    for (let i = 0; i < 7; i++) out[size - 1 - i][8] = ((fmt >>> (14 - i)) & 1) === 1;
    for (let i = 0; i < 8; i++) out[8][size - 8 + i] = ((fmt >>> (7 - i)) & 1) === 1;
    out[size - 8][8] = true;

    if (version >= 7) {
      let vrem = version << 12;
      for (let i = 17; i >= 12; i--) {
        if ((vrem >>> i) & 1) vrem ^= 0x1f25 << (i - 12);
      }
      const vbits = (version << 12) | vrem;
      for (let i = 0; i < 18; i++) {
        const bit = ((vbits >>> i) & 1) === 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        out[r][c] = bit;
        out[c][r] = bit;
      }
    }

    return out;
  }

  function scoreMatrix(m) {
    const size = m.length;
    let penalty = 0;

    // 1. Filas y columnas consecutivas
    for (let r = 0; r < size; r++) {
      let runRow = 1;
      let runCol = 1;
      for (let c = 1; c < size; c++) {
        if (m[r][c] === m[r][c - 1]) {
          runRow++;
          if (runRow === 5) penalty += 3;
          else if (runRow > 5) penalty += 1;
        } else {
          runRow = 1;
        }
        if (m[c][r] === m[c - 1][r]) {
          runCol++;
          if (runCol === 5) penalty += 3;
          else if (runCol > 5) penalty += 1;
        } else {
          runCol = 1;
        }
      }
    }

    // 2. Bloques 2x2
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }

    // 3. Patrones similares al finder (1:1:3:1:1 con 4 claros antes o después)
    const matchFinderLike = (arr) => {
      let count = 0;
      for (let i = 0; i <= arr.length - 11; i++) {
        const p1 =
          arr[i] && !arr[i + 1] && arr[i + 2] && arr[i + 3] && arr[i + 4] && !arr[i + 5] && arr[i + 6] &&
          !arr[i + 7] && !arr[i + 8] && !arr[i + 9] && !arr[i + 10];
        const p2 =
          !arr[i] && !arr[i + 1] && !arr[i + 2] && !arr[i + 3] &&
          arr[i + 4] && !arr[i + 5] && arr[i + 6] && arr[i + 7] && arr[i + 8] && !arr[i + 9] && arr[i + 10];
        if (p1 || p2) count++;
      }
      return count * 40;
    };
    for (let r = 0; r < size; r++) {
      penalty += matchFinderLike(m[r]);
      const col = [];
      for (let c = 0; c < size; c++) col.push(m[c][r]);
      penalty += matchFinderLike(col);
    }

    // 4. Proporción oscuro/claro
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (m[r][c]) dark++;
      }
    }
    const pct = (dark * 100) / (size * size);
    const k = Math.floor(Math.abs(pct - 50) / 5);
    penalty += k * 10;

    return penalty;
  }

  function generateQRMatrix(text) {
    const bytes = encodeUtf8Bytes(String(text || ""));
    const version = selectVersion(bytes.length);
    if (version < 1) {
      throw new Error("URL demasiado larga para generar QR (máx. 520 bytes).");
    }
    const codewords = buildCodewords(bytes, version);
    const base = createMatrix(version);
    placeData(base, codewords);

    let best = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = applyMaskAndFormat(base, version, mask);
      const s = scoreMatrix(candidate);
      if (s < bestScore) {
        bestScore = s;
        best = candidate;
      }
    }
    return best;
  }

  function renderQRToCanvas(canvas, text, pixelSize = 220) {
    const matrix = generateQRMatrix(text);
    const n = matrix.length;
    const quiet = 4;
    const total = n + quiet * 2;
    const scale = Math.max(2, Math.floor(pixelSize / total));
    const dim = total * scale;

    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = "#0f172a";

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }
    return canvas;
  }

  global.IdGeoQR = {
    generateMatrix: generateQRMatrix,
    renderToCanvas: renderQRToCanvas,
  };
})(typeof window !== "undefined" ? window : globalThis);
