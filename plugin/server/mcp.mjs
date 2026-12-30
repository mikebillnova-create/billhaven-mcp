#!/usr/bin/env node

// src/mcp.mjs
import { existsSync, readFileSync as readFileSync2, realpathSync as realpathSync2, statSync as statSync2, writeFileSync } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { basename as basename2, extname as extname2, join as join2, resolve as resolve2 } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

// node_modules/qrcode-generator/dist/qrcode.mjs
var qrcode = function(typeNumber, errorCorrectionLevel) {
  const PAD0 = 236;
  const PAD1 = 17;
  let _typeNumber = typeNumber;
  const _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
  let _modules = null;
  let _moduleCount = 0;
  let _dataCache = null;
  const _dataList = [];
  const _this = {};
  const makeImpl = function(test, maskPattern) {
    _moduleCount = _typeNumber * 4 + 17;
    _modules = (function(moduleCount) {
      const modules = new Array(moduleCount);
      for (let row = 0; row < moduleCount; row += 1) {
        modules[row] = new Array(moduleCount);
        for (let col = 0; col < moduleCount; col += 1) {
          modules[row][col] = null;
        }
      }
      return modules;
    })(_moduleCount);
    setupPositionProbePattern(0, 0);
    setupPositionProbePattern(_moduleCount - 7, 0);
    setupPositionProbePattern(0, _moduleCount - 7);
    setupPositionAdjustPattern();
    setupTimingPattern();
    setupTypeInfo(test, maskPattern);
    if (_typeNumber >= 7) {
      setupTypeNumber(test);
    }
    if (_dataCache == null) {
      _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
    }
    mapData(_dataCache, maskPattern);
  };
  const setupPositionProbePattern = function(row, col) {
    for (let r = -1; r <= 7; r += 1) {
      if (row + r <= -1 || _moduleCount <= row + r) continue;
      for (let c = -1; c <= 7; c += 1) {
        if (col + c <= -1 || _moduleCount <= col + c) continue;
        if (0 <= r && r <= 6 && (c == 0 || c == 6) || 0 <= c && c <= 6 && (r == 0 || r == 6) || 2 <= r && r <= 4 && 2 <= c && c <= 4) {
          _modules[row + r][col + c] = true;
        } else {
          _modules[row + r][col + c] = false;
        }
      }
    }
  };
  const getBestMaskPattern = function() {
    let minLostPoint = 0;
    let pattern = 0;
    for (let i2 = 0; i2 < 8; i2 += 1) {
      makeImpl(true, i2);
      const lostPoint = QRUtil.getLostPoint(_this);
      if (i2 == 0 || minLostPoint > lostPoint) {
        minLostPoint = lostPoint;
        pattern = i2;
      }
    }
    return pattern;
  };
  const setupTimingPattern = function() {
    for (let r = 8; r < _moduleCount - 8; r += 1) {
      if (_modules[r][6] != null) {
        continue;
      }
      _modules[r][6] = r % 2 == 0;
    }
    for (let c = 8; c < _moduleCount - 8; c += 1) {
      if (_modules[6][c] != null) {
        continue;
      }
      _modules[6][c] = c % 2 == 0;
    }
  };
  const setupPositionAdjustPattern = function() {
    const pos = QRUtil.getPatternPosition(_typeNumber);
    for (let i2 = 0; i2 < pos.length; i2 += 1) {
      for (let j = 0; j < pos.length; j += 1) {
        const row = pos[i2];
        const col = pos[j];
        if (_modules[row][col] != null) {
          continue;
        }
        for (let r = -2; r <= 2; r += 1) {
          for (let c = -2; c <= 2; c += 1) {
            if (r == -2 || r == 2 || c == -2 || c == 2 || r == 0 && c == 0) {
              _modules[row + r][col + c] = true;
            } else {
              _modules[row + r][col + c] = false;
            }
          }
        }
      }
    }
  };
  const setupTypeNumber = function(test) {
    const bits2 = QRUtil.getBCHTypeNumber(_typeNumber);
    for (let i2 = 0; i2 < 18; i2 += 1) {
      const mod = !test && (bits2 >> i2 & 1) == 1;
      _modules[Math.floor(i2 / 3)][i2 % 3 + _moduleCount - 8 - 3] = mod;
    }
    for (let i2 = 0; i2 < 18; i2 += 1) {
      const mod = !test && (bits2 >> i2 & 1) == 1;
      _modules[i2 % 3 + _moduleCount - 8 - 3][Math.floor(i2 / 3)] = mod;
    }
  };
  const setupTypeInfo = function(test, maskPattern) {
    const data = _errorCorrectionLevel << 3 | maskPattern;
    const bits2 = QRUtil.getBCHTypeInfo(data);
    for (let i2 = 0; i2 < 15; i2 += 1) {
      const mod = !test && (bits2 >> i2 & 1) == 1;
      if (i2 < 6) {
        _modules[i2][8] = mod;
      } else if (i2 < 8) {
        _modules[i2 + 1][8] = mod;
      } else {
        _modules[_moduleCount - 15 + i2][8] = mod;
      }
    }
    for (let i2 = 0; i2 < 15; i2 += 1) {
      const mod = !test && (bits2 >> i2 & 1) == 1;
      if (i2 < 8) {
        _modules[8][_moduleCount - i2 - 1] = mod;
      } else if (i2 < 9) {
        _modules[8][15 - i2 - 1 + 1] = mod;
      } else {
        _modules[8][15 - i2 - 1] = mod;
      }
    }
    _modules[_moduleCount - 8][8] = !test;
  };
  const mapData = function(data, maskPattern) {
    let inc = -1;
    let row = _moduleCount - 1;
    let bitIndex = 7;
    let byteIndex = 0;
    const maskFunc = QRUtil.getMaskFunction(maskPattern);
    for (let col = _moduleCount - 1; col > 0; col -= 2) {
      if (col == 6) col -= 1;
      while (true) {
        for (let c = 0; c < 2; c += 1) {
          if (_modules[row][col - c] == null) {
            let dark = false;
            if (byteIndex < data.length) {
              dark = (data[byteIndex] >>> bitIndex & 1) == 1;
            }
            const mask = maskFunc(row, col - c);
            if (mask) {
              dark = !dark;
            }
            _modules[row][col - c] = dark;
            bitIndex -= 1;
            if (bitIndex == -1) {
              byteIndex += 1;
              bitIndex = 7;
            }
          }
        }
        row += inc;
        if (row < 0 || _moduleCount <= row) {
          row -= inc;
          inc = -inc;
          break;
        }
      }
    }
  };
  const createBytes = function(buffer, rsBlocks) {
    let offset = 0;
    let maxDcCount = 0;
    let maxEcCount = 0;
    const dcdata = new Array(rsBlocks.length);
    const ecdata = new Array(rsBlocks.length);
    for (let r = 0; r < rsBlocks.length; r += 1) {
      const dcCount = rsBlocks[r].dataCount;
      const ecCount = rsBlocks[r].totalCount - dcCount;
      maxDcCount = Math.max(maxDcCount, dcCount);
      maxEcCount = Math.max(maxEcCount, ecCount);
      dcdata[r] = new Array(dcCount);
      for (let i2 = 0; i2 < dcdata[r].length; i2 += 1) {
        dcdata[r][i2] = 255 & buffer.getBuffer()[i2 + offset];
      }
      offset += dcCount;
      const rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
      const rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
      const modPoly = rawPoly.mod(rsPoly);
      ecdata[r] = new Array(rsPoly.getLength() - 1);
      for (let i2 = 0; i2 < ecdata[r].length; i2 += 1) {
        const modIndex = i2 + modPoly.getLength() - ecdata[r].length;
        ecdata[r][i2] = modIndex >= 0 ? modPoly.getAt(modIndex) : 0;
      }
    }
    let totalCodeCount = 0;
    for (let i2 = 0; i2 < rsBlocks.length; i2 += 1) {
      totalCodeCount += rsBlocks[i2].totalCount;
    }
    const data = new Array(totalCodeCount);
    let index = 0;
    for (let i2 = 0; i2 < maxDcCount; i2 += 1) {
      for (let r = 0; r < rsBlocks.length; r += 1) {
        if (i2 < dcdata[r].length) {
          data[index] = dcdata[r][i2];
          index += 1;
        }
      }
    }
    for (let i2 = 0; i2 < maxEcCount; i2 += 1) {
      for (let r = 0; r < rsBlocks.length; r += 1) {
        if (i2 < ecdata[r].length) {
          data[index] = ecdata[r][i2];
          index += 1;
        }
      }
    }
    return data;
  };
  const createData = function(typeNumber2, errorCorrectionLevel2, dataList) {
    const rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, errorCorrectionLevel2);
    const buffer = qrBitBuffer();
    for (let i2 = 0; i2 < dataList.length; i2 += 1) {
      const data = dataList[i2];
      buffer.put(data.getMode(), 4);
      buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
      data.write(buffer);
    }
    let totalDataCount = 0;
    for (let i2 = 0; i2 < rsBlocks.length; i2 += 1) {
      totalDataCount += rsBlocks[i2].dataCount;
    }
    if (buffer.getLengthInBits() > totalDataCount * 8) {
      throw "code length overflow. (" + buffer.getLengthInBits() + ">" + totalDataCount * 8 + ")";
    }
    if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
      buffer.put(0, 4);
    }
    while (buffer.getLengthInBits() % 8 != 0) {
      buffer.putBit(false);
    }
    while (true) {
      if (buffer.getLengthInBits() >= totalDataCount * 8) {
        break;
      }
      buffer.put(PAD0, 8);
      if (buffer.getLengthInBits() >= totalDataCount * 8) {
        break;
      }
      buffer.put(PAD1, 8);
    }
    return createBytes(buffer, rsBlocks);
  };
  _this.addData = function(data, mode) {
    mode = mode || "Byte";
    let newData = null;
    switch (mode) {
      case "Numeric":
        newData = qrNumber(data);
        break;
      case "Alphanumeric":
        newData = qrAlphaNum(data);
        break;
      case "Byte":
        newData = qr8BitByte(data);
        break;
      case "Kanji":
        newData = qrKanji(data);
        break;
      default:
        throw "mode:" + mode;
    }
    _dataList.push(newData);
    _dataCache = null;
  };
  _this.isDark = function(row, col) {
    if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
      throw row + "," + col;
    }
    return _modules[row][col];
  };
  _this.getModuleCount = function() {
    return _moduleCount;
  };
  _this.make = function() {
    if (_typeNumber < 1) {
      let typeNumber2 = 1;
      for (; typeNumber2 < 40; typeNumber2++) {
        const rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, _errorCorrectionLevel);
        const buffer = qrBitBuffer();
        for (let i2 = 0; i2 < _dataList.length; i2++) {
          const data = _dataList[i2];
          buffer.put(data.getMode(), 4);
          buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
          data.write(buffer);
        }
        let totalDataCount = 0;
        for (let i2 = 0; i2 < rsBlocks.length; i2++) {
          totalDataCount += rsBlocks[i2].dataCount;
        }
        if (buffer.getLengthInBits() <= totalDataCount * 8) {
          break;
        }
      }
      _typeNumber = typeNumber2;
    }
    makeImpl(false, getBestMaskPattern());
  };
  _this.createTableTag = function(cellSize, margin) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    let qrHtml = "";
    qrHtml += '<table style="';
    qrHtml += " border-width: 0px; border-style: none;";
    qrHtml += " border-collapse: collapse;";
    qrHtml += " padding: 0px; margin: " + margin + "px;";
    qrHtml += '">';
    qrHtml += "<tbody>";
    for (let r = 0; r < _this.getModuleCount(); r += 1) {
      qrHtml += "<tr>";
      for (let c = 0; c < _this.getModuleCount(); c += 1) {
        qrHtml += '<td style="';
        qrHtml += " border-width: 0px; border-style: none;";
        qrHtml += " border-collapse: collapse;";
        qrHtml += " padding: 0px; margin: 0px;";
        qrHtml += " width: " + cellSize + "px;";
        qrHtml += " height: " + cellSize + "px;";
        qrHtml += " background-color: ";
        qrHtml += _this.isDark(r, c) ? "#000000" : "#ffffff";
        qrHtml += ";";
        qrHtml += '"/>';
      }
      qrHtml += "</tr>";
    }
    qrHtml += "</tbody>";
    qrHtml += "</table>";
    return qrHtml;
  };
  _this.createSvgTag = function(cellSize, margin, alt, title) {
    let opts = {};
    if (typeof arguments[0] == "object") {
      opts = arguments[0];
      cellSize = opts.cellSize;
      margin = opts.margin;
      alt = opts.alt;
      title = opts.title;
    }
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    alt = typeof alt === "string" ? { text: alt } : alt || {};
    alt.text = alt.text || null;
    alt.id = alt.text ? alt.id || "qrcode-description" : null;
    title = typeof title === "string" ? { text: title } : title || {};
    title.text = title.text || null;
    title.id = title.text ? title.id || "qrcode-title" : null;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    let c, mc, r, mr, qrSvg = "", rect;
    rect = "l" + cellSize + ",0 0," + cellSize + " -" + cellSize + ",0 0,-" + cellSize + "z ";
    qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
    qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : "";
    qrSvg += ' viewBox="0 0 ' + size + " " + size + '" ';
    qrSvg += ' preserveAspectRatio="xMinYMin meet"';
    qrSvg += title.text || alt.text ? ' role="img" aria-labelledby="' + escapeXml([title.id, alt.id].join(" ").trim()) + '"' : "";
    qrSvg += ">";
    qrSvg += title.text ? '<title id="' + escapeXml(title.id) + '">' + escapeXml(title.text) + "</title>" : "";
    qrSvg += alt.text ? '<description id="' + escapeXml(alt.id) + '">' + escapeXml(alt.text) + "</description>" : "";
    qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
    qrSvg += '<path d="';
    for (r = 0; r < _this.getModuleCount(); r += 1) {
      mr = r * cellSize + margin;
      for (c = 0; c < _this.getModuleCount(); c += 1) {
        if (_this.isDark(r, c)) {
          mc = c * cellSize + margin;
          qrSvg += "M" + mc + "," + mr + rect;
        }
      }
    }
    qrSvg += '" stroke="transparent" fill="black"/>';
    qrSvg += "</svg>";
    return qrSvg;
  };
  _this.createDataURL = function(cellSize, margin) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max2 = size - margin;
    return createDataURL(size, size, function(x2, y) {
      if (min <= x2 && x2 < max2 && min <= y && y < max2) {
        const c = Math.floor((x2 - min) / cellSize);
        const r = Math.floor((y - min) / cellSize);
        return _this.isDark(r, c) ? 0 : 1;
      } else {
        return 1;
      }
    });
  };
  _this.createImgTag = function(cellSize, margin, alt) {
    cellSize = cellSize || 2;
    margin = typeof margin == "undefined" ? cellSize * 4 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    let img = "";
    img += "<img";
    img += ' src="';
    img += _this.createDataURL(cellSize, margin);
    img += '"';
    img += ' width="';
    img += size;
    img += '"';
    img += ' height="';
    img += size;
    img += '"';
    if (alt) {
      img += ' alt="';
      img += escapeXml(alt);
      img += '"';
    }
    img += "/>";
    return img;
  };
  const escapeXml = function(s) {
    let escaped = "";
    for (let i2 = 0; i2 < s.length; i2 += 1) {
      const c = s.charAt(i2);
      switch (c) {
        case "<":
          escaped += "&lt;";
          break;
        case ">":
          escaped += "&gt;";
          break;
        case "&":
          escaped += "&amp;";
          break;
        case '"':
          escaped += "&quot;";
          break;
        default:
          escaped += c;
          break;
      }
    }
    return escaped;
  };
  const _createHalfASCII = function(margin) {
    const cellSize = 1;
    margin = typeof margin == "undefined" ? cellSize * 2 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max2 = size - margin;
    let y, x2, r1, r2, p;
    const blocks2 = {
      "██": "█",
      "█ ": "▀",
      " █": "▄",
      "  ": " "
    };
    const blocksLastLineNoMargin = {
      "██": "▀",
      "█ ": "▀",
      " █": " ",
      "  ": " "
    };
    let ascii = "";
    for (y = 0; y < size; y += 2) {
      r1 = Math.floor((y - min) / cellSize);
      r2 = Math.floor((y + 1 - min) / cellSize);
      for (x2 = 0; x2 < size; x2 += 1) {
        p = "█";
        if (min <= x2 && x2 < max2 && min <= y && y < max2 && _this.isDark(r1, Math.floor((x2 - min) / cellSize))) {
          p = " ";
        }
        if (min <= x2 && x2 < max2 && min <= y + 1 && y + 1 < max2 && _this.isDark(r2, Math.floor((x2 - min) / cellSize))) {
          p += " ";
        } else {
          p += "█";
        }
        ascii += margin < 1 && y + 1 >= max2 ? blocksLastLineNoMargin[p] : blocks2[p];
      }
      ascii += "\n";
    }
    if (size % 2 && margin > 0) {
      return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join("▀");
    }
    return ascii.substring(0, ascii.length - 1);
  };
  _this.createASCII = function(cellSize, margin) {
    cellSize = cellSize || 1;
    if (cellSize < 2) {
      return _createHalfASCII(margin);
    }
    cellSize -= 1;
    margin = typeof margin == "undefined" ? cellSize * 2 : margin;
    const size = _this.getModuleCount() * cellSize + margin * 2;
    const min = margin;
    const max2 = size - margin;
    let y, x2, r, p;
    const white = Array(cellSize + 1).join("██");
    const black = Array(cellSize + 1).join("  ");
    let ascii = "";
    let line = "";
    for (y = 0; y < size; y += 1) {
      r = Math.floor((y - min) / cellSize);
      line = "";
      for (x2 = 0; x2 < size; x2 += 1) {
        p = 1;
        if (min <= x2 && x2 < max2 && min <= y && y < max2 && _this.isDark(r, Math.floor((x2 - min) / cellSize))) {
          p = 0;
        }
        line += p ? white : black;
      }
      for (r = 0; r < cellSize; r += 1) {
        ascii += line + "\n";
      }
    }
    return ascii.substring(0, ascii.length - 1);
  };
  _this.renderTo2dContext = function(context, cellSize) {
    cellSize = cellSize || 2;
    const length = _this.getModuleCount();
    for (let row = 0; row < length; row++) {
      for (let col = 0; col < length; col++) {
        context.fillStyle = _this.isDark(row, col) ? "black" : "white";
        context.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
      }
    }
  };
  return _this;
};
qrcode.stringToBytes = function(s) {
  const bytes = [];
  for (let i2 = 0; i2 < s.length; i2 += 1) {
    const c = s.charCodeAt(i2);
    bytes.push(c & 255);
  }
  return bytes;
};
qrcode.createStringToBytes = function(unicodeData, numChars) {
  const unicodeMap = (function() {
    const bin = base64DecodeInputStream(unicodeData);
    const read2 = function() {
      const b = bin.read();
      if (b == -1) throw "eof";
      return b;
    };
    let count = 0;
    const unicodeMap2 = {};
    while (true) {
      const b0 = bin.read();
      if (b0 == -1) break;
      const b1 = read2();
      const b22 = read2();
      const b3 = read2();
      const k = String.fromCharCode(b0 << 8 | b1);
      const v = b22 << 8 | b3;
      unicodeMap2[k] = v;
      count += 1;
    }
    if (count != numChars) {
      throw count + " != " + numChars;
    }
    return unicodeMap2;
  })();
  const unknownChar = "?".charCodeAt(0);
  return function(s) {
    const bytes = [];
    for (let i2 = 0; i2 < s.length; i2 += 1) {
      const c = s.charCodeAt(i2);
      if (c < 128) {
        bytes.push(c);
      } else {
        const b = unicodeMap[s.charAt(i2)];
        if (typeof b == "number") {
          if ((b & 255) == b) {
            bytes.push(b);
          } else {
            bytes.push(b >>> 8);
            bytes.push(b & 255);
          }
        } else {
          bytes.push(unknownChar);
        }
      }
    }
    return bytes;
  };
};
var QRMode = {
  MODE_NUMBER: 1 << 0,
  MODE_ALPHA_NUM: 1 << 1,
  MODE_8BIT_BYTE: 1 << 2,
  MODE_KANJI: 1 << 3
};
var QRErrorCorrectionLevel = {
  L: 1,
  M: 0,
  Q: 3,
  H: 2
};
var QRMaskPattern = {
  PATTERN000: 0,
  PATTERN001: 1,
  PATTERN010: 2,
  PATTERN011: 3,
  PATTERN100: 4,
  PATTERN101: 5,
  PATTERN110: 6,
  PATTERN111: 7
};
var QRUtil = (function() {
  const PATTERN_POSITION_TABLE = [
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
    [6, 26, 50, 74],
    [6, 30, 54, 78],
    [6, 30, 56, 82],
    [6, 30, 58, 86],
    [6, 34, 62, 90],
    [6, 28, 50, 72, 94],
    [6, 26, 50, 74, 98],
    [6, 30, 54, 78, 102],
    [6, 28, 54, 80, 106],
    [6, 32, 58, 84, 110],
    [6, 30, 58, 86, 114],
    [6, 34, 62, 90, 118],
    [6, 26, 50, 74, 98, 122],
    [6, 30, 54, 78, 102, 126],
    [6, 26, 52, 78, 104, 130],
    [6, 30, 56, 82, 108, 134],
    [6, 34, 60, 86, 112, 138],
    [6, 30, 58, 86, 114, 142],
    [6, 34, 62, 90, 118, 146],
    [6, 30, 54, 78, 102, 126, 150],
    [6, 24, 50, 76, 102, 128, 154],
    [6, 28, 54, 80, 106, 132, 158],
    [6, 32, 58, 84, 110, 136, 162],
    [6, 26, 54, 82, 110, 138, 166],
    [6, 30, 58, 86, 114, 142, 170]
  ];
  const G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
  const G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
  const G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
  const _this = {};
  const getBCHDigit = function(data) {
    let digit = 0;
    while (data != 0) {
      digit += 1;
      data >>>= 1;
    }
    return digit;
  };
  _this.getBCHTypeInfo = function(data) {
    let d = data << 10;
    while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
      d ^= G15 << getBCHDigit(d) - getBCHDigit(G15);
    }
    return (data << 10 | d) ^ G15_MASK;
  };
  _this.getBCHTypeNumber = function(data) {
    let d = data << 12;
    while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
      d ^= G18 << getBCHDigit(d) - getBCHDigit(G18);
    }
    return data << 12 | d;
  };
  _this.getPatternPosition = function(typeNumber) {
    return PATTERN_POSITION_TABLE[typeNumber - 1];
  };
  _this.getMaskFunction = function(maskPattern) {
    switch (maskPattern) {
      case QRMaskPattern.PATTERN000:
        return function(i2, j) {
          return (i2 + j) % 2 == 0;
        };
      case QRMaskPattern.PATTERN001:
        return function(i2, j) {
          return i2 % 2 == 0;
        };
      case QRMaskPattern.PATTERN010:
        return function(i2, j) {
          return j % 3 == 0;
        };
      case QRMaskPattern.PATTERN011:
        return function(i2, j) {
          return (i2 + j) % 3 == 0;
        };
      case QRMaskPattern.PATTERN100:
        return function(i2, j) {
          return (Math.floor(i2 / 2) + Math.floor(j / 3)) % 2 == 0;
        };
      case QRMaskPattern.PATTERN101:
        return function(i2, j) {
          return i2 * j % 2 + i2 * j % 3 == 0;
        };
      case QRMaskPattern.PATTERN110:
        return function(i2, j) {
          return (i2 * j % 2 + i2 * j % 3) % 2 == 0;
        };
      case QRMaskPattern.PATTERN111:
        return function(i2, j) {
          return (i2 * j % 3 + (i2 + j) % 2) % 2 == 0;
        };
      default:
        throw "bad maskPattern:" + maskPattern;
    }
  };
  _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
    let a = qrPolynomial([1], 0);
    for (let i2 = 0; i2 < errorCorrectLength; i2 += 1) {
      a = a.multiply(qrPolynomial([1, QRMath.gexp(i2)], 0));
    }
    return a;
  };
  _this.getLengthInBits = function(mode, type) {
    if (1 <= type && type < 10) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 10;
        case QRMode.MODE_ALPHA_NUM:
          return 9;
        case QRMode.MODE_8BIT_BYTE:
          return 8;
        case QRMode.MODE_KANJI:
          return 8;
        default:
          throw "mode:" + mode;
      }
    } else if (type < 27) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 12;
        case QRMode.MODE_ALPHA_NUM:
          return 11;
        case QRMode.MODE_8BIT_BYTE:
          return 16;
        case QRMode.MODE_KANJI:
          return 10;
        default:
          throw "mode:" + mode;
      }
    } else if (type < 41) {
      switch (mode) {
        case QRMode.MODE_NUMBER:
          return 14;
        case QRMode.MODE_ALPHA_NUM:
          return 13;
        case QRMode.MODE_8BIT_BYTE:
          return 16;
        case QRMode.MODE_KANJI:
          return 12;
        default:
          throw "mode:" + mode;
      }
    } else {
      throw "type:" + type;
    }
  };
  _this.getLostPoint = function(qrcode2) {
    const moduleCount = qrcode2.getModuleCount();
    let lostPoint = 0;
    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount; col += 1) {
        let sameCount = 0;
        const dark = qrcode2.isDark(row, col);
        for (let r = -1; r <= 1; r += 1) {
          if (row + r < 0 || moduleCount <= row + r) {
            continue;
          }
          for (let c = -1; c <= 1; c += 1) {
            if (col + c < 0 || moduleCount <= col + c) {
              continue;
            }
            if (r == 0 && c == 0) {
              continue;
            }
            if (dark == qrcode2.isDark(row + r, col + c)) {
              sameCount += 1;
            }
          }
        }
        if (sameCount > 5) {
          lostPoint += 3 + sameCount - 5;
        }
      }
    }
    ;
    for (let row = 0; row < moduleCount - 1; row += 1) {
      for (let col = 0; col < moduleCount - 1; col += 1) {
        let count = 0;
        if (qrcode2.isDark(row, col)) count += 1;
        if (qrcode2.isDark(row + 1, col)) count += 1;
        if (qrcode2.isDark(row, col + 1)) count += 1;
        if (qrcode2.isDark(row + 1, col + 1)) count += 1;
        if (count == 0 || count == 4) {
          lostPoint += 3;
        }
      }
    }
    for (let row = 0; row < moduleCount; row += 1) {
      for (let col = 0; col < moduleCount - 6; col += 1) {
        if (qrcode2.isDark(row, col) && !qrcode2.isDark(row, col + 1) && qrcode2.isDark(row, col + 2) && qrcode2.isDark(row, col + 3) && qrcode2.isDark(row, col + 4) && !qrcode2.isDark(row, col + 5) && qrcode2.isDark(row, col + 6)) {
          lostPoint += 40;
        }
      }
    }
    for (let col = 0; col < moduleCount; col += 1) {
      for (let row = 0; row < moduleCount - 6; row += 1) {
        if (qrcode2.isDark(row, col) && !qrcode2.isDark(row + 1, col) && qrcode2.isDark(row + 2, col) && qrcode2.isDark(row + 3, col) && qrcode2.isDark(row + 4, col) && !qrcode2.isDark(row + 5, col) && qrcode2.isDark(row + 6, col)) {
          lostPoint += 40;
        }
      }
    }
    let darkCount = 0;
    for (let col = 0; col < moduleCount; col += 1) {
      for (let row = 0; row < moduleCount; row += 1) {
        if (qrcode2.isDark(row, col)) {
          darkCount += 1;
        }
      }
    }
    const ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
    lostPoint += ratio * 10;
    return lostPoint;
  };
  return _this;
})();
var QRMath = (function() {
  const EXP_TABLE = new Array(256);
  const LOG_TABLE = new Array(256);
  for (let i2 = 0; i2 < 8; i2 += 1) {
    EXP_TABLE[i2] = 1 << i2;
  }
  for (let i2 = 8; i2 < 256; i2 += 1) {
    EXP_TABLE[i2] = EXP_TABLE[i2 - 4] ^ EXP_TABLE[i2 - 5] ^ EXP_TABLE[i2 - 6] ^ EXP_TABLE[i2 - 8];
  }
  for (let i2 = 0; i2 < 255; i2 += 1) {
    LOG_TABLE[EXP_TABLE[i2]] = i2;
  }
  const _this = {};
  _this.glog = function(n) {
    if (n < 1) {
      throw "glog(" + n + ")";
    }
    return LOG_TABLE[n];
  };
  _this.gexp = function(n) {
    while (n < 0) {
      n += 255;
    }
    while (n >= 256) {
      n -= 255;
    }
    return EXP_TABLE[n];
  };
  return _this;
})();
var qrPolynomial = function(num, shift) {
  if (typeof num.length == "undefined") {
    throw num.length + "/" + shift;
  }
  const _num = (function() {
    let offset = 0;
    while (offset < num.length && num[offset] == 0) {
      offset += 1;
    }
    const _num2 = new Array(num.length - offset + shift);
    for (let i2 = 0; i2 < num.length - offset; i2 += 1) {
      _num2[i2] = num[i2 + offset];
    }
    return _num2;
  })();
  const _this = {};
  _this.getAt = function(index) {
    return _num[index];
  };
  _this.getLength = function() {
    return _num.length;
  };
  _this.multiply = function(e) {
    const num2 = new Array(_this.getLength() + e.getLength() - 1);
    for (let i2 = 0; i2 < _this.getLength(); i2 += 1) {
      for (let j = 0; j < e.getLength(); j += 1) {
        num2[i2 + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i2)) + QRMath.glog(e.getAt(j)));
      }
    }
    return qrPolynomial(num2, 0);
  };
  _this.mod = function(e) {
    if (_this.getLength() - e.getLength() < 0) {
      return _this;
    }
    const ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e.getAt(0));
    const num2 = new Array(_this.getLength());
    for (let i2 = 0; i2 < _this.getLength(); i2 += 1) {
      num2[i2] = _this.getAt(i2);
    }
    for (let i2 = 0; i2 < e.getLength(); i2 += 1) {
      num2[i2] ^= QRMath.gexp(QRMath.glog(e.getAt(i2)) + ratio);
    }
    return qrPolynomial(num2, 0).mod(e);
  };
  return _this;
};
var QRRSBlock = (function() {
  const RS_BLOCK_TABLE = [
    // L
    // M
    // Q
    // H
    // 1
    [1, 26, 19],
    [1, 26, 16],
    [1, 26, 13],
    [1, 26, 9],
    // 2
    [1, 44, 34],
    [1, 44, 28],
    [1, 44, 22],
    [1, 44, 16],
    // 3
    [1, 70, 55],
    [1, 70, 44],
    [2, 35, 17],
    [2, 35, 13],
    // 4
    [1, 100, 80],
    [2, 50, 32],
    [2, 50, 24],
    [4, 25, 9],
    // 5
    [1, 134, 108],
    [2, 67, 43],
    [2, 33, 15, 2, 34, 16],
    [2, 33, 11, 2, 34, 12],
    // 6
    [2, 86, 68],
    [4, 43, 27],
    [4, 43, 19],
    [4, 43, 15],
    // 7
    [2, 98, 78],
    [4, 49, 31],
    [2, 32, 14, 4, 33, 15],
    [4, 39, 13, 1, 40, 14],
    // 8
    [2, 121, 97],
    [2, 60, 38, 2, 61, 39],
    [4, 40, 18, 2, 41, 19],
    [4, 40, 14, 2, 41, 15],
    // 9
    [2, 146, 116],
    [3, 58, 36, 2, 59, 37],
    [4, 36, 16, 4, 37, 17],
    [4, 36, 12, 4, 37, 13],
    // 10
    [2, 86, 68, 2, 87, 69],
    [4, 69, 43, 1, 70, 44],
    [6, 43, 19, 2, 44, 20],
    [6, 43, 15, 2, 44, 16],
    // 11
    [4, 101, 81],
    [1, 80, 50, 4, 81, 51],
    [4, 50, 22, 4, 51, 23],
    [3, 36, 12, 8, 37, 13],
    // 12
    [2, 116, 92, 2, 117, 93],
    [6, 58, 36, 2, 59, 37],
    [4, 46, 20, 6, 47, 21],
    [7, 42, 14, 4, 43, 15],
    // 13
    [4, 133, 107],
    [8, 59, 37, 1, 60, 38],
    [8, 44, 20, 4, 45, 21],
    [12, 33, 11, 4, 34, 12],
    // 14
    [3, 145, 115, 1, 146, 116],
    [4, 64, 40, 5, 65, 41],
    [11, 36, 16, 5, 37, 17],
    [11, 36, 12, 5, 37, 13],
    // 15
    [5, 109, 87, 1, 110, 88],
    [5, 65, 41, 5, 66, 42],
    [5, 54, 24, 7, 55, 25],
    [11, 36, 12, 7, 37, 13],
    // 16
    [5, 122, 98, 1, 123, 99],
    [7, 73, 45, 3, 74, 46],
    [15, 43, 19, 2, 44, 20],
    [3, 45, 15, 13, 46, 16],
    // 17
    [1, 135, 107, 5, 136, 108],
    [10, 74, 46, 1, 75, 47],
    [1, 50, 22, 15, 51, 23],
    [2, 42, 14, 17, 43, 15],
    // 18
    [5, 150, 120, 1, 151, 121],
    [9, 69, 43, 4, 70, 44],
    [17, 50, 22, 1, 51, 23],
    [2, 42, 14, 19, 43, 15],
    // 19
    [3, 141, 113, 4, 142, 114],
    [3, 70, 44, 11, 71, 45],
    [17, 47, 21, 4, 48, 22],
    [9, 39, 13, 16, 40, 14],
    // 20
    [3, 135, 107, 5, 136, 108],
    [3, 67, 41, 13, 68, 42],
    [15, 54, 24, 5, 55, 25],
    [15, 43, 15, 10, 44, 16],
    // 21
    [4, 144, 116, 4, 145, 117],
    [17, 68, 42],
    [17, 50, 22, 6, 51, 23],
    [19, 46, 16, 6, 47, 17],
    // 22
    [2, 139, 111, 7, 140, 112],
    [17, 74, 46],
    [7, 54, 24, 16, 55, 25],
    [34, 37, 13],
    // 23
    [4, 151, 121, 5, 152, 122],
    [4, 75, 47, 14, 76, 48],
    [11, 54, 24, 14, 55, 25],
    [16, 45, 15, 14, 46, 16],
    // 24
    [6, 147, 117, 4, 148, 118],
    [6, 73, 45, 14, 74, 46],
    [11, 54, 24, 16, 55, 25],
    [30, 46, 16, 2, 47, 17],
    // 25
    [8, 132, 106, 4, 133, 107],
    [8, 75, 47, 13, 76, 48],
    [7, 54, 24, 22, 55, 25],
    [22, 45, 15, 13, 46, 16],
    // 26
    [10, 142, 114, 2, 143, 115],
    [19, 74, 46, 4, 75, 47],
    [28, 50, 22, 6, 51, 23],
    [33, 46, 16, 4, 47, 17],
    // 27
    [8, 152, 122, 4, 153, 123],
    [22, 73, 45, 3, 74, 46],
    [8, 53, 23, 26, 54, 24],
    [12, 45, 15, 28, 46, 16],
    // 28
    [3, 147, 117, 10, 148, 118],
    [3, 73, 45, 23, 74, 46],
    [4, 54, 24, 31, 55, 25],
    [11, 45, 15, 31, 46, 16],
    // 29
    [7, 146, 116, 7, 147, 117],
    [21, 73, 45, 7, 74, 46],
    [1, 53, 23, 37, 54, 24],
    [19, 45, 15, 26, 46, 16],
    // 30
    [5, 145, 115, 10, 146, 116],
    [19, 75, 47, 10, 76, 48],
    [15, 54, 24, 25, 55, 25],
    [23, 45, 15, 25, 46, 16],
    // 31
    [13, 145, 115, 3, 146, 116],
    [2, 74, 46, 29, 75, 47],
    [42, 54, 24, 1, 55, 25],
    [23, 45, 15, 28, 46, 16],
    // 32
    [17, 145, 115],
    [10, 74, 46, 23, 75, 47],
    [10, 54, 24, 35, 55, 25],
    [19, 45, 15, 35, 46, 16],
    // 33
    [17, 145, 115, 1, 146, 116],
    [14, 74, 46, 21, 75, 47],
    [29, 54, 24, 19, 55, 25],
    [11, 45, 15, 46, 46, 16],
    // 34
    [13, 145, 115, 6, 146, 116],
    [14, 74, 46, 23, 75, 47],
    [44, 54, 24, 7, 55, 25],
    [59, 46, 16, 1, 47, 17],
    // 35
    [12, 151, 121, 7, 152, 122],
    [12, 75, 47, 26, 76, 48],
    [39, 54, 24, 14, 55, 25],
    [22, 45, 15, 41, 46, 16],
    // 36
    [6, 151, 121, 14, 152, 122],
    [6, 75, 47, 34, 76, 48],
    [46, 54, 24, 10, 55, 25],
    [2, 45, 15, 64, 46, 16],
    // 37
    [17, 152, 122, 4, 153, 123],
    [29, 74, 46, 14, 75, 47],
    [49, 54, 24, 10, 55, 25],
    [24, 45, 15, 46, 46, 16],
    // 38
    [4, 152, 122, 18, 153, 123],
    [13, 74, 46, 32, 75, 47],
    [48, 54, 24, 14, 55, 25],
    [42, 45, 15, 32, 46, 16],
    // 39
    [20, 147, 117, 4, 148, 118],
    [40, 75, 47, 7, 76, 48],
    [43, 54, 24, 22, 55, 25],
    [10, 45, 15, 67, 46, 16],
    // 40
    [19, 148, 118, 6, 149, 119],
    [18, 75, 47, 31, 76, 48],
    [34, 54, 24, 34, 55, 25],
    [20, 45, 15, 61, 46, 16]
  ];
  const qrRSBlock = function(totalCount, dataCount) {
    const _this2 = {};
    _this2.totalCount = totalCount;
    _this2.dataCount = dataCount;
    return _this2;
  };
  const _this = {};
  const getRsBlockTable = function(typeNumber, errorCorrectionLevel) {
    switch (errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H:
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default:
        return void 0;
    }
  };
  _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {
    const rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
    if (typeof rsBlock == "undefined") {
      throw "bad rs block @ typeNumber:" + typeNumber + "/errorCorrectionLevel:" + errorCorrectionLevel;
    }
    const length = rsBlock.length / 3;
    const list2 = [];
    for (let i2 = 0; i2 < length; i2 += 1) {
      const count = rsBlock[i2 * 3 + 0];
      const totalCount = rsBlock[i2 * 3 + 1];
      const dataCount = rsBlock[i2 * 3 + 2];
      for (let j = 0; j < count; j += 1) {
        list2.push(qrRSBlock(totalCount, dataCount));
      }
    }
    return list2;
  };
  return _this;
})();
var qrBitBuffer = function() {
  const _buffer = [];
  let _length = 0;
  const _this = {};
  _this.getBuffer = function() {
    return _buffer;
  };
  _this.getAt = function(index) {
    const bufIndex = Math.floor(index / 8);
    return (_buffer[bufIndex] >>> 7 - index % 8 & 1) == 1;
  };
  _this.put = function(num, length) {
    for (let i2 = 0; i2 < length; i2 += 1) {
      _this.putBit((num >>> length - i2 - 1 & 1) == 1);
    }
  };
  _this.getLengthInBits = function() {
    return _length;
  };
  _this.putBit = function(bit) {
    const bufIndex = Math.floor(_length / 8);
    if (_buffer.length <= bufIndex) {
      _buffer.push(0);
    }
    if (bit) {
      _buffer[bufIndex] |= 128 >>> _length % 8;
    }
    _length += 1;
  };
  return _this;
};
var qrNumber = function(data) {
  const _mode = QRMode.MODE_NUMBER;
  const _data = data;
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _data.length;
  };
  _this.write = function(buffer) {
    const data2 = _data;
    let i2 = 0;
    while (i2 + 2 < data2.length) {
      buffer.put(strToNum(data2.substring(i2, i2 + 3)), 10);
      i2 += 3;
    }
    if (i2 < data2.length) {
      if (data2.length - i2 == 1) {
        buffer.put(strToNum(data2.substring(i2, i2 + 1)), 4);
      } else if (data2.length - i2 == 2) {
        buffer.put(strToNum(data2.substring(i2, i2 + 2)), 7);
      }
    }
  };
  const strToNum = function(s) {
    let num = 0;
    for (let i2 = 0; i2 < s.length; i2 += 1) {
      num = num * 10 + chatToNum(s.charAt(i2));
    }
    return num;
  };
  const chatToNum = function(c) {
    if ("0" <= c && c <= "9") {
      return c.charCodeAt(0) - "0".charCodeAt(0);
    }
    throw "illegal char :" + c;
  };
  return _this;
};
var qrAlphaNum = function(data) {
  const _mode = QRMode.MODE_ALPHA_NUM;
  const _data = data;
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _data.length;
  };
  _this.write = function(buffer) {
    const s = _data;
    let i2 = 0;
    while (i2 + 1 < s.length) {
      buffer.put(
        getCode(s.charAt(i2)) * 45 + getCode(s.charAt(i2 + 1)),
        11
      );
      i2 += 2;
    }
    if (i2 < s.length) {
      buffer.put(getCode(s.charAt(i2)), 6);
    }
  };
  const getCode = function(c) {
    if ("0" <= c && c <= "9") {
      return c.charCodeAt(0) - "0".charCodeAt(0);
    } else if ("A" <= c && c <= "Z") {
      return c.charCodeAt(0) - "A".charCodeAt(0) + 10;
    } else {
      switch (c) {
        case " ":
          return 36;
        case "$":
          return 37;
        case "%":
          return 38;
        case "*":
          return 39;
        case "+":
          return 40;
        case "-":
          return 41;
        case ".":
          return 42;
        case "/":
          return 43;
        case ":":
          return 44;
        default:
          throw "illegal char :" + c;
      }
    }
  };
  return _this;
};
var qr8BitByte = function(data) {
  const _mode = QRMode.MODE_8BIT_BYTE;
  const _data = data;
  const _bytes = qrcode.stringToBytes(data);
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return _bytes.length;
  };
  _this.write = function(buffer) {
    for (let i2 = 0; i2 < _bytes.length; i2 += 1) {
      buffer.put(_bytes[i2], 8);
    }
  };
  return _this;
};
var qrKanji = function(data) {
  const _mode = QRMode.MODE_KANJI;
  const _data = data;
  const stringToBytes2 = qrcode.stringToBytes;
  !(function(c, code) {
    const test = stringToBytes2(c);
    if (test.length != 2 || (test[0] << 8 | test[1]) != code) {
      throw "sjis not supported.";
    }
  })("友", 38726);
  const _bytes = stringToBytes2(data);
  const _this = {};
  _this.getMode = function() {
    return _mode;
  };
  _this.getLength = function(buffer) {
    return ~~(_bytes.length / 2);
  };
  _this.write = function(buffer) {
    const data2 = _bytes;
    let i2 = 0;
    while (i2 + 1 < data2.length) {
      let c = (255 & data2[i2]) << 8 | 255 & data2[i2 + 1];
      if (33088 <= c && c <= 40956) {
        c -= 33088;
      } else if (57408 <= c && c <= 60351) {
        c -= 49472;
      } else {
        throw "illegal char at " + (i2 + 1) + "/" + c;
      }
      c = (c >>> 8 & 255) * 192 + (c & 255);
      buffer.put(c, 13);
      i2 += 2;
    }
    if (i2 < data2.length) {
      throw "illegal char at " + (i2 + 1);
    }
  };
  return _this;
};
var byteArrayOutputStream = function() {
  const _bytes = [];
  const _this = {};
  _this.writeByte = function(b) {
    _bytes.push(b & 255);
  };
  _this.writeShort = function(i2) {
    _this.writeByte(i2);
    _this.writeByte(i2 >>> 8);
  };
  _this.writeBytes = function(b, off, len) {
    off = off || 0;
    len = len || b.length;
    for (let i2 = 0; i2 < len; i2 += 1) {
      _this.writeByte(b[i2 + off]);
    }
  };
  _this.writeString = function(s) {
    for (let i2 = 0; i2 < s.length; i2 += 1) {
      _this.writeByte(s.charCodeAt(i2));
    }
  };
  _this.toByteArray = function() {
    return _bytes;
  };
  _this.toString = function() {
    let s = "";
    s += "[";
    for (let i2 = 0; i2 < _bytes.length; i2 += 1) {
      if (i2 > 0) {
        s += ",";
      }
      s += _bytes[i2];
    }
    s += "]";
    return s;
  };
  return _this;
};
var base64EncodeOutputStream = function() {
  let _buffer = 0;
  let _buflen = 0;
  let _length = 0;
  let _base64 = "";
  const _this = {};
  const writeEncoded = function(b) {
    _base64 += String.fromCharCode(encode(b & 63));
  };
  const encode = function(n) {
    if (n < 0) {
      throw "n:" + n;
    } else if (n < 26) {
      return 65 + n;
    } else if (n < 52) {
      return 97 + (n - 26);
    } else if (n < 62) {
      return 48 + (n - 52);
    } else if (n == 62) {
      return 43;
    } else if (n == 63) {
      return 47;
    } else {
      throw "n:" + n;
    }
  };
  _this.writeByte = function(n) {
    _buffer = _buffer << 8 | n & 255;
    _buflen += 8;
    _length += 1;
    while (_buflen >= 6) {
      writeEncoded(_buffer >>> _buflen - 6);
      _buflen -= 6;
    }
  };
  _this.flush = function() {
    if (_buflen > 0) {
      writeEncoded(_buffer << 6 - _buflen);
      _buffer = 0;
      _buflen = 0;
    }
    if (_length % 3 != 0) {
      const padlen = 3 - _length % 3;
      for (let i2 = 0; i2 < padlen; i2 += 1) {
        _base64 += "=";
      }
    }
  };
  _this.toString = function() {
    return _base64;
  };
  return _this;
};
var base64DecodeInputStream = function(str2) {
  const _str = str2;
  let _pos = 0;
  let _buffer = 0;
  let _buflen = 0;
  const _this = {};
  _this.read = function() {
    while (_buflen < 8) {
      if (_pos >= _str.length) {
        if (_buflen == 0) {
          return -1;
        }
        throw "unexpected end of file./" + _buflen;
      }
      const c = _str.charAt(_pos);
      _pos += 1;
      if (c == "=") {
        _buflen = 0;
        return -1;
      } else if (c.match(/^\s$/)) {
        continue;
      }
      _buffer = _buffer << 6 | decode2(c.charCodeAt(0));
      _buflen += 6;
    }
    const n = _buffer >>> _buflen - 8 & 255;
    _buflen -= 8;
    return n;
  };
  const decode2 = function(c) {
    if (65 <= c && c <= 90) {
      return c - 65;
    } else if (97 <= c && c <= 122) {
      return c - 97 + 26;
    } else if (48 <= c && c <= 57) {
      return c - 48 + 52;
    } else if (c == 43) {
      return 62;
    } else if (c == 47) {
      return 63;
    } else {
      throw "c:" + c;
    }
  };
  return _this;
};
var gifImage = function(width, height) {
  const _width = width;
  const _height = height;
  const _data = new Array(width * height);
  const _this = {};
  _this.setPixel = function(x2, y, pixel) {
    _data[y * _width + x2] = pixel;
  };
  _this.write = function(out) {
    out.writeString("GIF87a");
    out.writeShort(_width);
    out.writeShort(_height);
    out.writeByte(128);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(0);
    out.writeByte(255);
    out.writeByte(255);
    out.writeByte(255);
    out.writeString(",");
    out.writeShort(0);
    out.writeShort(0);
    out.writeShort(_width);
    out.writeShort(_height);
    out.writeByte(0);
    const lzwMinCodeSize = 2;
    const raster = getLZWRaster(lzwMinCodeSize);
    out.writeByte(lzwMinCodeSize);
    let offset = 0;
    while (raster.length - offset > 255) {
      out.writeByte(255);
      out.writeBytes(raster, offset, 255);
      offset += 255;
    }
    out.writeByte(raster.length - offset);
    out.writeBytes(raster, offset, raster.length - offset);
    out.writeByte(0);
    out.writeString(";");
  };
  const bitOutputStream = function(out) {
    const _out = out;
    let _bitLength = 0;
    let _bitBuffer = 0;
    const _this2 = {};
    _this2.write = function(data, length) {
      if (data >>> length != 0) {
        throw "length over";
      }
      while (_bitLength + length >= 8) {
        _out.writeByte(255 & (data << _bitLength | _bitBuffer));
        length -= 8 - _bitLength;
        data >>>= 8 - _bitLength;
        _bitBuffer = 0;
        _bitLength = 0;
      }
      _bitBuffer = data << _bitLength | _bitBuffer;
      _bitLength = _bitLength + length;
    };
    _this2.flush = function() {
      if (_bitLength > 0) {
        _out.writeByte(_bitBuffer);
      }
    };
    return _this2;
  };
  const getLZWRaster = function(lzwMinCodeSize) {
    const clearCode = 1 << lzwMinCodeSize;
    const endCode = (1 << lzwMinCodeSize) + 1;
    let bitLength = lzwMinCodeSize + 1;
    const table = lzwTable();
    for (let i2 = 0; i2 < clearCode; i2 += 1) {
      table.add(String.fromCharCode(i2));
    }
    table.add(String.fromCharCode(clearCode));
    table.add(String.fromCharCode(endCode));
    const byteOut = byteArrayOutputStream();
    const bitOut = bitOutputStream(byteOut);
    bitOut.write(clearCode, bitLength);
    let dataIndex = 0;
    let s = String.fromCharCode(_data[dataIndex]);
    dataIndex += 1;
    while (dataIndex < _data.length) {
      const c = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;
      if (table.contains(s + c)) {
        s = s + c;
      } else {
        bitOut.write(table.indexOf(s), bitLength);
        if (table.size() < 4095) {
          if (table.size() == 1 << bitLength) {
            bitLength += 1;
          }
          table.add(s + c);
        }
        s = c;
      }
    }
    bitOut.write(table.indexOf(s), bitLength);
    bitOut.write(endCode, bitLength);
    bitOut.flush();
    return byteOut.toByteArray();
  };
  const lzwTable = function() {
    const _map = {};
    let _size = 0;
    const _this2 = {};
    _this2.add = function(key2) {
      if (_this2.contains(key2)) {
        throw "dup key:" + key2;
      }
      _map[key2] = _size;
      _size += 1;
    };
    _this2.size = function() {
      return _size;
    };
    _this2.indexOf = function(key2) {
      return _map[key2];
    };
    _this2.contains = function(key2) {
      return typeof _map[key2] != "undefined";
    };
    return _this2;
  };
  return _this;
};
var createDataURL = function(width, height, getPixel) {
  const gif = gifImage(width, height);
  for (let y = 0; y < height; y += 1) {
    for (let x2 = 0; x2 < width; x2 += 1) {
      gif.setPixel(x2, y, getPixel(x2, y));
    }
  }
  const b = byteArrayOutputStream();
  gif.write(b);
  const base64 = base64EncodeOutputStream();
  const bytes = b.toByteArray();
  for (let i2 = 0; i2 < bytes.length; i2 += 1) {
    base64.writeByte(bytes[i2]);
  }
  base64.flush();
  return "data:image/gif;base64," + base64;
};
var qrcode_default = qrcode;
var stringToBytes = qrcode.stringToBytes;

// src/index.mjs
import { deflateSync } from "node:zlib";

// node_modules/fflate/esm/index.mjs
import { createRequire } from "module";
var require2 = createRequire("/");
var _a;
var Worker;
var isMarkedAsUntransferable;
try {
  _a = require2("worker_threads"), Worker = _a.Worker, isMarkedAsUntransferable = _a.isMarkedAsUntransferable;
} catch (e) {
}
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4,
  5,
  5,
  5,
  5,
  0,
  /* unused */
  0,
  0,
  /* impossible */
  0
]);
var fdeb = new u8([
  0,
  0,
  0,
  0,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
  12,
  12,
  13,
  13,
  /* unused */
  0,
  0
]);
var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
var freb = function(eb, start) {
  var b = new u16(31);
  for (var i2 = 0; i2 < 31; ++i2) {
    b[i2] = start += 1 << eb[i2 - 1];
  }
  var r = new i32(b[30]);
  for (var i2 = 1; i2 < 30; ++i2) {
    for (var j = b[i2]; j < b[i2 + 1]; ++j) {
      r[j] = j - b[i2] << 5 | i2;
    }
  }
  return { b, r };
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
var revfd = _b.r;
var rev = new u16(32768);
for (i = 0; i < 32768; ++i) {
  x = (i & 43690) >> 1 | (i & 21845) << 1;
  x = (x & 52428) >> 2 | (x & 13107) << 2;
  x = (x & 61680) >> 4 | (x & 3855) << 4;
  rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var x;
var i;
var hMap = (function(cd, mb, r) {
  var s = cd.length;
  var i2 = 0;
  var l = new u16(mb);
  for (; i2 < s; ++i2) {
    if (cd[i2])
      ++l[cd[i2] - 1];
  }
  var le = new u16(mb);
  for (i2 = 1; i2 < mb; ++i2) {
    le[i2] = le[i2 - 1] + l[i2 - 1] << 1;
  }
  var co;
  if (r) {
    co = new u16(1 << mb);
    var rvb = 15 - mb;
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        var sv = i2 << 4 | cd[i2];
        var r_1 = mb - cd[i2];
        var v = le[cd[i2] - 1]++ << r_1;
        for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
          co[rev[v] >> rvb] = sv;
        }
      }
    }
  } else {
    co = new u16(s);
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        co[i2] = rev[le[cd[i2] - 1]++] >> 15 - cd[i2];
      }
    }
  }
  return co;
});
var flt = new u8(288);
for (i = 0; i < 144; ++i)
  flt[i] = 8;
var i;
for (i = 144; i < 256; ++i)
  flt[i] = 9;
var i;
for (i = 256; i < 280; ++i)
  flt[i] = 7;
var i;
for (i = 280; i < 288; ++i)
  flt[i] = 8;
var i;
var fdt = new u8(32);
for (i = 0; i < 32; ++i)
  fdt[i] = 5;
var i;
var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
var max = function(a) {
  var m = a[0];
  for (var i2 = 1; i2 < a.length; ++i2) {
    if (a[i2] > m)
      m = a[i2];
  }
  return m;
};
var bits = function(d, p, m) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
};
var bits16 = function(d, p) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
};
var shft = function(p) {
  return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  return new u8(v.subarray(s, e));
};
var ec = [
  "unexpected EOF",
  "invalid block type",
  "invalid length/literal",
  "invalid distance",
  "stream finished",
  "no stream handler",
  ,
  // determined by compression function
  "no callback",
  "invalid UTF-8 data",
  "invalid extra field",
  "date not in range 1980-2099",
  "filename too long",
  "stream finishing",
  "invalid zip data",
  // determined by unknown compression method
  "comment too long"
];
var err = function(ind, msg, nt) {
  var e = new Error(msg || ec[ind]);
  e.code = ind;
  if (Error.captureStackTrace)
    Error.captureStackTrace(e, err);
  if (!nt)
    throw e;
  return e;
};
var inflt = function(dat, st, buf, dict) {
  var sl = dat.length, dl = dict ? dict.length : 0, tbts = sl * 8;
  var noBuf = !buf, fst = st.i;
  var resize = noBuf || fst != 2;
  var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
  if (!sl || final && !lm)
    return noBuf ? new u8(0) : buf.subarray(0, st.b || 0);
  if (noBuf)
    buf = new u8(sl * 3);
  var cbuf = function(l2) {
    var bl = buf.length;
    if (l2 > bl) {
      var nbuf = new u8(Math.max(bl * 2, l2));
      nbuf.set(buf);
      buf = nbuf;
    }
  };
  do {
    if (!lm) {
      final = bits(dat, pos, 1);
      var type = bits(dat, pos + 1, 3);
      pos += 3;
      if (!type) {
        var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
        if (t > sl) {
          if (fst)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + l);
        buf.set(dat.subarray(s, Math.min(t, s + buf.length - bt)), bt);
        st.b = bt += l, st.p = pos = t * 8, st.f = final;
        continue;
      } else if (type == 1)
        lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
      else if (type == 2) {
        var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
        var tl = hLit + bits(dat, pos + 5, 31) + 1;
        pos += 14;
        var ldt = new u8(tl);
        var clt = new u8(19);
        for (var i2 = 0; i2 < hcLen; ++i2) {
          clt[clim[i2]] = bits(dat, pos + i2 * 3, 7);
        }
        pos += hcLen * 3;
        var clb = max(clt), clbmsk = (1 << clb) - 1;
        var clm = hMap(clt, clb, 1);
        for (var i2 = 0; i2 < tl; ) {
          var r = clm[bits(dat, pos, clbmsk)];
          pos += r & 15;
          var s = r >> 4;
          if (s < 16) {
            ldt[i2++] = s;
          } else {
            var c = 0, n = 0;
            if (s == 16)
              n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i2 - 1];
            else if (s == 17)
              n = 3 + bits(dat, pos, 7), pos += 3;
            else if (s == 18)
              n = 11 + bits(dat, pos, 127), pos += 7;
            while (n--)
              ldt[i2++] = c;
          }
        }
        var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
        lbt = max(lt);
        dbt = max(dt);
        lm = hMap(lt, lbt, 1);
        dm = hMap(dt, dbt, 1);
      } else
        err(1);
      if (pos > tbts) {
        if (fst)
          err(0);
        break;
      }
    }
    if (resize)
      cbuf(bt + 131072);
    var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
    var lpos = pos;
    for (; ; lpos = pos) {
      var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
      pos += c & 15;
      if (pos > tbts) {
        if (fst)
          err(0);
        break;
      }
      if (!c)
        err(2);
      if (sym < 256)
        buf[bt++] = sym;
      else if (sym == 256) {
        lpos = pos, lm = null;
        break;
      } else {
        var add = sym - 254;
        if (sym > 264) {
          var i2 = sym - 257, b = fleb[i2];
          add = bits(dat, pos, (1 << b) - 1) + fl[i2];
          pos += b;
        }
        var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
        if (!d)
          err(3);
        pos += d & 15;
        var dt = fd[dsym];
        if (dsym > 3) {
          var b = fdeb[dsym];
          dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
        }
        if (pos > tbts) {
          if (fst)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + 131072);
        var end = bt + add;
        if (bt < dt) {
          var shift = dl - dt, dend = Math.min(dt, end);
          if (shift + bt < 0)
            err(3);
          for (; bt < dend; ++bt)
            buf[bt] = dict[shift + bt];
        }
        for (; bt < end; ++bt)
          buf[bt] = buf[bt - dt];
      }
    }
    st.l = lm, st.p = lpos, st.b = bt, st.f = final;
    if (lm)
      final = 1, st.m = lbt, st.d = dm, st.n = dbt;
  } while (!final && (resize || bt < buf.length));
  return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
};
var et = /* @__PURE__ */ new u8(0);
var b2 = function(d, b) {
  return d[b] | d[b + 1] << 8;
};
var b4 = function(d, b) {
  return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
};
var b8 = function(d, b) {
  return b4(d, b) + b4(d, b + 4) * 4294967296;
};
function inflateSync(data, opts) {
  return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
}
var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
var tds = 0;
try {
  td.decode(et, { stream: true });
  tds = 1;
} catch (e) {
}
var dutf8 = function(d) {
  for (var r = "", i2 = 0; ; ) {
    var c = d[i2++];
    var eb = (c > 127) + (c > 223) + (c > 239);
    if (i2 + eb > d.length)
      return { s: r, r: slc(d, i2 - 1) };
    if (!eb)
      r += String.fromCharCode(c);
    else if (eb == 3) {
      c = ((c & 15) << 18 | (d[i2++] & 63) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
    } else if (eb & 1)
      r += String.fromCharCode((c & 31) << 6 | d[i2++] & 63);
    else
      r += String.fromCharCode((c & 15) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63);
  }
};
function strFromU8(dat, latin1) {
  if (latin1) {
    var r = "";
    for (var i2 = 0; i2 < dat.length; i2 += 16384)
      r += String.fromCharCode.apply(null, dat.subarray(i2, i2 + 16384));
    return r;
  } else if (td) {
    return td.decode(dat);
  } else {
    var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
    if (r.length)
      err(8);
    return s;
  }
}
var slzh = function(d, b) {
  return b + 30 + b2(d, b + 26) + b2(d, b + 28);
};
var dzs = function(d, u, c) {
  return u ? strFromU8(d) : c ? c(d) : strFromU8(d, true);
};
var rzd = function(e) {
  return new Date((e >> 25) + 1980, (e >> 21 & 15) - 1, e >> 16 & 31, e >> 11 & 31, e >> 5 & 63, (e & 31) << 1);
};
var zh = function(d, b, c) {
  var fnl = b2(d, b + 28), efl = b2(d, b + 30), fn = dzs(d.subarray(b + 46, b + 46 + fnl), b2(d, b + 8) & 2048, c), es = b + 46 + fnl;
  var _a2 = z64hs(d, es, efl, b4(d, b + 20), b4(d, b + 24), b4(d, b + 42)), sc = _a2[0], su = _a2[1], off = _a2[2];
  return [b2(d, b + 10), rzd(b4(d, b + 12)), sc, su, fn, es + efl + b2(d, b + 32), b4(d, b + 38), off];
};
var z64hs = function(d, b, l, sc, su, off) {
  var nsc = sc == 4294967295, nsu = su == 4294967295, noff = off == 4294967295, e = b + l;
  var nf = nsc + nsu + noff;
  if (nf) {
    for (; b + 4 < e; b += 4 + b2(d, b + 2)) {
      if (b2(d, b) == 1) {
        return [
          nsc ? b8(d, b + 4 + 8 * nsu) : sc,
          nsu ? b8(d, b + 4) : su,
          noff ? b8(d, b + 4 + 8 * (nsu + nsc)) : off,
          1
        ];
      }
    }
  }
  return [sc, su, off, 0];
};
function unzipSync(data, opts) {
  var files = /* @__PURE__ */ Object.create(null);
  var l = data.length;
  var e = l - 22;
  for (; b4(data, e) != 101010256; --e) {
    if (e < 0 || l - e > 65558)
      err(13);
  }
  ;
  var c = b2(data, e + 8);
  var o = b4(data, e + 16);
  if (b4(data, e - 20) == 117853008) {
    var ze = b8(data, e - 12);
    if (b4(data, ze) == 101075792) {
      c = b4(data, ze + 32);
      o = b8(data, ze + 48);
    }
  }
  if (!c)
    return files;
  var fltr = opts && opts.filter;
  var fnd = opts && opts.filenameDecoder;
  for (var i2 = 0; i2 < c; ++i2) {
    var _a2 = zh(data, o, fnd), c_1 = _a2[0], mtm = _a2[1], sc = _a2[2], su = _a2[3], fn = _a2[4], no = _a2[5], ea = _a2[6], off = _a2[7], b = slzh(data, off);
    o = no;
    if (o > l || b + sc > l || c_1 == 8 && su > sc * 1032)
      err(13);
    if (!fltr || fltr({
      name: fn,
      compression: c_1,
      mtime: mtm,
      attrs: ea,
      size: sc,
      originalSize: su
    })) {
      if (!c_1)
        files[fn] = slc(data, b, b + sc);
      else if (c_1 == 8)
        files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
      else
        err(14, "unknown compression type " + c_1);
    }
  }
  return files;
}

// src/core.mjs
function parseAmount(s) {
  const t = String(s ?? "").replace(/[€\s\u00a0']|EUR/gi, "");
  if (!/^\d[\d.,]*$/.test(t)) return null;
  const dot = t.lastIndexOf("."), comma = t.lastIndexOf(","), dec = Math.max(dot, comma);
  let whole = t, rest = "";
  if (dec >= 0) {
    const after = t.slice(dec + 1), both = dot >= 0 && comma >= 0;
    if (after.length <= 2 || both && after.length !== 3) {
      whole = t.slice(0, dec);
      rest = after;
    }
    if (rest.length > 2) return null;
  }
  const groups = whole.split(/[.,]/);
  if (groups.length > 1 && !(groups[0].length >= 1 && groups[0].length <= 3 && groups.slice(1).every((g) => g.length === 3))) return null;
  const cent2 = Number(groups.join("") || "0") * 100 + Number((rest + "00").slice(0, 2));
  return Number.isSafeInteger(cent2) && cent2 >= 1 && cent2 <= 99999999999 ? cent2 : null;
}
var signed = (s) => {
  const t = String(s ?? "").trim();
  if (t.length > 40) return null;
  const neg = /^[-−(]|-$/.test(t);
  const c = parseAmount(t.replace(/^[+\-−(]+|[)\-]+$/g, ""));
  return c === null ? null : neg ? -c : c;
};
var cleanIban = (s) => String(s ?? "").replace(/[\s.-]/g, "").toUpperCase();
var prettyIban = (s) => cleanIban(s).replace(/(.{4})(?=.)/g, "$1 ");
var mod97 = (s) => {
  let r = 0;
  for (const c of s) {
    const v = parseInt(c, 36);
    r = (v > 9 ? r * 100 + v : r * 10 + v) % 97;
  }
  return r;
};
var SEPA = { AD: 24, AL: 28, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FR: 27, GB: 22, GI: 23, GR: 27, HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MD: 24, ME: 22, MK: 19, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, RS: 22, SE: 24, SI: 19, SK: 24, SM: 27, VA: 22 };
function checkIban(s) {
  const i2 = cleanIban(s);
  if (!i2) return "empty";
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(i2)) return "format";
  const len = SEPA[i2.slice(0, 2)];
  if (!len) return "country";
  if (i2.length !== len) return "length";
  return mod97(i2.slice(4) + i2.slice(0, 4)) === 1 ? "ok" : "checksum";
}
function makeRf(core) {
  const k = String(core).toUpperCase();
  return `RF${String(98 - mod97(k + "RF00")).padStart(2, "0")}${k}`;
}
function validRf(ref) {
  const r = String(ref ?? "").replace(/[\s.-]/g, "").toUpperCase();
  return /^RF\d{2}[0-9A-Z]{1,21}$/.test(r) && mod97(r.slice(4) + r.slice(0, 4)) === 1;
}
var prettyRf = (r) => r.replace(/(.{4})(?=.)/g, "$1 ");
function randomRf(random = globalThis.crypto) {
  return makeRf([...random.getRandomValues(new Uint8Array(12))].map((x2) => x2 % 10).join(""));
}
function findRf(text2) {
  const out = [];
  for (const m of String(text2 ?? "").toUpperCase().matchAll(/R\s?F((?:[ .\-/]?\d){14})(?!\d)/g)) {
    const r = "RF" + m[1].replace(/\D/g, "");
    if (validRf(r) && !out.includes(r)) out.push(r);
  }
  return out;
}
var WEIGHT = [1, 2, 4, 8, 5, 10, 9, 7, 3, 6];
var mod11 = (s) => [...s].reverse().reduce((a, c, i2) => a + Number(c) * WEIGHT[i2], 0) % 11 === 0;
function czAccount(iban) {
  const m = /^CZ\d{2}(\d{4})(\d{6})(\d{10})$/.exec(cleanIban(iban));
  if (!m) return null;
  const pre = m[2].replace(/^0+/, ""), nr = m[3].replace(/^0+/, "");
  return { text: `${pre && pre + "-"}${nr || "0"}/${m[1]}`, bank: m[1], ok: mod11(m[2]) && mod11(m[3]) && (nr.match(/[1-9]/g) || []).length >= 2 };
}
function czIban(text2) {
  const m = /^(?:(\d{1,6})\s*-\s*)?(\d{2,10})\s*\/\s*(?!0000)(\d{4})$/.exec(String(text2 ?? "").replace(/[\u2010-\u2015]/g, "-").replace(/(?<=\d) (?=\d)/g, "").trim());
  if (!m) return "";
  const b = m[3] + (m[1] || "").padStart(6, "0") + m[2].padStart(10, "0"), iban = `CZ${String(98 - mod97(b + "CZ00")).padStart(2, "0")}${b}`;
  return czAccount(iban).ok ? iban : "";
}
var clip = (s, n) => String(s ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, n);
var NOT_EEA = /* @__PURE__ */ new Set(["AD", "AL", "CH", "GB", "GI", "MC", "MD", "ME", "MK", "RS", "SM", "VA"]);
var needsBic = (iban) => NOT_EEA.has(cleanIban(iban).slice(0, 2));
var isBic = (s) => /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(s);
function epc(b) {
  const lines = ["BCD", "002", "1", "SCT", b.bic || "", b.name, b.iban, b.cent ? `EUR${Math.floor(b.cent / 100)}.${String(b.cent % 100).padStart(2, "0")}` : "", "", "", b.ref || ""];
  while (lines.at(-1) === "") lines.pop();
  const p = lines.join("\n");
  if (new TextEncoder().encode(p).length > 331) throw new Error("too_long");
  return p;
}
function parseEpc(payload) {
  const r = String(payload ?? "").replace(/\r\n?/g, "\n").split("\n").map((x2) => x2.trim());
  if (r[0] !== "BCD" || r[3] !== "SCT") return null;
  const m = /^EUR(\d+(?:\.\d{1,2})?)$/.exec(r[7] || "");
  return { name: r[5] || "", iban: cleanIban(r[6]), ...r[4] && { bic: r[4] }, cent: m ? Math.round(Number(m[1]) * 100) : null, ref: r[9] || r[10] || "" };
}
var isLandQr = (s) => /^\s*(?:SPC[^\S\r\n]*[\r\n]\s*\d{4}\s*[\r\n]|S[PC]D\*\d+\.\d+\*)/i.test(String(s ?? ""));
function isoDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) || (() => {
    const k = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(String(s).trim());
    return k && [0, k[3], k[2].padStart(2, "0"), k[1].padStart(2, "0")];
  })();
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? `${m[1]}-${m[2]}-${m[3]}` : "";
}
function bankDate(s) {
  const t = String(s ?? "").trim().split(/[ T]/)[0];
  const k = /^(\d{4})(\d{2})(\d{2})$/.exec(t), j = /^(\d{1,2}[./-]\d{1,2}[./-])(\d{2})$/.exec(t);
  return isoDate(k ? `${k[1]}-${k[2]}-${k[3]}` : j ? `${j[1]}20${j[2]}` : t) || t;
}
function parseCsv(text2, sep) {
  const t = String(text2).replace(/^\ufeff/, "");
  if (!sep) {
    const head = t.split(/\r?\n/, 1)[0];
    sep = [";", ",", "	"].map((s) => [head.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1];
  }
  let line = 1;
  const row = () => Object.defineProperty([], "line", { value: line, writable: true }), rows = [row()];
  let cell2 = "", q = false;
  for (let i2 = 0; i2 < t.length; i2++) {
    const c = t[i2];
    if (c === "\n") line++;
    if (q) {
      if (c === '"') {
        if (t[i2 + 1] === '"') {
          cell2 += '"';
          i2++;
        } else q = false;
      } else cell2 += c;
    } else if (c === '"' && !cell2) q = true;
    else if (c === sep) {
      rows.at(-1).push(cell2);
      cell2 = "";
    } else if (c === "\n" && !cell2.trim() && !rows.at(-1).length) {
      cell2 = "";
      rows.at(-1).line = line;
    } else if (c === "\n") {
      rows.at(-1).push(cell2.replace(/\r$/, ""));
      cell2 = "";
      if (rows.push(row()) > 1e6) throw new Error("rows");
    } else cell2 += c;
  }
  rows.at(-1).push(cell2.replace(/\r$/, ""));
  return rows.filter((r) => r.some((x2) => x2.trim()));
}
var NUMBER = /^[+\-−(]?\s?(?:(?:€|EUR)\s?)?\d[\d.,'\s]*[)-]?(\s?EUR|\s?€)?$/;
var OUT = /^(af|afschrijving(en)?|debet|debit|d|s|soll|dbit|out|lastschrift)$/i;
function heading(rows, at) {
  const head = rows[at].map((k) => k.trim().toLowerCase()), find = (re) => head.findIndex((k) => re.test(k)), all = (re) => head.flatMap((k, i2) => re.test(k) ? [i2] : []);
  if (head.length < 2 || head.length > 200) return null;
  let amount2 = find(/^(bedrag|amount|betrag|transactiebedrag|montant|importe|importo|umsatz(?!typ|art|anz))/);
  const cz2 = head.some((k) => /^(částka|castka|objem|zaúčtovan|proti[úu][čc]|m[ěe]na( [úu][čc]tu)?$|číslo (proti)?účtu|cislo (proti)?uctu|kód banky|kod banky|datum (proveden|zaúčtov|zauctov|splatnosti))/.test(k));
  if (amount2 < 0 && cz2) amount2 = [/^zaúčtovaná částka/, /^částka v měně účtu/, /^(částka|castka|objem)(?!.*(poplat|původn|puvodn))/].map(find).find((i2) => i2 >= 0) ?? -1;
  const wise = { from: find(/^source amount/), to: find(/^target amount/), fee: find(/^source fee amount/), fromCcy: find(/^source currency/), toCcy: find(/^target currency/) }, both = amount2 < 0 && wise.from >= 0 && wise.to >= 0;
  if (both) amount2 = wise.from;
  if (amount2 < 0) amount2 = find(/^(gross|brutto|bruto)$/);
  if (amount2 < 0) amount2 = find(/bedrag|amount|betrag/);
  const c = {
    amount: amount2,
    credit: find(/^(credit|crédit|haben|gutschrift|bijschrijving|paid in|money in)\b(?!.*debit)/),
    debit: find(/^(debit|débit|debet|soll|belastung|lastschrift|afschrijving|paid out|money out)\b(?!.*credit)/),
    dir: find(/af ?\/? ?bij|debit ?\/? ?credit|credit ?\/? ?deb[ie]t|soll ?\/ ?haben|^dc$|direction/),
    date: [/^datum (zaúčtov|zauctov)/, /^datum proveden/, /^(completed date|date completed|finished on|booking date|buchungstag|buchungsdatum|datum|date)/, /datum|date|buchung(stag)?$/].map(find).find((i2) => i2 >= 0) ?? -1,
    state: find(/^(status|state|info)$/),
    ...both && { wise },
    fee: both ? wise.fee : head.includes("balance") ? find(/^fee$/) : -1,
    net: find(/^(net|netto)$/),
    memo: find(/^balance impact$/),
    balance: find(/^(saldo na |running balance$|balance$)/),
    cz: cz2,
    account: find(/^(auftragskonto|iban\/bban|rekening|rekeningnummer|account|account name|číslo účtu|cislo uctu)$/),
    iban: find(/^(tegenrekening|partner iban|counterparty$|payee account number|account number|kontonummer|beneficiary iban|protiúčet|protiucet|číslo protiúčtu|číslo účtu protistrany|iban$)/),
    code: find(/^(kód banky|kod banky protiuctu)$/),
    names: all(/^(naam \/ omschrijving|naam tegenpartij|naam|name|partner name|counterparty name|payer( name)?|payee( name)?|merchant|beg[uü]n?e?stigter|beguenstigter|auftraggeber|empf[aä]e?nger|zahlungspflichtig|zahlungsempf|source name|target name|název protiúčtu|nazev protiuctu|název protistrany)/),
    texts: all(/^(mededelingen|omschrijving(-\d)?|description|verwendungszweck|payment reference|reference|betalingskenmerk|invoice number|remittance|note|zpráva|zpráva pro příjemce|popis pro prijemce|variabilní symbol)$/).concat(cz2 ? all(/^vs$/) : []),
    ccy: head.flatMap((k, i2) => /^(currency|valuta|valutacode|munt|muntsoort|devise|devies|w.{1,2}hrung|m[ěe]na( [úu][čc]tu)?)$/.test(k) ? [i2] : [])
  };
  const cols = c.amount >= 0 ? [c.amount] : c.credit >= 0 ? [c.credit, c.debit].filter((i2) => i2 >= 0) : [];
  c.head = head;
  return cols.length && rows.slice(at + 1, at + 6).some((r) => cols.some((i2) => NUMBER.test((r[i2] || "").trim()))) ? c : null;
}
function headless(rows) {
  const r = rows[0], cents2 = (s) => Math.round(Number(String(s).replace(/\.(?=\d{3}\b)/g, "").replace(",", ".")) * 100);
  if (r.length >= 7 && /^(debet|credit)$/i.test(r[3]) && NUMBER.test(r[2])) return { amount: 2, dir: 3, date: 0, account: 1, names: [4], iban: 5, texts: [7] };
  if (r.length >= 17 && /^[A-Z]{3}$/.test(r[7]) && /^[A-Z]{3}$/.test(r[9]) && NUMBER.test(r[10])) return { amount: 10, date: 0, ccy: [9], account: 1, iban: 2, names: [3], texts: [17] };
  if (r.length >= 8 && /^[A-Z]{3}$/.test(r[1]) && /^\d{8}$/.test(r[2]) && cents2(r[4]) - cents2(r[3]) === cents2(r[6])) return { amount: 6, date: 2, ccy: [1], account: 0, balance: 4, texts: [7], skip: [3, 5] };
  return null;
}
var UNIT = /\b(aed|aud|bgn|brl|cad|chf|cny|czk|dkk|eur|gbp|hkd|huf|ils|inr|isk|jpy|nok|nzd|pln|ron|sek|sgd|thb|try|usd|zar)\b/i;
var crowns = (s) => s.replace(new RegExp("\\bkč(?!\\p{L})", "giu"), "CZK").replace(/€/g, " EUR ");
var unitOf = (c, above) => (UNIT.exec(crowns(`${c.head?.[c.amount] || ""} ${c.head?.[c.credit] || ""}`)) || UNIT.exec(above.map((r) => /(?:w.{1,2}hrung|currency|munt|muntsoort|devises?|m[eě]na(?: [úu][čc]tu)?)\W{1,4}([a-z]{3})\b/i.exec(crowns(r.join(" ")))?.[1]).find(Boolean) || ""))?.[1].toUpperCase() || (c.cz ? "CZK" : "EUR");
var NOT_BOOKED = /vorgemerkt|pending|revert|declin|failed|cancel|refunded|denied|expired|on hold|geweigerd|geannuleerd|refus|storniert/i;
var other = (nr, bank, cz2, ccy) => {
  const x2 = cz2 && bank && nr && !nr.includes("/") ? `${nr}/${bank}` : nr;
  return cz2 && ccy === "CZK" && czIban(x2) || (cz2 && /^\d[\d -]*(\/\d{4})?$/.test(x2) ? x2 : cleanIban(nr));
};
function csvTable(text2) {
  let best = null;
  const start = text2.length > 2e5 ? text2.slice(0, 2e5) : text2;
  for (const sep of [";", ",", "	"]) {
    const rows2 = parseCsv(start, sep);
    for (let i2 = 0; i2 < Math.min(rows2.length, 40); i2++) {
      const c2 = heading(rows2, i2);
      if (c2) {
        if (!best || rows2[i2].length > best.width) best = { c: c2, sep, from: i2 + 1, width: rows2[i2].length };
        break;
      }
    }
    if (!best && rows2.length) {
      const c2 = headless(rows2);
      if (c2) best = { c: c2, sep, from: 0, width: 0 };
    }
  }
  if (!best) throw new Error("columns");
  const { c } = best, every2 = parseCsv(text2, best.sep), rows = every2.slice(best.from), unit = c.ccy?.length && !c.cz ? "EUR" : unitOf(c, every2.slice(0, best.from)), cell2 = (r, i2) => i2 >= 0 ? (r[i2] || "").trim() : "", at = (r, i2) => cell2(r, i2 ?? -1), money = (s) => /^[+-]?0+([.,]0+)?$/.test(s) ? 0 : signed(s);
  const slash = rows.map((r) => /^(\d{1,2})\/(\d{1,2})\/\d{4}/.exec(at(r, c.date))).filter(Boolean), us = slash.some((m) => +m[2] > 12) && !slash.some((m) => +m[1] > 12);
  const skip = /* @__PURE__ */ new Set([c.amount, c.credit, c.debit, c.balance, c.fee, c.net, c.date, c.account, ...c.skip || [], ...(c.head || []).flatMap((k, i2) => /datum|\bdate\b|buchungstag|valuta|wertstellung|(created|finished) on$|amount|betrag|bedrag|částka|castka|objem|poplat|saldo|balance/.test(k) && !/ref|kenmerk|betreff|n[ru]m|number|omschr|descr|invoice|factuur|rechnung/.test(k) ? [i2] : [])]);
  const out = [], unread = [], names = c.names || [], own = (k, re) => re.test(c.head?.[k] || "");
  rows.forEach((r, k) => {
    let cent2 = c.amount >= 0 ? money(cell2(r, c.amount)) : null, own3 = (c.ccy || []).map((i2) => crowns(cell2(r, i2)).trim().toUpperCase()).filter((x2) => /^[A-Z]{3}$/.test(x2)), ccy = own3.find((x2) => x2 !== "EUR") || own3[0] || (c.cz && /€|EUR/i.test(cell2(r, c.amount)) ? "EUR" : unit), fee = 0;
    if (c.amount < 0) {
      const plus = signed(cell2(r, c.credit)), min = signed(cell2(r, c.debit));
      cent2 = plus ? Math.abs(plus) : min ? -Math.abs(min) : [c.credit, c.debit].some((i2) => money(cell2(r, i2)) === 0) ? 0 : null;
    }
    if (cent2 !== null && OUT.test(at(r, c.dir))) cent2 = -Math.abs(cent2);
    if (c.wise) {
      const inn = /^in$/i.test(at(r, c.dir));
      const own2 = cell2(r, inn ? c.wise.toCcy : c.wise.fromCcy).toUpperCase();
      ccy = !own2 ? "EUR" : /^[A-Z]{3}$/.test(own2) ? own2 : "XXX";
      if (inn) cent2 = money(cell2(r, c.wise.to));
      fee = inn ? 0 : -Math.abs(money(at(r, c.fee)) || 0);
    } else if (c.net >= 0 && cent2 !== null) {
      const n = money(cell2(r, c.net));
      fee = n === null ? 0 : n - cent2;
    } else if (at(r, c.fee)) fee = -(money(at(r, c.fee)) || 0);
    const date = bankDate(us ? at(r, c.date).replace(/^(\d{1,2})\/(\d{1,2})\//, "$2/$1/") : at(r, c.date));
    if (cent2 === null) {
      if (isoDate(date)) unread.push(r.line);
      return;
    }
    const status = NOT_BOOKED.test(at(r, c.state)) || c.wise && /neutral/i.test(at(r, c.dir)) || /memo/i.test(at(r, c.memo)) ? "pending" : "";
    const side = names.filter((i2) => own(i2, cent2 < 0 ? /payee|target|empf|beg/ : /payer|source|auftrag|pflichtig/)), name = [...side, ...names.filter((i2) => !own(i2, cent2 < 0 ? /payer|source|pflichtig/ : /payee|target|zahlungsempf/))].map((i2) => cell2(r, i2)).find(Boolean) || "";
    const texts = (c.texts || []).map((i2) => cell2(r, i2)).filter(Boolean), row = { nr: k + 1, line: r.line, date, value: date, cent: cent2, ccy, name, iban: other(at(r, c.iban), at(r, c.code), c.cz, ccy), text: tidy([...new Set(texts)].join(" ")), ref: "", account: at(r, c.account), status, balance: money(at(r, c.balance)), all: r.filter((_, i2) => !skip.has(i2)).join(" ").replace(/\s+/g, " ").trim() };
    if (fee && !status) row.fee = fee;
    out.push(row);
    if (row.fee) out.push({ ...row, cent: fee, name: "", iban: "", text: `Fee ${row.text || row.name}`.trim(), all: "", balance: null, fee: 0, isFee: true });
  });
  return { rows: out, unread, named: !!(names.length && c.texts?.length), balances: c.balance >= 0 };
}
var euros = (rows) => rows.filter((r) => r.cent && !r.status && r.ccy === "EUR").map((r) => ({ cent: r.cent, text: r.all || r.text, date: r.date }));
var ent = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
var tidy = (s) => ent(s).replace(/\s+/g, " ").trim();
var first = (x2, re) => {
  const m = re.exec(x2);
  return m ? tidy(m[1]) : "";
};
var every = (x2, re) => [...x2.matchAll(re)].map((m) => tidy(m[1])).filter(Boolean);
var blocks = (x2, tag) => {
  const out = [], a = `<${tag}>`, b = `</${tag}>`;
  for (let i2 = x2.indexOf(a), j; i2 >= 0 && (j = x2.indexOf(b, i2)) >= 0; i2 = x2.indexOf(a, j)) out.push({ body: x2.slice(i2 + a.length, j), index: i2 });
  return out;
};
var part = (x2, tag) => {
  const a = x2.indexOf(`<${tag}>`), b = a < 0 ? -1 : x2.indexOf(`</${tag}>`, a);
  return b < 0 ? "" : x2.slice(a + tag.length + 2, b);
};
var liner = (t) => {
  const at = [];
  for (let i2 = t.indexOf("\n"); i2 >= 0; i2 = t.indexOf("\n", i2 + 1)) at.push(i2);
  return (pos) => {
    let a = 0, b = at.length;
    while (a < b) {
      const m = a + b >> 1;
      if (at[m] < pos) a = m + 1;
      else b = m;
    }
    return a + 1;
  };
};
function camtRows(xml) {
  const raw = String(xml);
  if (!/<(?:\w+:)?BkToCstmr/.test(raw) || raw.lastIndexOf("<!--") > raw.lastIndexOf("-->")) throw new Error("camt");
  const x2 = raw.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, "")).replace(/<(\/?)[A-Za-z0-9_]+:/g, "<$1").replace(/\bCcy\s*=\s*["']([A-Z]{3})["']/g, 'Ccy="$1"');
  if (!/<BkToCstmr(Stmt|AcctRpt|DbtCdtNtfctn)(V\d\d)?>/.test(x2)) throw new Error("camt");
  const rows = [], accounts = /* @__PURE__ */ new Set(), statements = [], unread = [], line = liner(x2);
  let nr = 0, exact = true;
  const LEVEL = ["Stmt", "Rpt", "Ntfctn"];
  for (const { body: st, index: at, tag } of LEVEL.flatMap((tag2) => blocks(x2, tag2).map((b) => ({ ...b, tag: tag2 }))).sort((a, b) => a.index - b.index)) {
    const base = at + tag.length + 2;
    let sum = 0, first1 = "", last1 = "";
    const acc = part(st.split("<Ntry>")[0], "Acct"), account = first(acc, /<IBAN>([^<]+)</) || first(acc, /<Othr>\s*<Id>([^<]+)</);
    if (account) accounts.add(account);
    const saldo = (...codes) => {
      for (const code of codes) for (const { body: b } of blocks(st, "Bal")) {
        const m = first(part(b, "Tp"), /<Cd>\s*([A-Z]{4})\s*</) === code && /<Amt Ccy="([A-Z]{3})">\s*([\d.]+)\s*</.exec(b);
        if (m) return { cent: Math.round(Number(m[2]) * 100) * (/<CdtDbtInd>\s*DBIT/.test(b) ? -1 : 1), ccy: m[1], date: first(part(b, "Dt") || b, /([\d-]{10})/) };
      }
      return null;
    };
    for (const { body: n, index } of blocks(st, "Ntry")) {
      nr++;
      const head = n.split("<NtryDtls>")[0], date = (t) => first(part(head, t), /<(?:Dt|DtTm)>\s*([\d-]{10})/);
      const reversal = /<RvslInd>\s*(true|1)\s*</.test(head), open2 = /PDNG|INFO|FUTR/.test(part(head, "Sts")), parts2 = blocks(n, "TxDtls").map((b) => b.body);
      const money = (s) => {
        const m = /<Amt Ccy="([A-Z]{3})">\s*([\d.]+)\s*</.exec(s);
        return m && { ccy: m[1], cent: Math.round(Number(m[2]) * 100) };
      };
      const whole = money(head);
      if (!whole) {
        unread.push(line(base + index));
        continue;
      }
      if (/<Amt Ccy="[A-Z]{3}">\s*\d+\.\d\d\d*[1-9]/.test(head)) exact = false;
      const booked = date("BookgDt") || date("ValDt");
      if (!open2) sum += /<CdtDbtInd>\s*DBIT/.test(head) ? -whole.cent : whole.cent;
      if (booked) {
        if (!first1 || booked < first1) first1 = booked;
        if (booked > last1) last1 = booked;
      }
      const bank = first(head, /<AcctSvcrRef>([^<]+)</) || first(head, /<NtryRef>([^<]+)</), empty = /<(TxDtls|NtryDtls)\s*(\/>|>\s*<\/\1>)/.test(n);
      const each = parts2.map(money), split = parts2.length > 1 && each.every((b) => b && b.ccy === whole.ccy) && each.reduce((a, b) => a + b.cent, 0) === whole.cent;
      (split ? parts2 : [parts2.length === 1 ? parts2[0] : n]).forEach((d, i2) => {
        const out = /<CdtDbtInd>\s*DBIT/.test(head), b = split ? each[i2] : whole, other2 = part(d, out ? "Cdtr" : "Dbtr");
        const text2 = [...every(d, /<Ustrd>([^<]*)</g), ...blocks(d, "CdtrRefInf").map((b3) => first(b3.body, /<Ref>([^<]*)</)).filter(Boolean)];
        rows.push({
          nr,
          line: line(base + index),
          bank: bank && bank + (split ? "#" + i2 : ""),
          empty,
          date: date("BookgDt"),
          value: date("ValDt"),
          cent: out ? -b.cent : b.cent,
          ccy: b.ccy,
          name: first(other2, /<Nm>([^<]+)</),
          iban: first(part(d, out ? "CdtrAcct" : "DbtrAcct"), /<IBAN>([^<]+)</),
          text: text2.join(" ") || first(n, /<AddtlNtryInf>([^<]*)</),
          ref: every(d, /<EndToEndId>([^<]*)</g).filter((r) => r !== "NOTPROVIDED").join(" "),
          account,
          status: reversal ? "reversal" : open2 ? "pending" : ""
        });
      });
    }
    const open = saldo("OPBD", "PRCD"), close = saldo("CLBD");
    statements.push({ account, ccy: (open || close)?.ccy || first(acc, /<Ccy>([A-Z]{3})</), open: open?.cent ?? null, close: close?.cent ?? null, sum: exact ? sum : null, from: first1 || open?.date || "", to: last1 || close?.date || "", end: close?.date || last1 });
  }
  return { rows, accounts: [...accounts], statements, unread, version: (/camt\.05[234]\.001\.\d\d/.exec(xml) || [`camt.05${{ S: 3, A: 2, D: 4 }[/<BkToCstmr([SAD])/.exec(x2)[1]]}`])[0], cut: !/<\/Document>\s*$/.test(x2) || [...LEVEL, "Ntry"].some((t) => x2.lastIndexOf(`<${t}>`) > x2.lastIndexOf(`</${t}>`)) };
}
function mt940Rows(text2) {
  const t = String(text2).replace(/\r\n?/g, "\n");
  if (!/^:?[ \t]*:61:/m.test(t) && !/^:6[02][FM]:/m.test(t)) throw new Error("mt940");
  const rows = [], accounts = /* @__PURE__ */ new Set(), statements = [], unread = [], line = liner(t);
  let account = "", ccy = "EUR", row = null, nr = 0, now = null;
  const saldo = (s) => {
    const m = /^([CD])(\d{2})(\d{2})(\d{2})([A-Z]{3})(\d+)(?:,(\d*))?/.exec(s.trim());
    return m && { cent: (+m[6] * 100 + +((m[7] || "") + "00").slice(0, 2)) * (m[1] === "D" ? -1 : 1), ccy: m[5], date: `20${m[2]}-${m[3]}-${m[4]}` };
  };
  for (const { 1: tag, 2: raw, index } of t.matchAll(/^:(\d{2}[A-Z]?):([\s\S]*?)(?=\n:\d{2}[A-Z]?:|\n-\}?|(?![\s\S]))/gm)) {
    if (tag === "25") {
      const line2 = raw.split("\n")[0].trim(), i2 = (/[A-Z]{2}\d{2}[A-Z0-9]{11,30}/.exec(line2) || [""])[0].slice(0, SEPA[(/[A-Z]{2}(?=\d{2}[A-Z0-9]{11})/.exec(line2) || [])[0]] || 34);
      account = i2 || line2.replace(/\s?[A-Z]{3}$/, "");
      accounts.add(account);
      row = null;
    } else if (/^60[FM]$/.test(tag)) {
      const b = saldo(raw);
      ccy = b?.ccy || ccy;
      row = null;
      now = { account, ccy, open: b?.cent ?? null, close: null, sum: 0, from: "", to: "", end: "" };
      statements.push(now);
    } else if (/^62[FM]$/.test(tag)) {
      const b = saldo(raw);
      if (now && b) {
        now.close = b.cent;
        now.end = b.date;
        now.from ||= b.date;
        now.to ||= b.date;
      }
      row = null;
    } else if (tag === "61") {
      const m = /^(\d{2})(\d{2})(\d{2})(?:(\d{4})| {4})?(R?[CD])[A-Z]?(\d[\d ]*(?:,\d*)?)\s?[A-Z](?:[A-Z0-9]{2,3}| {3})([^\n]*)/.exec(raw.trim());
      nr++;
      if (!m) {
        row = null;
        unread.push(line(index));
        continue;
      }
      const value = `20${m[1]}-${m[2]}-${m[3]}`, plus = m[5] === "C" || m[5] === "RD", [heel, dec = ""] = m[6].replace(/ /g, "").split(",");
      let year = 2e3 + +m[1];
      if (m[4]) {
        const diff = +m[4].slice(0, 2) - +m[2];
        year += diff > 6 ? -1 : diff < -6 ? 1 : 0;
      }
      const cent2 = +heel * 100 + +(dec + "00").slice(0, 2);
      row = { nr, line: line(index), bank: (m[7].split("//")[1] || "").trim(), date: m[4] ? `${year}-${m[4].slice(0, 2)}-${m[4].slice(2)}` : value, value, cent: plus ? cent2 : -cent2, ccy, name: "", iban: "", text: "", ref: m[7].split("//")[0].trim().replace(/^(NONREF|EREF\+?|PREF|MARF|KREF\+?)$/i, ""), account, status: m[5][0] === "R" ? "reversal" : "" };
      rows.push(row);
      if (now) {
        now.sum += row.cent;
        if (!now.from || row.date < now.from) now.from = row.date;
        if (row.date > now.to) now.to = row.date;
      }
    } else if (tag === "86" && row) {
      Object.assign(row, mt86(raw, row.ref));
      row = null;
    }
  }
  return {
    rows,
    accounts: [...accounts],
    statements,
    unread,
    version: statements.length ? "MT940" : "MT942",
    /* an interim report has no opening balance */
    cut: statements.length > 0 && now.close === null
  };
}
var ibanIn = (s) => (s.toUpperCase().match(/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g) || []).find((i2) => checkIban(i2) === "ok") || "";
function mt86(raw, ref) {
  let flat = raw.replace(/\n/g, "");
  if (/^\d{3}.*>2\d/.test(flat)) flat = flat.replace(/>(\d\d)/g, "?$1");
  if (/\?[23]\d/.test(flat)) {
    const f = Object.fromEntries(flat.split("?").slice(1).map((s) => [s.slice(0, 2), s.slice(2)])), join3 = (a, b) => Array.from({ length: b - a + 1 }, (_, i2) => f[a + i2] || "").join("");
    const text2 = join3(20, 29) + join3(60, 63), sub = (k) => (new RegExp(`${k}\\+(.*?)(?=(?:EREF|KREF|MREF|CRED|DEBT|SVWZ|ABWA|IBAN|BIC)\\+|$)`).exec(text2) || [])[1];
    return { name: tidy((f[32] || "") + (f[33] || "")), iban: ibanIn(f[31] || "") || ibanIn(text2), text: tidy(sub("SVWZ") ?? text2), ref: tidy(sub("EREF") || ref).replace(/^NOTPROVIDED$/i, "") };
  }
  if (/\/(NAME|REMI|IBAN|EREF|CNTP)\//.test(flat)) {
    const sub = (k) => (new RegExp(`/${k}/(.*?)(?=/(?:TRTP|TYPE|RTYP|CNTP|NAME|REMI|IBAN|BIC|EREF|MARF|CSID|ORDP|BENM|ID|ISDT|TRCD|PURP|ADDR|SVCL|SWOC|SWOD|ULTD|ULTC|ULTB|CRDTRREFTP|CRDTRREF|OCMT|PREF|KREF)/|$)`).exec(flat) || [])[1]?.replace(/(?<!\/)\/+$/, "") || "";
    const cntp = sub("CNTP").split("/");
    return { name: tidy(sub("NAME") || cntp[2] || ""), iban: ibanIn(sub("IBAN") || cntp[0]) || ibanIn(flat), text: tidy(sub("REMI").replace(/^(USTD|STRD)\/\/|^STRD\/CUR\//, "")) || tidy(flat), ref: tidy(sub("EREF") || ref).replace(/^NOTPROVIDED$/i, "") };
  }
  return { iban: ibanIn(flat), text: tidy(raw.replace(/\n/g, " ")) };
}
var GPC_ORDER = [15, 13, 14, 11, 6, 7, 8, 9, 10, 12, 0, 1, 2, 3, 4, 5];
var unmix = (t) => {
  const s = [];
  GPC_ORDER.forEach((p, i2) => {
    s[p] = t[i2];
  });
  return s.join("");
};
var GPC_CCY = Object.fromEntries("036AUD 124CAD 156CNY 203CZK 208DKK 344HKD 348HUF 356INR 376ILS 392JPY 398KZT 554NZD 578NOK 643RUB 702SGD 710ZAR 752SEK 756CHF 764THB 784AED 826GBP 840USD 941RSD 946RON 949TRY 975BGN 978EUR 980UAH 985PLN".split(" ").map((x2) => ["0" + x2.slice(0, 3), x2.slice(3)]));
var gpcCcy = (kind) => {
  const k = kind.slice(1).trim().padStart(4, "0");
  return GPC_CCY[k] || (/^0\d*[1-9]\d*$/.test(k) || /^2\d{3}$/.test(k) ? "XXX" : "CZK");
};
function gpcRows(text2) {
  const lines = String(text2).split(/\r\n|\n|\r/).map((l, i2) => ({ t: l, line: i2 + 1, k: l.slice(0, 3) }));
  if (!lines.some(({ t }) => /^074[\d ]{16}.{20}\d{6}[\d ]{14}[+\- 0]/.test(t))) throw new Error("gpc");
  const at = (l, a, b) => l.t.slice(a - 1, b), num = (x2) => x2.trim().replace(/ /g, "0").padStart(16, "0"), day2 = (x2) => {
    const m = /^(\d{2})(\d{2})(\d{2})$/.exec(x2);
    return m && isoDate(`${m[1]}.${m[2]}.20${m[3]}`) || "";
  };
  const money = (x2) => /^ *\d+ *$/.test(x2) ? Number(x2) : null, real = (x2) => (x2.slice(6).match(/[1-9]/g) || []).length > 1 && mod11(x2.slice(0, 6)) && mod11(x2.slice(6)), heads = lines.filter((l) => l.k === "074"), own = heads.map((l) => num(at(l, 4, 19)));
  const vote = (l) => l.reduce((n, x2) => n + real(unmix(x2)) - real(x2), 0), zeros = (x2) => x2.search(/[1-9]|$/), start = (l, x2) => {
    const m = /^(CZ\d\d)(\d{4})$/.exec(at(l, 115, 122));
    return m && czIban(`${x2.slice(0, 6)}-${x2.slice(6)}/${m[2]}`).startsWith(m[1]) ? 1 : 0;
  };
  const mixed = (heads.reduce((n, l, i2) => n + start(l, unmix(own[i2])) - start(l, own[i2]), 0) || vote(own) || vote(lines.filter((l) => l.k === "075").map((l) => num(at(l, 20, 35)))) || own.reduce((n, x2) => n + (real(x2) && real(unmix(x2)) ? zeros(unmix(x2)) - zeros(x2) : 0), 0)) > 0, plain = (x2) => mixed ? unmix(num(x2)) : num(x2);
  const short = (x2) => [x2.slice(0, 6).replace(/^0+/, ""), x2.slice(6).replace(/^0+/, "")].filter(Boolean).join("-");
  const rows = [], statements = [], unread = [];
  let now = null, row = null, nr = 0;
  const tail = lines.findLast((l) => l.t.trim()), short0 = tail.k === "074" && tail.t.length < 75 || tail.k === "075" && tail.t.length < 122 ? tail : null;
  for (const l of lines) {
    if (l.k === "074") {
      const n = plain(at(l, 4, 19)), land = /^CZ\d{2}(\d{4})$/.exec(at(l, 115, 122)), sign2 = (p) => at(l, p, p) === "-" ? -1 : 1, saldo = (a) => {
        const c = money(at(l, a, a + 13));
        return c === null ? null : c * sign2(a + 14) || 0;
      };
      now = { account: land && czIban(`${n.slice(0, 6)}-${n.slice(6)}/${land[1]}`) || short(n), ccy: "", open: saldo(46), close: saldo(61), sum: 0, by: {}, from: "", to: "", end: day2(at(l, 109, 114)) };
      statements.push(now);
      row = null;
    } else if (l.k === "075") {
      nr++;
      row = null;
      const cent2 = money(at(l, 49, 60)), code = at(l, 61, 61);
      if (!now || cent2 === null || !/[1-5]/.test(code) || l === short0) {
        unread.push(l.line);
        continue;
      }
      const kind = at(l, 118, 122), other2 = plain(at(l, 20, 35)), bank = at(l, 74, 77), sym = (a, b) => at(l, a, b).trim().replace(/^0+/, ""), value = day2(at(l, 92, 97)), ks = sym(78, 81), ss = sym(82, 91);
      row = { nr, line: l.line, st: now, code, bank: at(l, 36, 48).trim(), date: day2(at(l, 123, 128)) || value || now.end, value, cent: cent2, ccy: gpcCcy(kind), name: tidy(at(l, 98, 117)), iban: /[1-9]/.test(other2) ? /[1-9]/.test(bank) && czIban(`${other2.slice(0, 6)}-${other2.slice(6)}/${bank}`) || short(other2) + (/[1-9]/.test(bank) ? `/${bank}` : "") : "", words: [], ref: sym(62, 71), symbols: [ks && `KS ${at(l, 78, 81)}`, ss && `SS ${ss}`], account: now.account, status: /[345]/.test(code) ? "reversal" : "" };
      if (now.ccy && now.ccy !== row.ccy) now.mixed = true;
      now.ccy = row.ccy;
      now.by[code] = (now.by[code] || 0) + cent2;
      rows.push(row);
    } else if (row && /^07[689]$/.test(l.k)) row.words.push(...(l.k === "076" ? [l.t.slice(35)] : [at(l, 4, 38), at(l, 39, 73), l.t.slice(73)]).map((w) => w.trim()));
  }
  const codes = new Set(rows.map((r) => r.code)), usual = { 1: -1, 2: 1, 3: 1, 4: 1, 5: -1 }, sporitelna = { ...usual, 4: -1 };
  const fits = (d) => statements.filter((s) => s.open !== null && s.open + Object.entries(s.by).reduce((n, [c, cent2]) => n + cent2 * d[c], 0) === s.close).length;
  const sign = codes.has("3") ? sporitelna : codes.has("5") || !codes.has("4") || fits(usual) >= fits(sporitelna) ? usual : sporitelna;
  for (const r of rows) {
    const s = r.st, words = r.words.filter(Boolean).join(" ");
    r.cent *= sign[r.code];
    s.sum += r.cent;
    if (!s.from || r.date < s.from) s.from = r.date;
    if (r.date > s.to) s.to = r.date;
    r.iban ||= ibanIn(words);
    r.text = tidy([words, r.ref && `VS ${r.ref}`, ...r.symbols].filter(Boolean).join(" ")) || r.name;
    for (const k of ["st", "code", "words", "symbols"]) delete r[k];
  }
  for (const s of statements) {
    if (s.mixed) s.open = s.close = null;
    s.ccy ||= "CZK";
    delete s.by;
    delete s.mixed;
    s.end ||= s.to;
    s.from ||= s.end;
    s.to ||= s.end;
  }
  return { rows, accounts: [...new Set(statements.map((s) => s.account))], statements, unread, version: "GPC", cut: !!short0 };
}
var CZECH = /(?<=^|[;,\t"])\s*(?:m[ěe]na( [úu][čc]tu)?|[čc][áa]stka[^;,\t"]*|objem|proti[úu][čc]et|(č[íi]slo|n[áa]zev) (proti)?[úu]čtu|popis|zpr[áa]va[^;,\t"]*|k[óo]d banky|pozn[áa]mka|datum (proveden|zaúčtov|splatnosti)[^;,\t"]*|vs|variabiln[íi] symbol)\s*(?=[;,\t"]|$)/gi;
function decode(bytes) {
  if (typeof bytes === "string") return bytes;
  if (bytes[0] === 255 && bytes[1] === 254 || bytes[0] === 254 && bytes[1] === 255) return new TextDecoder(bytes[0] === 255 ? "utf-16le" : "utf-16be").decode(bytes);
  const own = /encoding=["']([\w-]+)/i.exec(new TextDecoder("latin1").decode(bytes.subarray(0, 120)));
  if (own) try {
    return new TextDecoder(own[1]).decode(bytes);
  } catch {
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
  }
  const t = new TextDecoder("windows-1250").decode(bytes.subarray(0, 5e3)), czech = /^\s*(UHL1|074[\d ]{16}.{20}\d{6}[\d ]{14}[+\- 0])/.test(t) || t.split(/[\r\n]+/).slice(0, 40).some((l) => (l.match(CZECH) || []).length > 1);
  return new TextDecoder(czech ? "windows-1250" : "windows-1252").decode(bytes);
}
var received = (rows) => rows.filter((r) => r.cent > 0 && r.ccy === "EUR" && !r.status).map((r) => ({ cent: r.cent, text: [r.name, r.iban, r.text, r.ref].filter(Boolean).join(" "), date: r.date || r.value }));
var READERS = [["camt", camtRows], ["mt940", mt940Rows], ["gpc", gpcRows]];
function statementRows(input) {
  const text2 = decode(input);
  for (const [format, read2] of READERS) {
    try {
      return { format, ...read2(text2) };
    } catch {
    }
  }
  throw new Error("format");
}
function readBankFile(input) {
  const text2 = decode(input);
  try {
    const { format, rows: rows2 } = statementRows(text2);
    return { format, count: rows2.length, credits: received(rows2) };
  } catch {
  }
  const { rows } = csvTable(text2);
  return { format: "csv", count: rows.filter((r) => r.cent && !r.status).length, credits: euros(rows).filter((r) => r.cent > 0) };
}
var OTHER = /(?<!\d)(?:(?:19|20)\d\d([-./ ])(?:0?[1-9]|1[0-2])\1(?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|[12]\d|3[01])([-./ ])(?:0?[1-9]|[12]\d|3[01])\2(?:(?:19|20)\d\d|\d\d)|\d\d?:\d\d(?::\d\d)?)(?!\d)|(?<!\d)(?<!\d[-.,/])(?:\d{1,3}(?:[.,]\d{3})+|\d{1,7})[.,]\d\d(?!\d)(?![.,]\d)/g;
function named(own, ref, l) {
  const o = l.other ??= [...l.text.matchAll(OTHER)].map((m) => [m.index, m.index + m[0].length]), at = new RegExp(own.source, "g");
  let k = 0;
  for (let m; m = at.exec(l.text); at.lastIndex = m.index + 1) {
    const from = m.index, to = from + m[0].length;
    while (k < o.length && o[k][1] <= from) k++;
    let n = k;
    while (n < o.length && o[n][0] < to && o[n][0] >= from && o[n][1] <= to && (o[n][1] - o[n][0] < to - from || m[0] === ref)) n++;
    if (n === o.length || o[n][0] >= to) return true;
  }
  return false;
}
function match(open, credits) {
  const flat = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, ""), names = /* @__PURE__ */ new Map(), out = [], rest = [], look = credits.map((c) => ({ c, text: String(c.text).toUpperCase(), rfs: findRf(c.text), flat: flat(c.text) }));
  const found = open.map((b) => {
    const rf = validRf(b.ref) ? flat(b.ref) : "", key2 = flat(b.ref ?? "");
    const own = !rf && key2.length >= 5 && new RegExp((/^\d/.test(key2) ? "(?<!\\d)" : "") + [...key2].join("[^A-Z0-9]*") + (/\d$/.test(key2) ? "(?!\\d)" : ""));
    const asIs = String(b.ref ?? "").trim().toUpperCase(), hits = look.filter((l) => rf ? l.rfs.includes(rf) || l.flat.includes(rf) : own && l.flat.includes(key2) && named(own, asIs, l)).map((l) => l.c);
    for (const c of hits) names.has(c) ? names.get(c).push(b) : names.set(c, [b]);
    return { b, hits };
  });
  const sum = (l) => l.reduce((a, c) => a + c.cent, 0), mine = new Map(found.map((f) => [f.b, f])), done = /* @__PURE__ */ new Set();
  for (const f of found) {
    if (!f.hits.length) {
      rest.push(f.b);
      continue;
    }
    if (done.has(f.b)) continue;
    const group = /* @__PURE__ */ new Set([f.b]), money = /* @__PURE__ */ new Set();
    for (const b of group) for (const c of mine.get(b).hits) if (!money.has(c)) {
      money.add(c);
      names.get(c).forEach((o) => group.add(o));
    }
    const all = sum([...money]) === sum([...group]);
    for (const b of group) {
      const { hits } = mine.get(b), alone = sum(hits.filter((c) => names.get(c).length === 1)), shared = group.size > 1, paid = shared ? all || alone === b.cent : alone === b.cent;
      done.add(b);
      out.push({ id: b.id, status: paid ? "paid" : "check", got: shared && paid ? b.cent : sum(hits), date: hits.at(-1).date, text: hits.at(-1).text, ...shared && !paid && { shared } });
    }
  }
  for (const b of rest) {
    const same = credits.filter((c) => c.cent === b.cent && !names.has(c));
    if (same.length) out.push({ id: b.id, status: "maybe", got: b.cent, date: same.length === 1 ? same[0].date : "", text: same.length === 1 ? same[0].text : "" });
  }
  const at = new Map(open.map((b, i2) => [b.id, i2]));
  return out.sort((x2, y) => at.get(x2.id) - at.get(y.id));
}

// src/banklijst.mjs
var CZ = `0100|Komerční banka, a.s.|KOMBCZPP
0300|Československá obchodní banka, a. s.|CEKOCZPP
0600|MONETA Money Bank, a.s.|AGBACZPP
0710|ČESKÁ NÁRODNÍ BANKA|CNBACZPP
0800|Česká spořitelna, a.s.|GIBACZPX
2010|Fio banka, a.s.|FIOBCZPP
2060|Citfin, spořitelní družstvo|CITFCZPP
2070|TRINITY BANK a.s.|MPUBCZPP
2100|ČSOB Hypoteční banka, a.s.|
2200|Peněžní dům, spořitelní družstvo|
2220|Artesa, spořitelní družstvo|ARTTCZPP
2250|Banka CREDITAS a.s.|CTASCZ22
2600|Citibank Europe plc, organizační složka|CITICZPX
2700|UniCredit Bank Czech Republic and Slovakia, a.s.|BACXCZPP
3030|Air Bank a.s.|AIRACZPP
3060|PKO BP S.A., Czech Branch|BPKOCZPP
3500|ING Bank N.V.|INGBCZPP
4300|Národní rozvojová banka, a.s.|NROZCZPP
5500|Raiffeisenbank a.s.|RZBCCZPP
5800|J&T BANKA, a.s.|JTBPCZPP
6000|PPF banka a.s.|PMBPCZPP
6200|COMMERZBANK Aktiengesellschaft, pobočka Praha|COBACZPX
6210|mBank S.A., organizační složka|BREXCZPP
6300|BNP Paribas S.A., pobočka Česká republika|GEBACZPP
6363|Partners Banka, a.s.|PTBNCZPP
6600|Banking Circle S.A., Czech Republic|
6700|Všeobecná úverová banka a.s., pobočka Praha|SUBACZPP
6800|Sberbank CZ, a.s. v likvidaci|VBOECZ2X
7101|Penta Bank, a. s., pobočka Česká republika|PNTBCZPP
7910|Deutsche Bank Aktiengesellschaft Filiale Prag, organizační složka|DEUTCZPX
7950|Raiffeisen stavební spořitelna a.s.|
7960|ČSOB Stavební spořitelna, a.s.|
7970|MONETA Stavební Spořitelna, a.s.|
7990|Modrá pyramida stavební spořitelna, a.s.|
8030|Volksbank Raiffeisenbank Nordoberpfalz eG pobočka Cheb|GENOCZ21
8040|Oberbank AG pobočka Česká republika|OBKLCZ2X
8060|Stavební spořitelna České spořitelny, a.s.|
8090|Česká exportní banka, a.s.|CZEECZPP
8150|HSBC Continental Europe, Czech Republic|MIDLCZPP
8198|FAS finance company s.r.o.|FFCSCZP1
8220|Payment execution s.r.o.|PAERCZP1
8250|Bank of China (CEE) Ltd. Prague Branch|BKCHCZPP
8255|Bank of Communications Co., Ltd., Prague Branch odštěpný závod|COMMCZPP
8265|Industrial and Commercial Bank of China Limited, Prague Branch, odštěpný závod|ICBKCZPP
8500|Multitude Bank p.l.c.|
8610|Devizová burza a.s.|
8620|Comgate a.s.|
8660|PAYMONT, UAB|`;
var CH = `SNBZCHZZ|Schweizerische Nationalbank|2s 32 37
SNBZCHZZDX2|Schweizerische Nationalbank Transit wCBDC|rz
UBSWCHZH86N|UBS Switzerland AG|5m
UBSWCHZH93A|UBS Switzerland AG|5n
UBSWCHZH70E|UBS Switzerland AG|5o
UBSWCHZH80V|UBS Switzerland AG|5q
UBSWCHZH81M|UBS Switzerland AG|5r
UBSWCHZH70A|UBS Switzerland AG|5s
UBSWCHZH72D|UBS Switzerland AG|5t
UBSWCHZH52A|UBS Switzerland AG|5u
UBSWCHZH31A|UBS Switzerland AG|5v
UBSWCHZH94N|UBS Switzerland AG|5x
UBSWCHZH88A|UBS Switzerland AG|5y
UBSWCHZH12C|UBS Switzerland AG|5z
UBSWCHZH88B|UBS Switzerland AG|60
UBSWCHZH82P|UBS Switzerland AG|61
UBSWCHZH85B|UBS Switzerland AG|63
UBSWCHZH94P|UBS Switzerland AG|64
UBSWCHZH75A|UBS Switzerland AG|65
UBSWCHZH83B|UBS Switzerland AG|66
UBSWCHZH89D|UBS Switzerland AG|67
UBSWCHZH80G|UBS Switzerland AG|69
UBSWCHZH29A|UBS Switzerland AG|6a
UBSWCHZH36A|UBS Switzerland AG|6b
UBSWCHZH12T|UBS Switzerland AG|6c
UBSWCHZH80A|UBS Switzerland AG|6e 7j 7y 8a n5h ndw nx4 ol6 oll 3qb 3r6 4jd 1sou
UBSWCHZH50A|UBS Switzerland AG|6f
UBSWCHZH54A|UBS Switzerland AG|6g
UBSWCHZH40A|UBS Switzerland AG|6h
UBSWCHZH65A|UBS Switzerland AG|6i
UBSWCHZH30A|UBS Switzerland AG|6j
UBSWCHZH68B|UBS Switzerland AG|6k
UBSWCHZH87C|UBS Switzerland AG|6m
UBSWCHZH85A|UBS Switzerland AG|6n
UBSWCHZH12A|UBS Switzerland AG|6o
UBSWCHZH38A|UBS Switzerland AG|6p
UBSWCHZH23A|UBS Switzerland AG|6q
UBSWCHZH10A|UBS Switzerland AG|6r
UBSWCHZH96C|UBS Switzerland AG|6s
UBSWCHZH44A|UBS Switzerland AG|6t
UBSWCHZH66A|UBS Switzerland AG|6u
UBSWCHZH69A|UBS Switzerland AG|6v
UBSWCHZH60A|UBS Switzerland AG|6w
UBSWCHZH18D|UBS Switzerland AG|6x
UBSWCHZH86M|UBS Switzerland AG|6y
UBSWCHZH80H|UBS Switzerland AG|6z
UBSWCHZH94A|UBS Switzerland AG|70
UBSWCHZH86P|UBS Switzerland AG|71
UBSWCHZH90A|UBS Switzerland AG|72
UBSWCHZH18A|UBS Switzerland AG|73
UBSWCHZH95A|UBS Switzerland AG|74
UBSWCHZH84A|UBS Switzerland AG|75
UBSWCHZH56B|UBS Switzerland AG|76
UBSWCHZH87B|UBS Switzerland AG|77
UBSWCHZH17A|UBS Switzerland AG|78
UBSWCHZH46A|UBS Switzerland AG|79
UBSWCHZH45A|UBS Switzerland AG|7a
UBSWCHZH39A|UBS Switzerland AG|7b
UBSWCHZH19B|UBS Switzerland AG|7c
UBSWCHZH19E|UBS Switzerland AG|7d
UBSWCHZH16C|UBS Switzerland AG|7e
UBSWCHZH80K|UBS Switzerland AG|7f
UBSWCHZH39L|UBS Switzerland AG|7g
UBSWCHZH80M|UBS Switzerland AG|7h
UBSWCHZH80N|UBS Switzerland AG|7i
UBSWCHZH25A|UBS Switzerland AG|7k
UBSWCHZH63A|UBS Switzerland AG|7l
UBSWCHZH80Q|UBS Switzerland AG|7m
UBSWCHZH80R|UBS Switzerland AG|7n
UBSWCHZH89E|UBS Switzerland AG|7o
UBSWCHZH18L|UBS Switzerland AG|7p
UBSWCHZH83A|UBS Switzerland AG|7q
UBSWCHZH12B|UBS Switzerland AG|7r
UBSWCHZH81H|UBS Switzerland AG|7v
UBSWCHZH87D|UBS Switzerland AG|7w
UBSWCHZH80P|UBS Switzerland AG|7x
UBSWCHZH82A|UBS Switzerland AG|7z
UBSWCHZH60G|UBS Switzerland AG|80
UBSWCHZH20A|UBS Switzerland AG|82
UBSWCHZH81A|UBS Switzerland AG|83
UBSWCHZH40M|UBS Switzerland AG|84
UBSWCHZH88C|UBS Switzerland AG|85
UBSWCHZH39G|UBS Switzerland AG|86
UBSWCHZH94F|UBS Switzerland AG|87
UBSWCHZH86Q|UBS Switzerland AG|88
UBSWCHZH14A|UBS Switzerland AG|89
POFICHBE|PostFinance AG|n5c 6y0
BHFBCHZZ|ODDO BHF (Schweiz) AG|n5e 6e9
ZURICHZFZLT|Zürich Lebensvers.-Ges. AG Individual Life geb. Vermögen|n5f 1s2i
ZURICHZFZKT|Zürich Lebensvers.-Ges. AG Group Life geb. Vermögen|n5g 1s2h
ZURICHZFZNT|Zürich Versicherungs.-Ges. AG gebundenes Vermögen|n5i 1s2g
AGRICHGG|CA Indosuez (Switzerland) SA|n5m n9w 6qp 6qs 6qt 6qu 6qv
RBABCH22180|Crédit Mutuel de la Vallée SA|n5w 4ro
RBABCH22182|Caisse d'Epargne de Cossonay société coopérative|n5x 4rq
RBABCH22186|Sparkasse Sense|n5y 4ru 1bqd
RBABCH22240|Caisse d'Epargne Courtelary SA|n5z 4tc 1c5d 1c5e 1c5f
VABECH22|Valiant Bank AG|n60 4v0
RBABCH22313|Bernerland Bank AG|n62 4vd
RBABCH22342|SB Saanen Bank AG|n63 4w6
RBABCH22363|Bank SLM AG|n64 4wr
RBABCH22374|Spar+Leihkasse Riggisberg AG|n65 4x2
RBABCH22382|Burgerliche Ersparniskasse Bern Genossenschaft|n66 4xa
RBABCH22387|Ersparniskasse Affoltern i. E. AG|n67 4xf
RBABCH22|Entris Banking AG|n68 4xn
RBABCH22428|Clientis Sparkasse Oftringen Genossenschaft|n69 4yk
RBABCH22434|Clientis Bank im Thal AG|n6a 4yq
RBABCH22450|Bank Oberaargau AG|n6b 4z6
RBABCH22575|Clientis Bank Aareland AG|n6c 52n
RBABCH22588|Bank Leerau Genossenschaft|n6d 530
RBABCH22633|Sparkasse Schwyz AG|n6e 549
RBABCH22670|Clientis Entlebucher Bank AG|n6g 55a 1fgt 1fgu
RBABCH22807|GRB Glarner Regionalbank Genossenschaft|n6i 593
BSZHCHZZ|Sparhafen Bank AG|n6j 594
RBABCH22814|Sparcassa 1816 Genossenschaft|n6k 59a 1gkt 1gku 1gkv 1gkw
RBABCH22824|BANK ZIMMERBERG AG|n6l 59k 1gnl 1gnm
RBABCH22828|acrevis Bank AG (ex Regiobank Männedorf)|n6m 59o
RBABCH22830|Lienhardt & Partner Privatbank Zürich AG|n6n 59q
RBABCH22835|Ersparniskasse Schaffhausen AG|n6o 59v
RBABCH22850|Bank Avera Genossenschaft|n6p 5aa
RBABCH22858|BS Bank Schaffhausen AG|n6q 5ai
RBABCH22866|Spar- und Leihkasse Thayngen AG|n6r 5aq
RBABCH22875|Leihkasse Stammheim AG|n6t 5az
RBABCH22877|Zürcher Landbank AG|n6u 5b1
RBABCH22888|Bank BSU Genossenschaft|n6v 5bc
ACRGCH22|acrevis Bank AG|n6w 5bo
ARBHCH22|Alpha RHEINTAL Bank AG|n6x 5c8
RBABCH22935|Clientis Bank Oberuzwil AG|n6y 5cn
RBABCH22955|Clientis Bank Toggenburg AG|n70 5d7
RBABCH22964|Bank in Zuzwil|n71 5dg
RBABCH22977|Clientis Bank Thur Genossenschaft|n72 5dt
RBABCH22980|Biene Bank im Rheintal Genossenschaft|n73 5dw
POSOCH22|Banca Popolare di Sondrio (Suisse) SA|n8e 6d8
AMNSLI22|Amnis Europe AG|n8f 1s2v
AGRICHGX|Crédit Agricole next Bank (Suisse) SA|n8h 6cz
CMBNCHZH|Cembra Money Bank AG|n8i 6eg 1s0j 1s0k 1s0l 1s0m 1s0n 1s0r 1s0t 1s0x 1s0z 1s11 1s13 1s14 1s1i
SLWYCH21|Spar- und Leihkasse Wynigen AG|n8j 6ek
HYPLCH22|Hypothekarbank Lenzburg AG|n8k 6er
ERSCCH21|Ersparniskasse Speicher|n8l 6fd
KBSOCH22|Baloise Bank AG|n8m 6fi
BLFLCHBB|LGT Bank (Schweiz) AG|n8n 6fj
CDDVCH21|Caisse d'Epargne Riviera, société coopérative|n8p 6fx
RBABCH22BSD|Bezirks-Sparkasse Dielsdorf Genossenschaft|n8q 6h1
ABSOCH22|Alternative Bank Schweiz AG|n8r 6h2
WIRBCHBB|WIR Bank Genossenschaft|n8s 6h3
FRGGCHB1|Freie Gemeinschaftsbank Genossenschaft|n8t 6h4
RBABCH22EKI|Bank EKI Genossenschaft|n8u 6h5
RBABCH22EEK|Bank EEK AG|n8v 6h6
RBABCH22SLB|Spar- und Leihkasse Bucheggberg|n8w 6h7
SLGUCH2M|Spar + Leihkasse Gürbetal AG|n8x 6h8
RBABCH22DCB|DC Bank AG|n8y 6h9
VZDBCHZZ|VZ Depotbank AG|n8z 6ha
MIGRCHZZ|Migros Bank AG|n90 6hd
BCLRCHBB|Bank Cler AG|n91 6ig 6ih 6ii 6ij 6ik 6il 6im 6in 6io 6ip 6iq 6ir 6is 6it 6iu 6iv 6iw 6ix
CBLUCH22|Cornèr Banca SA|n99 6ju
RBABCH22BGA|Bank Gantrisch Genossenschaft|n9b 6km
RBABCH22EKR|Ersparniskasse Rüeggisberg Genossenschaft|n9c 6kn
RBABCH22BBO|BBO Bank Brienz Oberhasli AG|n9d 6kp
SBTICH22|Società Bancaria Ticinese|n9e 6kq
BTVACH22|BTV Vier Länder Bank AG Innsbruck, Zweigniederlassung Staad|n9f 6kt
BZBKCH2W|BZ Bank Aktiengesellschaft|n9j 6ll
CHASCHGX|JPMorgan Chase Bank, National Association, Columbus|n9k 6nv
BASECH22|Banca del Sempione SA|n9l 6oq
BPPBCHGG|BNP PARIBAS, Paris, succursale de Lancy/Genève|n9m 6pa 6s8
HSBCCHZZ|HSBC Bank plc, London, Zweigniederlassung Zürich|n9o 6pp
AEKTCH22|AEK BANK 1826 Genossenschaft|n9p 6ps
CIALCHBB|Bank CIC (SCHWEIZ) AG|n9r 6py 1v7l
LINSCH23|LLB (Schweiz) AG|n9u 6qj
RBABCH22BKT|Bank Thalwil Genossenschaft|n9v 6ql
SARACHBB|Bank J. Safra Sarasin AG|n9x 6r2 6r3 6r4
BSSACHGG|CBH - Compagnie Bancaire Helvétique SA|n9y 6re
DEUTCHZZ|Deutsche Bank AG Zürich Branch|n9z 6rw 1vqx 1vqy
SWQBCHZZ|Swissquote Bank SA|na0 6rx
RBABCH22SLF|Spar- und Leihkasse Frutigen AG|na1 6s0
RSOSCH22|Regiobank Solothurn AG|na2 6s1
LILALI2X|Liechtensteinische Landesbank Aktiengesellschaft|na4 6sg
NBANLI22|Neue Bank AG|na5 6si
VPBVLI2X|VP Bank AG|na6 6sl
BLFLLI2X|LGT Bank AG|na7 6sq
RBABCH22VLH|Hypo Vorarlberg Bank AG, Bregenz, Zweigniederl., St. Gallen|na8 6t1
COBACHZH|COMMERZBANK AG FF, Zweigniederlassung Zürich|na9 6tg
SKBPCH22|Sparkasse Bundespersonal|naa 6uy
BSCHCHGG|Banco Santander International SA|nac 6cr
FSUICHGG|Nexent Bank (Suisse) SA|nae 6cs
IVESCHZZ|Investec Bank (Switzerland) AG|nag 6cu
ANPRCH22|Banque Richelieu (Schweiz) AG|nai 6d1
GONECHGG|Gonet & Cie SA|naj ncl 6d2 6q9
FVLBCHZZ|Van Lanschot Kempen (Schweiz) AG|nak 6d4
BILSCHZZ|Banque Internationale à Luxembourg (Suisse) SA|nal 6do
BBVACHZZ|BBVA SA|nam 6dq
FBGSCHZZ|Frankfurter Bankgesellschaft (Schweiz) AG|naq 6e8
VRLLCHZZ|Bank von Roll AG|nas 1s1m
SYCOCHGG|Banque SYZ SA|nat 6et
CAGYCH21|Caisse d'Epargne de Nyon société coopérative|nau 6fa
RBABCH22CEA|Caisse d'Epargne d'Aubonne Sociéte coopérative|nav 6fb
AEXTCHZZ|Banque Algérienne du Commerce Extérieur SA|nax 6fu
CDEMCH21|Caisse d'Epargne et de Crédit Mutuel de Chermignon|nay 6fw
ISAECH2N|CACEIS Bank, Montrouge, succursale de Nyon / Suisse|naz 6gm
NEPICHZZ|NPB Neue Privat Bank AG|nb2 6gq
QNBACHGG|QNB (Suisse) SA|nb3 6gr
MGTCCHGG|J.P. Morgan (Suisse) SA|nb4 6gs
REYLCHGG|Intesa Sanpaolo Wealth Management SA|nb5 6gw
NBOKCHGG|NBK Banque Privée (Suisse) SA|nb6 6gx
BBRUCHGT|ING Bank N.V., Amsterdam, succursale de Lancy/Genève|nb7 6gz
BABRCHGG|Banque Eric Sturdza SA|nb8 6h0
BCRECH22|Banca Credinvest SA|nb9 6jz
VRBPCH22|Banca Aletti & C. (Suisse) SA|nba 6k0
UNCECH22|Axion SWISS Bank SA|nbc 6k2
NBPSCHGG|FAB Private Bank (Suisse) SA|nbd 6k3
BAMRCHZZ|Mercantil Bank (Schweiz) AG|nbe 6kd
VPBVCHZH|VP Bank (Schweiz) AG|nbg 6l2
SELVCHGG|SELVI & Cie SA|nbh 6l1
BEGOCHZZ|Bergos AG|nbj 6l7
BLOMCHGG|BANQUE BANORIENT (SUISSE) SA|nbk 6l8
SCOPCHBB|Scobag Privatbank AG|nbl 6lb
CCIECHGG|Hyposwiss Private Bank Genève SA|nbm 6lg
GRAFCH22|Privatbank Von Graffenried AG|nbo 6lw
DREYCHBB|Dreyfus Söhne & Cie AG, Banquiers|nbp 6lx
BONHCH22|Banque Bonhôte & Cie SA|nbq 6m2
PRIBCHGG|Edmond de Rothschild (Suisse) S.A|nbr 6m3
TRAPCHBB|Trafina Privatbank AG|nbs 6m4
MAEBCHZZ|Maerki, Baumann & Co. AG|nbt 6m5
MEDSCHGG|Banque Des Monts Blancs SA|nbu 6m6
UBPGCHGG|Union Bancaire Privée, UBP SA|nbw nc8 6me 6oh
BACECH22|Banca del Ceresio SA|nbx 6mg
EUBACH22|Banca Zarattini & Co. SA|nby 6n5
GENOCHZZ|DZ PRIVATBANK (Schweiz) AG|nbz 6nb
EFGBCHGG|EFG Bank European Financial Group SA|nc0 6nc
NBSZCHZZ|Nomura Bank (Switzerland) Ltd|nc1 6nf
AUDSCHGG|Banque Audi (Suisse) SA|nc3 6nk
BPCPCHGG|Banque de Commerce et de Placements SA|nc4 6np
BJHSCHZZ|Schroder & Co Bank AG|nc5 6nu
CBSWCHZZ|Citibank (Switzerland) AG|nc6 6ny
DEUTCHGG|Deutsche Bank (Suisse) S.A.|nc9 6oj
RKBZCHZZ|GPB (Schweiz) AG|nca 6ok
ROTACHZZ|Rothschild & Co Bank AG|ncb 6ol
PKBSCH22|PKB PRIVATE BANK SA|ncc 6on
EFGBCHZZ|EFG Bank AG|ncd 6or
BLICCHGG|HSBC Private Bank (Suisse) SA|nce 6pd
CITICHZZ|Citibank N.A., Sioux Falls|ncg 6po
SGABCHZZ|Société Générale|ncj 6pt
ARBSCHZZ|Arab Bank (Switzerland) Ltd.|nck 6q7
BOFACH2X|Bank of America Europe DAC, Dublin, Zurich Branch|ncm 6qe
CRAMCHGG|Banque Cramer & Cie SA|ncn 6qf
BARCCHGG|Barclays Bank (Suisse) SA|nco 6qn
BAUMCHBB|Baumann & Cie KmG|nct 6r8
VONTCHZZ|Bank Vontobel AG|ncu 6r9
REICCH22|Reichmuth & Co.|ncw 6rd
BORDCHGG|Bordier & Cie SCmA|ncx 6rj
MIRACHGG|Mirabaud & Cie SA|ncz 6rm
PIGUCH22|Piguet Galland & Cie SA|nd1 6rt
|Pfandbriefbank schweizerischer Hypothekarinstitute AG|nd5 6s3
HBZUCHZZ|Habib Bank AG Zürich|nd7 6s5
TMBECH22|IBKR Financial Services AG|nd9 6sd
INCOCHZZ|InCore Bank AG|nda 6sf
HYIBLI22|BENDURA BANK AG|ndc 6sj
SERBLI22|Kaiser Partner Privatbank AG|ndd 6sm
BFRILI22|Bank Frick AG|nde 6sr
VOAGLI22|SIGMA Bank AG|ndf 6ss
DOMICHZZ|Founders Bank AG|ndj 6t0
CIMMCHGG|CIM Banque SA|ndk 6t2
TXBZCHZZ|TradeXBank AG|ndl 6t5
ABSGCHGG|Arya Banque Privée SA|ndn 6t7
UBSWCHZHW03|UBS Switzerland AG|8f
CAGLCHGG|ABANCA CORPORACION BANCARIA S.A., BETANZOS|ndz 6tb
BLEMCHGG|Banque du Léman SA|ne1 6ti
QVCHCHZH|EFG Bank AG (ex Quilvest (Switzerland) Ltd.)|ne2 6tj
ITAUCHZZ|Banco Itaú (Suisse) SA|ne3 6tl
GLBNCHZZ|Globalance Bank AG|ne4 6tm
DUBACHGG|Dukascopy Bank SA|ne5 6tn
SFBFCH22|Helvetische Bank AG|ne6 6tp
AQULCHZZ|Aquila AG|ne7 6tq
SYGNCHZZ|Sygnum Bank AG|ne9 1s1y
SCRYCH22|AMINA Bank AG|nea 1s22
RMCOCHBB|Remaco Asset Management AG|nec 6u9
LFFSCHGG|LF Finance (Suisse) SA|ned 6ua
SSBECHZZ|State Street Bank International GmbH, München, ZN Zürich|nee 6ub
ZAPRCH22|Zähringer Privatbank AG|nef 6uf
BISBCHBB|BIZ Bank für Internationalen Zahlungsausgleich|neg 6v7
ICBKCHZZ|Industrial and Commercial Bank of China Limited|neh 1s1q
JLSECHGG|JL Securities SA|nei 1s1r
FIDHCHGG|Fidurhône SA|nej 1s1s
PRBECHZZ|Privatbank Bellerive AG|nel 1s1v
|Yapeal AG|nem
UBSWCHZHW04|UBS Switzerland AG|8g
UBSWCHZHW05|UBS Switzerland AG|8h
UBSWCHZHW06|UBS Switzerland AG|8i
ZKBKCHZZ80A|Zürcher Kantonalbank|nos jg ji jj jk jl jm jo jp jq jr js jt ju jv jw jx jy jz k0 k1 k2 k3 k4 k5 k6 k7 k8 k9 ka kb kc kd ke kf kg kh ki kj kk kl km kn ko kp kq kr ks kt ku kv kw kx ky kz l0 l1 l2 l3
KBAGCH22|Aargauische Kantonalbank|nqh l5
AIKACH22|Appenzeller Kantonalbank|nqj l7
BSCTCH22|Banca dello Stato del Cantone Ticino|nqk l8 1myj 1myk 1mzc 1mzm 1mzw 1n06
BCVSCH2L|Banque Cantonale du Valais|nql l9
BCNNCH22|Banque Cantonale Neuchâteloise|nqm la
BCVLCH2L|Banque Cantonale Vaudoise|nqn lb 1n6v 1n6w 1n6x 1n6y 1n6z 1n70 1n71 1n72 1n73 1n74 1n75 1n76 1n77 1n78 1n79 1n7a 1n7b 1n7c 1n7d 1n7e 1n7f 1n7g 1n7h 1n7i 1n7j 1n7k 1n7l 1n7m 1n7n 1n7o 1n7p 1n7q 1n7r 1n7s 1n7t 1n7u 1n7v 1n7w 1n7x 1n7y 1n7z 1n80 1n81 1n82 1n83 1n84 1n86 1n89 1n8a 1n8b 1n8c 1n8d 1n8e
BEFRCH22|Banque Cantonale de Fribourg|nqo lc 1n9y 1n9z 1na0 1na2 1na3 1na4 1na6 1na9 1naa 1nab 1nad 1nae 1naf 1nag 1nah 1nai 1naj
BLKBCH22|Basellandschaftliche Kantonalbank|nqp ld
BKBBCHBB|Basler Kantonalbank|nqq le
GLKBCH22|Glarner Kantonalbank|nqt lh
GRKBCH2270A|Graubündner Kantonalbank|nqu li
KBSZCH22|Schwyzer Kantonalbank|nqx ll 1nyn 1nyo 1nyp 1nyq 1nyr 1nys 1nyt 1nyu 1nyv 1nyw 1nyx 1nyy 1nyz 1nz0 1nz1 1nz2 1nz3 1nz4 1nz5 1nz6 1nz7 1nz8 1nz9 1nza
LUKBCH2260A|Luzerner Kantonalbank AG|nqy lm 1o1f 1o1g 1o1h 1o1i 1o1j 1o1k 1o1l 1o1m 1o1n 1o1o 1o1p 1o1r 1o1s 1o1t 1o1w 1o1x 1o2s
NIKACH22|Nidwaldner Kantonalbank|nqz ln
OBWKCH22|Obwaldner Kantonalbank|nr0 lo
KBSGCH22|St. Galler Kantonalbank AG|nr1 lp 1o9i 1o9j 1o9r 1o9s 1o9t 1o9u 1o9v 1o9w 1o9x 1o9y 1o9z 1oa0 1oa1 1oa2 1oa3 1oa4 1oa5 1oa6 1oa7 1oa8 1oa9 1oaa 1oab 1oac 1ob2
SHKBCH2S|Schaffhauser Kantonalbank|nr2 lq 1ocl
KBTGCH22|Thurgauer Kantonalbank|nr4 ls
URKNCH22|Urner Kantonalbank|nr5 lt
KBZGCH22|Zuger Kantonalbank|nr7 lv
BCGECHGG|Banque Cantonale de Genève|nr8 lw
BCJUCH22|Banque Cantonale du Jura SA|nr9 lx 1ovy 1ow8
KBBECH22|Berner Kantonalbank AG|nra ly
UBSWCHZHW08|UBS Switzerland AG|8k
RAIFCH22|Raiffeisen|nrs 1qco
KLARCH22|Bivial AG|nzx 1s2p
UBSBCHZZ|UBS AG|8r
RBABCH22CLI|Clientis AG|4w0
BSCTCH22LUG|Banca dello Stato del Cantone Ticino|1myi
BSCTCH22LOC|Banca dello Stato del Cantone Ticino|1mys
BSCTCH22CHI|Banca dello Stato del Cantone Ticino|1mz2
BEFRCH22|Freiburger Kantonalbank|1na1 1na5 1na7 1na8 1nac
RAIFCH22|Raiffeisen Schweiz|1pq8
RAIFCH22002|Banque Raiffeisen Région Delémont|1pqa
RAIFCH22005|Raiffeisenbank St.Gallen|1pqd
RAIFCH22027|Banque Raiffeisen  Ajoie|1pqz
RAIFCH22037|Banque Raiffeisen Clos du Doubs et Haute-Ajoie|1pr9
RAIFCH22051|Banque Raiffeisen Grand Chasseral|1prn
RAIFCH22059|Banque Raiffeisen Franches-Montagnes|1prv
RAIFCH22073|Banque Raiffeisen du Val-Terbi|1ps9
RAIFCH22094|Raiffeisenbank Worblen-Emmental|1psu
RAIFCH22097|Raiffeisenbank Laufental-Thierstein|1psx
RAIFCH22098|Raiffeisenbank Gürbe|1psy
RAIFCH22102|Banque Raiffeisen Sarine-Ouest|1pt2
RAIFCH22105|Banque Raiffeisen Région Marly-Cousimbert|1pt5
RAIFCH22129|Banque Raiffeisen Moléson|1ptt
RAIFCH22139|Banque Raiffeisen Broye Vully Lac|1pu3
RAIFCH22159|Banque Raiffeisen Fribourg-Ouest|1pun
RAIFCH22181|Banque Raiffeisen Région Genève Rhône|1pv9
RAIFCH22187|Banque Raiffeisen Genève Lac|1pvf 1pw7
RAIFCH22210|Banque Raiffeisen Villes et Vignobles genevois|1pw2
RAIFCH22237|Banque Raiffeisen des Montagnes Neuchâteloises|1pwt
RAIFCH22241|Banque Raiffeisen Neuchâtel et Vallées|1pwx
RAIFCH22272|Banca Raiffeisen del Basso Mendrisiotto|1pxs
RAIFCH22280|Banca Raiffeisen Piano di Magadino|1py0
RAIFCH22283|Banca Raiffeisen Vedeggio Cassarate|1py3 1q0e
RAIFCH22287|Banca Raiffeisen Basso Ceresio|1py7
RAIFCH22290|Banca Raiffeisen Morbio-Vacallo|1pya
RAIFCH22317|Banca Raiffeisen del Malcantone|1pz1
RAIFCH22333|Banca Raiffeisen Losone Pedemonte Vallemaggia|1pzh
RAIFCH22340|Banca Raiffeisen Mendrisio e Valle di Muggio|1pzo
RAIFCH22344|Banca Raiffeisen del Camoghè|1pzs
RAIFCH22350|Banca Raiffeisen Tre Valli|1pzy
RAIFCH22362|Banca Raiffeisen Colline del Ceresio|1q0a
RAIFCH22365|Banca Raiffeisen della Campagnadorna|1q0d
RAIFCH22375|Banca Raiffeisen Lugano|1q0n
RAIFCH22379|Banca Raiffeisen Locarno|1q0r
RAIFCH22387|Banca Raiffeisen Bellinzonese e Visagno|1q0z
RAIFCH22401|Banque Raiffeisen Mont-Aubert Orbe|1q1d
RAIFCH22414|Banque Raiffeisen d'Assens|1q1q
RAIFCH22430|Banque Raiffeisen Alpes Riviera Chablais Vaudois|1q26 1q2n
RAIFCH22434|Banque Raiffeisen du Gros-de-Vaud|1q2a
RAIFCH22442|Banque Raiffeisen Nyon-La Vallée|1q2i
RAIFCH22445|Banque Raiffeisen du Mont-Tendre|1q2l
RAIFCH22451|Banque Raiffeisen Lausanne Haute-Broye-Jorat|1q2r
RAIFCH22454|Banque Raiffeisen de Lavaux|1q2u
RAIFCH22460|Banque Raiffeisen Morges Venoge|1q30
RAIFCH22472|Banque Raiffeisen d'Yverdon-les-Bains|1q3c
RAIFCH22479|Banque Raiffeisen de la Broye|1q3j
RAIFCH22485|Banque Raiffeisen de Gimel|1q3p
RAIFCH22496|Raiffeisenbank Mischabel-Matterhorn|1q40
RAIFCH22521|Raiffeisenbank Gampel-Raron|1q4p
RAIFCH22527|Raiffeisenbank Region Leuk|1q4v
RAIFCH22532|Raiffeisenbank Belalp-Simplon|1q50
RAIFCH22539|Raiffeisenbank Aletsch-Goms|1q57
RAIFCH22553|Raiffeisenbank Region Visp|1q5l
RAIFCH22572|Banque Raiffeisen Sion et Région|1q64
RAIFCH22581|Banque Raiffeisen Entremont|1q6d
RAIFCH22588|Banque Raiffeisen du Haut-Léman|1q6k
RAIFCH22595|Banque Raiffeisen Martigny et Région|1q6r
RAIFCH22598|Banque Raiffeisen de Sierre & Région|1q6u
RAIFCH22606|Banque Raiffeisen de Massongex-St-Maurice-Vérossaz|1q72
RAIFCH22611|Banque Raiffeisen de Monthey|1q77
RAIFCH22615|Banque Raiffeisen des Communes du Haut Plateau|1q7b
RAIFCH22626|Banque Raiffeisen Vallée d'Illiez|1q7m 1q7n
RAIFCH22652|Raiffeisenbank Böttstein|1q8c
RAIFCH22666|Raiffeisenbank an der Limmat|1q8q
RAIFCH22719|Raiffeisenbank Mutschellen|1q8x 1qa7 1qb1
RAIFCH22690|Raiffeisenbank Wasserschloss|1q9e
RAIFCH22691|Raiffeisenbank Regio Frick-Mettauertal|1q9f
RAIFCH22696|Raiffeisenbank Regio Laufenburg|1q9k
RAIFCH22698|Raiffeisenbank Aarau-Lenzburg|1q9m
RAIFCH22700|Raiffeisenbank Surbtal-Wehntal|1q9o
RAIFCH22701|Raiffeisenbank Aare-Rhein|1q9p
RAIFCH22702|Raiffeisenbank Kelleramt-Albis|1q9q
RAIFCH22704|Raiffeisenbank Aare-Reuss|1q9s
RAIFCH22705|Raiffeisenbank Reuss-Lindenberg|1q9t
RAIFCH22706|Raiffeisenbank Möhlin|1q9u
RAIFCH22721|Raiffeisenbank Region Zofingen|1qa9
RAIFCH22723|Raiffeisenbank Reitnau-Rued|1qab
RAIFCH22728|Raiffeisenbank Oberfreiamt|1qag
RAIFCH22736|Raiffeisenbank Villmergen|1qao
RAIFCH22740|Raiffeisenbank Lägern-Baregg|1qas
RAIFCH22744|Raiffeisenbank Wohlen|1qaw
RAIFCH22746|Raiffeisenbank Siggenthal-Würenlingen|1qay
RAIFCH22747|Raiffeisenbank Würenlos|1qaz
RAIFCH22748|Raiffeisenbank Wegenstettertal|1qb0
RAIFCH22773|Raiffeisenbank Liestal-Oberbaselbiet|1qbp
RAIFCH22774|Raiffeisenbank Leimental|1qbq
RAIFCH22775|Raiffeisenbank Allschwil-Schönenbuch|1qbr
RAIFCH22776|Raiffeisenbank Regio Muttenz|1qbs
RAIFCH22779|Raiffeisenbank Aesch-Pfeffingen|1qbv
RAIFCH22780|Raiffeisenbank Reinach BL|1qbw
RAIFCH22867|Raiffeisenbank Thunersee-Kiesental|1qcr 1qeb
RAIFCH22816|Raiffeisenbank Niedersimmental|1qcw
RAIFCH22817|Raiffeisenbank Steffisburg|1qcx
RAIFCH22819|Raiffeisenbank Grauholz|1qcz
RAIFCH22820|Raiffeisenbank Frutigland|1qd0
RAIFCH22862|Raiffeisenbank Seeland|1qdd 1qe6
RAIFCH22842|Raiffeisenbank Jungfrau|1qdm
RAIFCH22843|Raiffeisenbank Region Haslital-Brienz|1qdn
RAIFCH22856|Raiffeisenbank Obersimmental-Saanenland|1qe0
RAIFCH22860|Raiffeisenbank Schwarzwasser|1qe4
RAIFCH22875|Raiffeisenbank Emmental|1qej 1qeq 1qew
RAIFCH22895|Raiffeisenbank Sense-Oberland|1qf3
RAIFCH22896|Raiffeisenbank See-Lac|1qf4
RAIFCH22905|Raiffeisenbank Sensetal Freiburg-Ost / Sensetal Fribourg-Est|1qf9 1qfd
RAIFCH22911|Raiffeisenbank Dulliken-Starrkirch|1qfj
RAIFCH22912|Raiffeisenbank Gäu-Bipperamt|1qfk
RAIFCH22914|Raiffeisenbank Aare-Langete|1qfm
RAIFCH22918|Raiffeisenbank Mittelgösgen-Staffelegg|1qfq
RAIFCH22962|Raiffeisenbank Region Thal|1qg2 1qgy
RAIFCH22938|Raiffeisenbank Wasseramt-Buchsi|1qga
RAIFCH22939|Raiffeisenbank Dornach|1qgb
RAIFCH22947|Raiffeisenbank Untergäu|1qgj
RAIFCH22965|Raiffeisenbank am Eppenberg|1qh1
RAIFCH22970|Raiffeisenbank Olten|1qh6
RAIFCH22971|Raiffeisenbank Untere Emme|1qh7
RAIFCH22976|Raiffeisenbank Weissenstein|1qhc
RAIFCH22A11|Raiffeisenbank Appenzeller Hinterland|1qib
RAIFCH22A12|Raiffeisenbank Heiden|1qic
RAIFCH22A23|Raiffeisenbank Appenzell|1qin
RAIFCH22A31|Raiffeisenbank Glarnerland|1qiv
RAIFCH22A45|Raiffeisenbank Bündner Rheintal|1qj9
RAIFCH22A54|Banca Raiffeisen del Moesano|1qji
RAIFCH22A63|Raiffeisenbank Mittelbünden|1qjr
RAIFCH22A72|Raiffeisenbank Cadi|1qk0
RAIFCH22A73|Raiffeisenbank Surselva|1qk1
RAIFCH22A84|Raiffeisenbank Prättigau-Davos|1qkc
RAIFCH22B03|Banca Raiffeisen Valposchiavo|1qkv
RAIFCH22B44|Raiffeisenbank Engiadina Val Müstair|1qm0
RAIFCH22B65|Raiffeisenbank Pilatus|1qml
RAIFCH22B68|Raiffeisenbank Adligenswil-Udligenswil-Meggen|1qmo
RAIFCH22B69|Raiffeisenbank Hitzkirchertal|1qmp
RAIFCH22B70|Raiffeisenbank Beromünster|1qmq
RAIFCH22B77|Raiffeisenbank Emmen|1qmx
RAIFCH22B79|Raiffeisenbank im Entlebuch|1qmz
RAIFCH22B86|Raiffeisenbank Horw|1qn6
RAIFCH22B87|Raiffeisenbank Oberseetal|1qn7
RAIFCH22B94|Raiffeisenbank Menznau-Wolhusen|1qne
RAIFCH22B96|Raiffeisenbank Sempachersee-Rottal Süd|1qng
RAIFCH22C03|Raiffeisenbank Luzern|1qnn
RAIFCH22C04|Raiffeisenbank Rothenburg|1qno
RAIFCH22C11|Raiffeisenbank Luzerner Hinterland|1qnv
RAIFCH22C12|Raiffeisenbank Ettiswil|1qnw
RAIFCH22C14|Raiffeisenbank Luzerner Landschaft Nordwest|1qny
RAIFCH22C23|Raiffeisenbank Nidwalden|1qo7
RAIFCH22C32|Raiffeisenbank Obwalden|1qog
RAIFCH22C41|Raiffeisenbank Regio St. Gallen West|1qop
RAIFCH22C51|Raiffeisenbank Werdenberg|1qoz
RAIFCH22C56|Raiffeisenbank Benken|1qp4
RAIFCH22C59|Raiffeisenbank Bernhardzell|1qp7
RAIFCH22C61|Raiffeisenbank Regio Unteres Toggenburg & Neckertal|1qp9
RAIFCH22C62|Raiffeisenbank Diepoldsau-Schmitter|1qpa
RAIFCH22C71|Raiffeisenbank Gossau-Andwil-Niederwil|1qpj
RAIFCH22C74|Raiffeisenbank Rapperswil-Jona|1qpm
RAIFCH22C81|Raiffeisenbank Sarganserland|1qpt
RAIFCH22C84|Raiffeisenbank Mörschwil|1qpw
RAIFCH22C87|Raiffeisenbank Obertoggenburg|1qpz
RAIFCH22C91|Raiffeisenbank Regio Uzwil|1qq1 1qq3
RAIFCH22C95|Raiffeisenbank Unteres Rheintal|1qq7
RAIFCH22C96|Raiffeisenbank Region Rorschach|1qq8
RAIFCH22C97|Raiffeisenbank Oberes Rheintal|1qq9
RAIFCH22C98|Raiffeisenbank am Ricken|1qqa
RAIFCH22D02|Raiffeisenbank Schänis-Amden|1qqe
RAIFCH22D04|Raiffeisenbank Sennwald|1qqg
RAIFCH22D07|Raiffeisenbank Regio Arbon|1qqj
RAIFCH22D13|Raiffeisenbank Waldkirch|1qqp
RAIFCH22D14|Raiffeisenbank Walenstadt|1qqq
RAIFCH22D17|Raiffeisenbank Mittleres Toggenburg|1qqt
RAIFCH22D19|Raiffeisenbank Mittelrheintal|1qqv
RAIFCH22D20|Raiffeisenbank Wil und Umgebung|1qqw
RAIFCH22D23|Raiffeisenbank Wittenbach-Häggenschwil|1qqz
RAIFCH22D24|Raiffeisenbank Marbach-Rebstein|1qr0
RAIFCH22D25|Raiffeisenbank Flawil-Degersheim-Mogelsberg-Oberuzwil|1qr1
RAIFCH22D44|Raiffeisenbank Schaffhausen|1qrk
RAIFCH22D51|Raiffeisenbank Rigi|1qrr
RAIFCH22D56|Raiffeisenbank Region linker Zürichsee|1qrw
RAIFCH22D60|Raiffeisenbank Muotathal|1qs0
RAIFCH22D61|Raiffeisenbank Einsiedeln-Ybrig|1qs1
RAIFCH22D71|Raiffeisenbank Regio Altnau|1qsb
RAIFCH22D77|Raiffeisenbank Aadorf|1qsh
RAIFCH22D78|Raiffeisenbank am Bichelsee|1qsi
RAIFCH22D80|Raiffeisenbank Mittelthurgau|1qsk
RAIFCH22D82|Raiffeisenbank Untersee-Rhein|1qsm
RAIFCH22D84|Raiffeisenbank Frauenfeld|1qso
RAIFCH22D98|Raiffeisenbank Neukirch-Romanshorn|1qt2
RAIFCH22E01|Raiffeisenbank Seerücken|1qt5
RAIFCH22E02|Raiffeisenbank Regio Sirnach|1qt6
RAIFCH22E12|Raiffeisenbank Tägerwilen|1qtg
RAIFCH22E14|Raiffeisenbank Münchwilen-Tobel|1qti
RAIFCH22E16|Raiffeisenbank Wängi-Matzingen|1qtk
RAIFCH22E17|Raiffeisenbank Amriswil Bischofszell|1qtl
RAIFCH22E31|Raiffeisenbank Urnerland|1qtz
RAIFCH22E32|Raiffeisenbank Schächental|1qu0
RAIFCH22E54|Raiffeisenbank Zug|1qum
RAIFCH22E55|Raiffeisenbank Cham-Steinhausen|1qun
RAIFCH22E56|Raiffeisenbank Hünenberg-Risch|1quo 1qus
RAIFCH22E57|Raiffeisenbank Menzingen-Neuheim|1qup
RAIFCH22E59|Raiffeisenbank Region Ägerital-Sattel|1qur
RAIFCH22E71|Raiffeisenbank Zürcher Oberland|1qv3
RAIFCH22E74|Raiffeisenbank Zürich Flughafen|1qv6
RAIFCH22E75|Raiffeisenbank Züri-Unterland|1qv7
RAIFCH22E77|Raiffeisenbank Region Glatt|1qv9
RAIFCH22E79|Raiffeisenbank Weinland|1qvb
RAIFCH22E81|Raiffeisenbank rechter Zürichsee|1qvd
RAIFCH22E85|Raiffeisenbank Winterthur|1qvh
RAIFCH22E86|Raiffeisenbank Basel|1qvi
RAIFCH22E87|Raiffeisenbank Zürich|1qvj
RAIFCH22E88|Raiffeisenbank Bern|1qvk
RAIFCH22E90|Raiffeisenbank Thalwil|1qvm
RAIFCH22E91|RAIFFEISEN SCHWEIZ, FIRMENKUNDEN|1qvn
GOLDCHZZ|Goldman Sachs Bank AG|6dy
CMBNCHZH|Cembra Money Bank SA|1s0h 1s0i 1s0o 1s0p 1s0s 1s0v 1s0w 1s16
CLRXCHZZ|SIX x-clear AG|1s1n
|Allianz Suisse Versicherungs-Ges. AG (geb. Vermögen)|1s1o
HELNCH22|Helvetia Schweizerische Versicherungsgesellschaft AG|1s1t
|Allianz Suisse Lebensvers.-Ges. AG (geb. Vermögen KL)|1s1u
JHOTCHZZ|Hottinger, Gaultier & Partners AG|1s1x
AXIPCHZZWIN|AXA Versicherungen AG|1s20
SDXXCHZH|SIX SIS AG (ex SIX Digital Exchange AG)|1s21
YAPECHZ2|Yapeal AG|1s23
|Barclays Capital, Zurich Branch of Barclays Bank PLC, London|1s24
CITECHGG|Cité Gestion SA|1s25
PLESCHZZ|ISP Securities Ltd|1s26
SLAMCHZZEV0|Swiss Life AG (EV, geb. Vermögen)|1s28
SLAMCHZZNZ0|Swiss Life AG (freies Vermögen)|1s29
AXIPCHZZWLE|AXA Leben AG (Einzel, geb. Vermögen)|1s2a
BAAMCHBBBKL|Helvetia Schweizerische Lebensvers.- Ges. AG, (KL GV BAL)|1s2b
BAAMCHBBBEL|Helvetia Schweizerische Lebensvers.- Ges. AG, (EL GV BAL)|1s2c
|Allianz Suisse Lebensvers.-Ges. AG (geb. Vermögen EL)|1s2e
SWIPCHZH|Swisscanto Fondsleitung AG, handelnd für SUVA EAF|1s2f
TARSCHGG|Taurus SA|1s2j
|Vaudoise Générale, Compagnie d'Assurances SA (geb. Vermögen)|1s2l
APNACHGG|Alpian SA|1s2n
KSEHCHGG|Kendra Securities House SA|1s2o
|MG Finance SA|1s2q
BKCHCHGE|Bank of China Limited, GenevaBranch|1s2t
BGPBCH22|BG (Suisse) Private Bank SA|1s2u
BCIRLI22|Banking Circle (Liechtenstein) AG|1s2x
REOICHZ2|Relio AG|1s2y
SAHHCHZ2|SR Saphirstein AG|1s2z
HELNCH22|Helvetia Schweizerische Lebensvers.- Ges. AG (EL GV)|1s32
HELNCH22|Helvetia Schweizerische Lebensvers.- Ges. AG (KL GV)|1s33
|Helveticor AG|1s34
|Union Securities Switzerland SA|1s35
SLAMCHZZFMM|Swiss Life Asset Management AG, handelnd für SLF (CH) MM CHF|1s36
FNPICH22|finpension AG|1s37
CLNCLI22|Celsion Bank AG|1s39
AUDUCHZ2|Audax Solutions AG|1s3c
BVVACH22|BIVIAL AG|1s3e
|SOS Cash & Value SA|6fz
VIMMCHZZ|Loomis Schweiz SA|6g0
PCBCCHZZ|China Construction Bank Corporation, Beijing, Swiss Branch|6gl
VSFACHZZ|Vontobel Swiss Financial Advisers AG|6gp
SAXOCHZH|SAXO BANK (SCHWEIZ) AG|6k1
BAERCHZZ|Bank Julius Bär & Co AG|6kj
BICFCHGG|Banque Internationale de Commerce-BRED (Suisse) SA|6l5
PKBSCH2269A|PKB PRIVATBANK AG|6oo
PKBSCH2212A|PKB PRIVATBANK SA|6op
EFGFCHZZ|Leonteq Securities AG|6pq
BZPLCHZZ|bank zweiplus ag|6pr
PICTCHGG|Banque Pictet & Cie SA|6r7
LOCYCHGG|Banque Lombard Odier & Cie SA|6rc
GUTZCHBB|E. Gutzwiller & Cie Banquiers|6rr
RAHNCHZZ|Rahn+Bodmer Co.|6rv
HFTCCHGG|BANQUE HERITAGE SA|6s4
IGBKCHGG|IG Bank S.A.|6ts
FAVSCHGA|compenswiss (Fonds de compensation AVS/AI/APG)|6tu
SUAACH22|SUVA|6tv
SLAMCHZZKV0|Swiss Life AG (KV, geb. Vermögen)|6tw
SWRECHZH|Schweizerische Rückversicherungs-Gesellschaft AG|6tx
AXIPCHZZ|AXA Leben AG|6ty
ZURICHZF|Zurich Insurance Company Ltd|6tz
BAAMCHBB|Helvetia Schweizerische Lebensvers.- Ges. AG, (FV BAL)|6u0
BAAMCHBBBVG|Helvetia Schweizerische Vers.- Ges. AG, (GV BAL)|6u2
|Schweizerische Mobiliar Versicherungsgesellschaft AG|6u3
DELECHG2|Delen (Suisse) SA|6uc
INSECHZZ|SIX SIS AG|6uo 6up 6uv`;

// src/landqr.mjs
var cz;
var ch;
function bankOf(iban) {
  const i2 = cleanIban(iban), land = i2.slice(0, 2);
  if (land === "CZ") {
    cz ??= new Map(CZ.split("\n").map((r) => r.split("|")).map(([k, name, bic]) => [k, { name, bic }]));
    return cz.get(i2.slice(4, 8)) || null;
  }
  if (land !== "CH" && land !== "LI") return null;
  ch ??= new Map(CH.split("\n").flatMap((r) => {
    const [bic, name, ids] = r.split("|");
    return ids.split(" ").map((n) => [parseInt(n, 36), { name, bic }]);
  }));
  return ch.get(Number(i2.slice(4, 9))) || null;
}
var isQrIban = (iban) => checkIban(iban) === "ok" && /^(CH|LI)\d{2}3[01]\d{3}/.test(cleanIban(iban));
var TEN = [0, 9, 4, 6, 8, 2, 7, 1, 3, 5];
var validQrr = (s) => /^\d{27}$/.test(s) && !/^0+$/.test(s) && (10 - [...s.slice(0, 26)].reduce((c, d) => TEN[(c + Number(d)) % 10], 0)) % 10 === Number(s[26]);
var cents = (s) => /^\d{1,9}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : null;
var known = (s) => {
  const c = s && checkIban(s);
  return c === "ok" || c === "country" && /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s) && mod97(s.slice(4) + s.slice(0, 4)) === 1;
};
var currencies = new Set(Intl.supportedValuesOf?.("currency") ?? []);
var currency = (s) => /^[A-Z]{3}$/.test(s) && (!currencies.size || currencies.has(s));
var day = (s) => {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s || ""), d = m && `${m[1]}-${m[2]}-${m[3]}`;
  return d && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d ? d : "";
};
function parseLandQr(text2) {
  const t = String(text2 ?? "").replace(/^\ufeff/, "").trim();
  return !isLandQr(t) ? null : /^SPC/i.test(t) ? swiss(t) : spayd(t);
}
function spayd(t) {
  const f = {}, stop = [], warn = [];
  for (const part2 of t.split("*").slice(2)) {
    const at = part2.indexOf(":");
    if (at < 1) continue;
    const v = part2.slice(at + 1).trim().replace(/(?:%[0-9a-f]{2})+/gi, (x2) => {
      try {
        return decodeURIComponent(x2);
      } catch {
        return x2;
      }
    });
    const k = part2.slice(0, at).trim().toUpperCase();
    if (k in f && f[k] !== v && !stop.includes("twice")) stop.push("twice");
    f[k] ??= v;
  }
  const [acc = "", said = ""] = (f.ACC || "").toUpperCase().split("+").map((x2) => x2.trim()), debit = /^SCD/i.test(t), iban = cleanIban(acc), a = czAccount(iban), bank = bankOf(iban), cent2 = f.AM ? cents(f.AM) : null, ccy = (f.CC || "CZK").toUpperCase();
  if (debit) stop.push("debit");
  if (!known(iban)) stop.push("iban");
  else if (a && !a.ok) stop.push("account");
  if (cent2 === 0) stop.push("zero");
  else if (f.AM && !cent2) stop.push("amount");
  if (!currency(ccy)) stop.push("ccy");
  if (known(iban) && !a) warn.push("abroad");
  if (a?.ok && !bank) warn.push("bank");
  else if (said && known(iban) && (!isBic(said) || bank?.bic && said.slice(0, 8) !== bank.bic.slice(0, 8))) warn.push("bic");
  if (ccy !== "CZK" && !stop.includes("ccy")) warn.push("ccy");
  if (f.FRQ) warn.push("repeat");
  if (f["ALT-ACC"]) warn.push("alt");
  const sym = (k) => {
    const v = f["X-" + k] || "";
    if (v && !/^\d{1,10}$/.test(v) && !warn.includes("symbol")) warn.push("symbol");
    return clip(v, 35);
  };
  if (f.RF && !/^\d{1,16}$/.test(f.RF) && !warn.includes("symbol")) warn.push("symbol");
  return { kind: "cz", name: clip(f.RN, 70), address: "", iban, account: a?.text || "", bic: bank?.bic || (isBic(said) ? said : ""), saidBic: clip(said, 20), bank: bank?.name || "", cent: cent2, ccy, ref: clip(f.RF, 35), msg: clip(f.MSG, 140), due: debit ? "" : day(f.DT), vs: sym("VS"), ss: sym("SS"), ks: sym("KS"), payer: "", qrIban: isQrIban(iban), other: (f["ALT-ACC"] || "").split(",").map((x2) => cleanIban(x2.split("+")[0])).filter(Boolean), stop, warn };
}
function swiss(t) {
  const r = t.split(/\r\n|\n|\r/).map((x2) => x2.trim()), at = (i2) => r[i2] || "", stop = [], warn = [], iban = cleanIban(at(3)), qr = isQrIban(iban), bank = bankOf(iban), ccy = at(19), type = at(27), ref = at(28).replace(/[^A-Za-z0-9]/g, "").toUpperCase(), cent2 = at(18) ? cents(at(18)) : null;
  const who = (i2) => ({ name: clip(at(i2 + 1), 70), address: at(i2) === "K" ? [at(i2 + 2), at(i2 + 3), at(i2 + 6)] : [[at(i2 + 2), at(i2 + 3)].filter(Boolean).join(" "), [at(i2 + 4), at(i2 + 5)].filter(Boolean).join(" "), at(i2 + 6)] });
  const to = who(4), by = who(20);
  if (at(1).slice(0, 2) !== "02" || at(2) !== "1" || !/^[SK]$/.test(at(4)) || !at(5) || !at(10) || at(4) === "S" && (!at(8) || !at(9)) || r.slice(11, 18).some(Boolean) || type === "NON" && ref || !/^(CHF|EUR)$/.test(ccy) || !/^(QRR|SCOR|NON)$/.test(type) || at(30) !== "EPD" || at(18) && cent2 === null) stop.push("shape");
  if (!known(iban)) stop.push("iban");
  else if (!/^(CH|LI)/.test(iban)) stop.push("country");
  else if (qr !== (type === "QRR") && !stop.includes("shape")) stop.push("pair");
  if (type === "QRR" && !validQrr(ref) || type === "SCOR" && !validRf(ref)) stop.push("ref");
  if (cent2 === 0) stop.push("zero");
  if (at(4) === "K" || at(20) === "K") warn.push("old");
  if (qr && ccy === "EUR") warn.push("euro");
  if (known(iban) && !bank) warn.push("bank");
  const info = [at(29), ...r.slice(31).filter((x2) => x2.startsWith("//"))], nr = /^\/\/S1(?:\/(?!10\/)\d\d\/(?:\\.|[^/\\])*)*\/10\/((?:\\.|[^/\\])+)/.exec(info.find((x2) => x2.startsWith("//S1")) || "");
  return { kind: "ch", name: to.name, address: to.address.filter(Boolean).join(", "), iban, account: "", bic: bank?.bic || "", bank: bank?.name || "", cent: cent2, ccy, ref, refType: type, msg: clip(at(29), 140), nr: nr ? nr[1].replace(/\\(.)/g, "$1") : "", due: "", vs: "", ss: "", ks: "", payer: [by.name, by.address.filter(Boolean).join(", ")].filter(Boolean).join(", "), qrIban: qr, other: [], stop, warn };
}
function abroadMessage(p) {
  const code = p.kind === "cz" ? ["vs", "ss", "ks"].filter((k) => /^\d{1,10}$/.test(p[k])).map((k) => `/${k.toUpperCase()}/${p[k]}`).join("") || (/^\d{1,16}$/.test(p.ref) ? p.ref : "") : p.ref, room = p.refType === "SCOR" ? 0 : code ? 139 - code.length : 140;
  return [code, room ? clip(p.msg, room) : ""].filter(Boolean).join(" ");
}

// src/bankcheck.mjs
var PROGRAMS = {
  odoo: { name: "Odoo", takes: ["camt", "csv"], camt: ["053"], src: "https://www.odoo.com/documentation/19.0/applications/finance/accounting/bank/transactions.html" },
  erpnext: { name: "ERPNext", takes: ["csv"], src: "https://github.com/frappe/erpnext/blob/version-16/erpnext/accounts/doctype/bank_statement_import/bank_statement_import.py" },
  manager: { name: "Manager", takes: ["camt", "mt940", "csv"], one: true, camt: ["052", "053"], src: "https://guides.manager.io/banking/import-bank-statements/" },
  moneybird: { name: "Moneybird", takes: ["camt", "mt940"], camt: ["053"], nl: true, src: "https://www.moneybird.nl/helpcenter/nl/articles/207567-transactiebestand-uploaden" },
  snelstart: { name: "SnelStart", takes: ["camt", "mt940"], camt: ["053"], days: 100, src: "https://kennispleinweb.snelstart.nl/nl/bankafschriften-handmatig-inlezen-in-snelstart-web" },
  quickbooks: { name: "QuickBooks Online", takes: ["csv"], rows: 999, bytes: 34e4, src: "https://quickbooks.intuit.com/learn-support/en-global/help-article/import-transactions/manually-upload-transactions-quickbooks-online/L0rE9OXBz_ROW_en" },
  xero: { name: "Xero", takes: ["csv"], one: true, rows: 99999, src: "https://central.xero.com/0/article/Import-a-CSV-bank-statement" },
  lexware: { name: "Lexware Office", takes: ["csv"], bytes: 49e5, src: "https://help.lexware.de/de-form/articles/548881-umsatze-per-csv-datei-importieren" }
};
var key = (r) => `${r.account}|${r.ccy}`;
var DATE = /^\d{4}-\d\d-\d\d$/;
var groupBy = (list2, f) => {
  const m = /* @__PURE__ */ new Map();
  for (const x2 of list2) {
    const k = f(x2);
    m.has(k) ? m.get(k).push(x2) : m.set(k, [x2]);
  }
  return m;
};
var total = (r) => r.cent + (r.fee || 0);
var before = (r) => r.balance - total(r);
var breaks = (l) => l.slice(1).flatMap((r, i2) => l[i2].balance === before(r) ? [] : [[l[i2], r, before(r) - l[i2].balance]]);
function byBalance(list2) {
  const out = [];
  let at = null;
  for (const day2 of groupBy(list2, (r) => r.date).values()) {
    const next = /* @__PURE__ */ new Map(), extra = /* @__PURE__ */ new Map(), step = (k, d) => extra.set(k, (extra.get(k) || 0) + d);
    for (const r of [...day2].reverse()) {
      const k = before(r);
      next.has(k) ? next.get(k).push(r) : next.set(k, [r]);
      step(k, 1);
      step(r.balance, -1);
    }
    const starts = [at, ...day2.map(before).filter((k) => extra.get(k) > 0), ...day2.map(before)];
    for (const k of starts) while (next.get(k)?.length) {
      const stack = [[k, null]], path2 = [];
      while (stack.length) {
        const l = next.get(stack.at(-1)[0]);
        if (l?.length) {
          const r = l.pop();
          stack.push([r.balance, r]);
        } else {
          const [, r] = stack.pop();
          if (r) path2.push(r);
        }
      }
      for (const r of path2.reverse()) out.push(r);
      if (extra.get(k) > 0) {
        extra.set(k, extra.get(k) - 1);
        if (!extra.get(k)) break;
      }
    }
    at = out.at(-1).balance;
  }
  return out;
}
function inOrder(list2) {
  const back = [...list2].reverse(), rises = (l) => l.every((r, i2) => !i2 || l[i2 - 1].date <= r.date), dated = list2.every((r) => DATE.test(r.date)), fewest = (ways) => ways.map((l) => [breaks(l).length, l]).reduce((a, b) => b[0] < a[0] ? b : a);
  const one = list2.every((r) => r.date === list2[0].date), as = dated && !one && rises(list2), des = dated && !one && rises(back), byDay = (l) => [...l].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const best = fewest([...des ? [] : [list2], ...as ? [] : [back], ...dated ? [byDay(list2), byDay(back)] : []]);
  return best[0] > 1 && dated ? fewest([best[1], byBalance(byDay(best[1]))])[1] : best[1];
}
function fromBalances(rows) {
  const statements = [], gaps = [];
  for (const list2 of groupBy(rows.filter((r) => !r.status && !r.isFee), key).values()) {
    const { account, ccy } = list2[0], sum = list2.reduce((a, r) => a + total(r), 0), days = list2.map((r) => r.date).filter((d) => DATE.test(d)).sort();
    const s = { account, ccy, open: null, close: null, sum, sig: list2.length > 1 ? list2.map((r) => [r.date, r.cent, r.name, r.text].join("~")).join("|") : "", from: days[0] || "", to: days.at(-1) || "", end: days.at(-1) || "" };
    if (list2.every((r) => r.balance !== null)) {
      const l = inOrder(list2), bad = breaks(l);
      if (bad.length > Math.max(1, list2.length / 2)) s.loose = true;
      else {
        s.open = before(l[0]);
        s.close = l.at(-1).balance;
        s.sum = s.close - s.open;
        for (const [a, b, cent2] of bad) gaps.push({ account, ccy, from: a.date, to: b.date, cent: cent2, rows: [a, b] });
      }
    }
    statements.push(s);
  }
  return { statements, gaps };
}
function read(input) {
  const text2 = decode(input);
  for (const [format, f] of READERS) {
    let r;
    try {
      r = f(text2);
    } catch {
      continue;
    }
    return { format, gaps: [], named: true, ...r };
  }
  const c = csvTable(text2);
  return { format: "csv", version: "CSV", cut: false, ...c, ...fromBalances(c.rows) };
}
function chain(list2) {
  const known2 = list2.filter((s) => s.open !== null && s.close !== null), sort = (l) => l.sort((a, b) => a.end < b.end ? -1 : a.end > b.end ? 1 : 0);
  const jumps = (l) => l.slice(1).flatMap((s, i2) => l[i2].close === s.open ? [] : [{ account: s.account, ccy: s.ccy, from: l[i2].to, to: s.from, cent: s.open - l[i2].close, rows: [] }]);
  const one = jumps(sort([...known2])), two = jumps(sort([...known2].reverse()));
  return two.length < one.length ? two : one;
}
var ODD = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]|\u00c3[\u0080-\u00bf\u0192\u201a-\u2030\u0152\u0153\u0160\u0161\u0178\u017d\u017e]|\u00e2\u201a\u00ac|\u00e2\u20ac/;
function checkBankFiles(files) {
  const parts2 = files.map(([name, data]) => {
    try {
      return { name, ...read(data) };
    } catch (e) {
      e.file = name;
      throw e;
    }
  });
  const rows = parts2.flatMap((p) => p.rows.map((r) => ({ ...r, file: p.name, line: r.line ?? null }))), booked = rows.filter((r) => r.status !== "pending"), findings = [];
  const add = (code, level, list2, more = {}) => {
    if (list2.length) findings.push({ code, level, rows: list2.filter((x2) => x2?.cent !== void 0 && x2.nr), n: list2.length, ...more });
  };
  add("cut", "bad", parts2.filter((p) => p.cut), { files: parts2.filter((p) => p.cut).map((p) => p.name) });
  for (const p of parts2) add("unread", "bad", p.unread || [], { file: p.name, lines: p.unread, format: p.format });
  const all = parts2.flatMap((p) => p.statements.map((s) => ({ ...s, csv: p.format === "csv" }))), seen = /* @__PURE__ */ new Map(), statements = [];
  for (const s of all) {
    const k = s.open === null && s.sig ? key(s) + s.sig : s.open === null || !s.sum && s.open === s.close ? /* @__PURE__ */ Symbol("one") : [s.account, s.ccy, s.open, s.close, s.sum, s.from, s.to].join("|");
    if (seen.has(k)) seen.get(k).again = (seen.get(k).again || 1) + 1;
    else {
      seen.set(k, s);
      statements.push(s);
    }
  }
  const twice = statements.filter((s) => s.again);
  add("twice", "bad", twice, { statements: twice });
  const off = statements.filter((s) => s.open !== null && s.close !== null && s.sum !== null && s.open + s.sum !== s.close);
  add("balance", "bad", off, { statements: off.map((s) => ({ ...s, diff: s.close - s.open - s.sum })) });
  const same = twice.length ? [] : [...groupBy(booked.filter((r) => !r.isFee && r.cent), (r) => [key(r), r.date, r.cent, r.name, r.iban, r.text, r.ref, r.bank || "", r.balance ?? ""].join("|")).values()].filter((l) => l.length > 1), when = (r) => r.date || r.value;
  const both = same.filter((l) => new Set(l.map((r) => r.file)).size > 1), days2 = groupBy(same, (l) => key(l[0])), like = new Set([...groupBy(booked, (r) => `${key(r)}|${r.cent}|${when(r)}`)].filter(([, l]) => new Set(l.map((r) => r.file)).size > 1).map(([k]) => k));
  const jumps = [...groupBy(statements, key).values()].flatMap(chain), early = (g) => g.from && g.to && g.to <= g.from && ((days2.get(key(g)) || []).some((l) => when(l[0]) >= g.to && when(l[0]) <= g.from) || like.has(`${key(g)}|${-g.cent}|${g.to}`) || like.has(`${key(g)}|${-g.cent}|${g.from}`));
  const over = jumps.filter(early), gaps = [...parts2.flatMap((p) => p.gaps), ...jumps.filter((g) => !early(g)).map((g) => g.to && g.to < g.from ? { ...g, from: g.to, to: g.from } : g)];
  const own = groupBy(booked.filter((r) => !r.isFee && r.cent && DATE.test(when(r))), key), blind = new Set(statements.filter((s) => s.open === null).map(key));
  const covers = ([k, groups]) => {
    const per2 = groupBy(own.get(k) || [], (r) => r.file), sound = !blind.has(k), pairs = /* @__PURE__ */ new Map();
    for (const l of groups) {
      const f = [...new Set(l.map((r) => r.file))];
      for (let i2 = 0; i2 < f.length; i2++) for (let j = i2 + 1; j < f.length; j++) pairs.set(`${f[i2]}\0${f[j]}`, [f[i2], f[j]]);
    }
    return [...pairs.values()].some(([a, b]) => {
      const x2 = per2.get(a), y = per2.get(b);
      if (!x2 || !y) return false;
      const edge = (z) => z.reduce(([p, q], r) => [when(r) < p ? when(r) : p, when(r) > q ? when(r) : q], ["9", ""]), [p1, q1] = edge(x2), [p2, q2] = edge(y), from = p1 > p2 ? p1 : p2, to = q1 < q2 ? q1 : q2;
      const [s1, s2] = [x2, y].map((z) => groupBy(z.filter((r) => when(r) >= from && when(r) <= to), (r) => `${when(r)}|${r.cent}`)), size = (m) => [...m.values()].reduce((n, g) => n + g.length, 0);
      const shared = [...s1].flatMap(([d, g]) => g.slice(0, s2.get(d)?.length || 0));
      return shared.length >= 0.9 * Math.min(size(s1), size(s2)) && !(sound && shared.reduce((n, r) => n + r.cent, 0));
    });
  };
  if (gaps.length) findings.push({ code: "gap", level: "bad", rows: gaps.flatMap((g) => g.rows), n: gaps.length, gaps });
  const loose = statements.filter((s) => s.loose);
  add("column", "look", loose);
  add("nodate", "bad", booked.filter((r) => !DATE.test(r.date || r.value)));
  const per = groupBy(statements, (s) => s.account), wrong = new Set([...off, ...gaps, ...over, ...loose].map(key));
  const accounts = [...groupBy(rows, key).values()].map((l) => {
    const st = (per.get(l[0].account) || []).filter((s) => (s.ccy || l[0].ccy) === l[0].ccy), b = l.filter((r) => r.status !== "pending"), days3 = b.map((r) => r.date || r.value).filter((d) => DATE.test(d)).sort(), known2 = st.filter((s) => s.open !== null && s.close !== null && s.sum !== null).sort((x2, y) => x2.end < y.end ? -1 : x2.end > y.end ? 1 : 0);
    const bad = wrong.has(key(l[0])), sum = (f) => b.filter(f).reduce((a, r) => a + r.cent, 0);
    return { account: l[0].account, ccy: l[0].ccy, count: b.filter((r) => !r.isFee).length, in: sum((r) => r.cent > 0), out: sum((r) => r.cent < 0), from: days3[0] || "", to: days3.at(-1) || "", open: known2[0]?.open ?? null, close: known2.at(-1)?.close ?? null, balance: bad ? "off" : known2.length && known2.length === st.length ? "ok" : "none" };
  });
  if (accounts.length > 1) findings.push({ code: "accounts", level: "look", rows: [], n: accounts.length });
  const lap = !twice.length && (over.length || [...groupBy(both, (l) => key(l[0]))].some(covers));
  if (lap) findings.push({ code: "overlap", level: "bad", rows: both.map((l) => l[0]), n: both.length || over.length, gaps: over });
  add("double", "look", (lap ? same.filter((l) => !both.includes(l)) : same).flat());
  const named2 = new Set(parts2.filter((p) => p.named).map((p) => p.name)), real = booked.filter((r) => named2.has(r.file) && !r.isFee);
  add("nodesc", "look", real.filter((r) => !r.text || r.empty));
  add("chars", "look", booked.filter((r) => ODD.test([r.name, r.text, r.ref].join(" "))));
  add("pending", "info", rows.filter((r) => r.status === "pending"));
  add("reversal", "info", rows.filter((r) => r.status === "reversal"));
  const days = booked.map((r) => r.date || r.value).filter((d) => DATE.test(d)).sort(), rank = { bad: 0, look: 1, info: 2 };
  findings.sort((a, b) => rank[a.level] - rank[b.level]);
  return { formats: [...new Set(parts2.map((p) => p.format))], versions: [...new Set(parts2.map((p) => p.version).filter(Boolean))], count: booked.filter((r) => !r.isFee).length, from: days[0] || "", to: days.at(-1) || "", accounts, rows, findings, noname: real.filter((r) => !r.name).length };
}
var LAND = /^[A-Z]{2}\d\d/;
function checkFor(report, id) {
  const p = PROGRAMS[id], has = (c) => report.findings.some((f) => f.code === c), reasons = [], csv = p.takes.includes("csv"), native = report.formats.every((f) => p.takes.includes(f));
  if (!native) reasons.push(id === "erpnext" && report.formats.includes("mt940") ? "erp15" : "format");
  else if (report.formats.includes("csv")) reasons.push("columns");
  if (p.camt && report.versions.some((v) => /camt\./.test(v) && !p.camt.some((k) => v.includes(`camt.${k}`)))) reasons.push(p.camt.length > 1 ? "no054" : "only053");
  const mt = report.formats.includes("mt940"), RULE = { nlbank: (a) => p.nl && mt && LAND.test(a.account) && !a.account.startsWith("NL"), ccy: (a) => a.ccy !== "EUR" && (id === "snelstart" || id === "moneybird" && mt), rabo: (a) => id === "snelstart" && mt && /^NL\d\dRABO/.test(a.account) };
  const not = report.accounts.filter((a) => Object.values(RULE).some((f) => f(a)));
  for (const [c, f] of Object.entries(RULE)) if (report.accounts.some(f)) reasons.push(c);
  if (p.nl && mt && report.accounts.some((a) => !LAND.test(a.account))) reasons.push("nlmaybe");
  if (p.takes.includes("mt940") && report.versions.includes("MT942")) reasons.push("mt942");
  if (p.one && report.accounts.length > 1) reasons.push("one");
  if (id === "lexware" && (has("nodesc") || report.noname)) reasons.push("empty");
  if (id === "manager" && report.rows.some((r) => r.empty)) reasons.push("oldmanager");
  if (p.rows && report.accounts.some((a) => a.count > p.rows)) reasons.push("rows");
  if (p.days && report.from && (Date.parse(report.to) - Date.parse(report.from)) / 864e5 > p.days) reasons.push("long");
  const bad = report.findings.some((f) => f.level === "bad"), refused = reasons.some((r) => ["format", "only053", "no054"].includes(r)) || not.length === report.accounts.length;
  return { ok: !bad && reasons.length && reasons.every((r) => ["columns", "nlmaybe", "mt942"].includes(r)) ? null : !reasons.length && !bad, reasons, make: ["cut", "twice", "overlap"].some(has) ? null : csv ? "csv" : new Set(report.accounts.map((a) => a.account)).size > 1 && !refused ? "split" : null, not: not.map((a) => a.account) };
}
var isAccount = (a) => {
  const s = cleanIban(a).replace(/\//g, ""), n = s.replace(/\D/g, "").length;
  return s.length <= 34 && /^[A-Z]{0,2}\d[A-Z0-9]*$/.test(s) && n >= 6 && n * 2 >= s.length - 8;
};
var inName = (a) => isAccount(a) ? cleanIban(a).replace(/[^A-Z0-9]/g, "") : "account";
var unique = (files) => {
  const n = /* @__PURE__ */ new Map();
  return files.map((f) => {
    const k = (n.get(f.name) || 0) + 1;
    n.set(f.name, k);
    return k > 1 ? { ...f, name: f.name.replace(/(\.\w+)$/, `_${k}$1`) } : f;
  });
};
var eu = (d) => d.split("-").reverse();
var amount = (c) => (c / 100).toFixed(2);
var uniq = (...l) => l.filter((x2, i2) => x2 && !l.slice(0, i2).some((y) => y && y.includes(x2))).join(" ");
var LAYOUT = {
  odoo: { head: ["Date", "Label", "Partner Name", "Bank Account Number", "Amount"], row: (r) => [r.day, r.label, r.name, r.iban, amount(r.cent)] },
  erpnext: { head: ["Date", "Deposit", "Withdrawal", "Description", "Reference Number", "Bank Account", "Currency"], row: (r) => [r.day, r.cent > 0 ? amount(r.cent) : "", r.cent < 0 ? amount(-r.cent) : "", r.full, r.ref, r.account, r.ccy] },
  manager: { head: ["Date", "Description", "Reference", "Amount"], row: (r) => [r.day, r.full, r.ref, amount(r.cent)] },
  quickbooks: { head: ["Date", "Description", "Amount"], row: (r) => [eu(r.day).join("/"), r.full, amount(r.cent)] },
  xero: { head: ["Date", "Amount", "Payee", "Description", "Reference"], row: (r) => [eu(r.day).join("/"), amount(r.cent), r.name, r.label, r.ref] },
  lexware: { sep: ";", head: ["Buchungsdatum", "Auftraggeber/Empfänger", "Verwendungszweck", "Betrag"], row: (r) => [eu(r.day).join("."), r.name || "Unbekannt", r.label, amount(r.cent).replace(".", ",")], none: "Ohne Verwendungszweck" }
};
var cell = (v, sep) => {
  const s = String(v ?? "").replace(/[\r\n\t]+/g, " ").replace(/^(?=[=+@]|-(?!\d+[.,]\d\d$))|(?=[=+@-])(?<=[;,][\s"']*)/g, " ");
  return s.includes(sep) || /["]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function makeCsv(report, id, { perFile = 0 } = {}) {
  const l = LAYOUT[id], p = PROGRAMS[id], sep = l.sep || ",", max2 = Math.min(perFile || Infinity, p.rows || Infinity), size = (s) => new TextEncoder().encode(s).length, files = [];
  for (const list2 of groupBy(report.rows.filter((r) => r.cent && r.status !== "pending" && /^\d{4}-/.test(r.date || r.value)), key).values()) {
    const chunks = [[]];
    let bytes = 0;
    for (const r of list2) {
      const label = uniq(r.text, r.ref) || l.none || r.name || "No description", line = l.row({ ...r, day: r.date || r.value, label, full: [r.name, uniq(r.text, r.ref)].filter(Boolean).join(" - ") || "No description" }).map((v) => cell(v, sep)).join(sep), n = size(line) + 2;
      if (chunks.at(-1).length >= max2 || p.bytes && bytes + n > p.bytes) {
        chunks.push([]);
        bytes = 0;
      }
      chunks.at(-1).push(line);
      bytes += n;
    }
    chunks.forEach((c, i2) => files.push({ name: `${id}-${[list2[0].account ? inName(list2[0].account) : "bank", list2[0].ccy.replace(/[^A-Z]/g, ""), ...chunks.length > 1 ? [String(i2 + 1).padStart(2, "0")] : []].join("-")}.csv`, rows: c.length, text: [l.head.join(sep), ...c].join("\r\n") + "\r\n" }));
  }
  return unique(files);
}
function splitByAccount(input) {
  const text2 = decode(input), out = /* @__PURE__ */ new Map(), put = (a, s) => out.set(a, (out.get(a) || "") + s);
  if (/<(?:[\w-]+:)?BkToCstmr/.test(text2)) {
    const ends = [...text2.matchAll(/<(\/?)((?:[\w-]+:)?(?:Stmt|Rpt|Ntfctn))>\s*/g)];
    if (!ends.length || !ends.at(-1)[1]) return [];
    const last = new Map(ends.map((e, i2) => e[1] ? [e[2], i2] : ["", -1])), hits = [];
    for (let i2 = 0; i2 < ends.length; i2++) {
      const [, shut, name] = ends[i2];
      if (shut || !(last.get(name) > i2)) continue;
      let j = i2 + 1;
      while (!ends[j][1] || ends[j][2] !== name) j++;
      hits.push({ index: ends[i2].index, 0: text2.slice(ends[i2].index, ends[j].index + ends[j][0].length) });
      i2 = j;
    }
    if (!hits.length) return [];
    const before2 = text2.slice(0, hits[0].index).replace(/^(\ufeff?<\?xml[^>]*encoding=["'])[^"']+/i, "$1UTF-8"), after = text2.slice(hits.at(-1).index + hits.at(-1)[0].length);
    for (const h of hits) put(camtRows(`<Document><BkToCstmrStmt>${h[0]}</BkToCstmrStmt></Document>`).accounts[0] || "bank", h[0]);
    return [...out].map(([account, s]) => ({ account, name: `camt-${inName(account)}.xml`, text: before2 + s + after }));
  }
  const lines = text2.match(/[^\n]*\n|[^\n]+$/g) || [], top = lines.findIndex((r) => /^\s*:20:/.test(r));
  if (top < 0) return [];
  const blocks2 = [];
  let head = lines.slice(0, top).join(""), wait = head, now = null;
  for (const r of lines.slice(top)) {
    if (/^\s*:20:/.test(r)) {
      if (now) blocks2.push(now);
      now = { own: wait, body: r, done: false };
      wait = "";
    } else if (now.done && !/^\s*:\d\d/.test(r)) wait += r;
    else {
      now.body += r;
      if (/^-/.test(r)) now.done = true;
    }
  }
  blocks2.push(now);
  const shared = blocks2.length > 1 && blocks2.slice(1).every((b) => !b.own.trim()) ? head : "";
  for (const b of blocks2) {
    const a = mt940Rows(b.body + "\n").accounts[0] || "bank";
    put(a, (shared ? out.has(a) ? "" : shared : b.own) + b.body.replace(/([^\n])$/, "$1\r\n"));
  }
  return [...out].map(([account, s]) => ({ account, name: `mt940-${inName(account)}.sta`, text: s }));
}

// src/index.mjs
var IBAN_ERROR = { empty: "IBAN is missing", format: "This is not an IBAN", country: "IBAN is not from a SEPA country", length: "IBAN has the wrong length for its country", checksum: "IBAN check digits are wrong: there is a typing mistake in it" };
function createPayment({ name, iban, amount: amount2, reference = "", bic = "" }) {
  const state = checkIban(iban), who = clip(name, 70), open = amount2 === null, cent2 = open ? null : parseAmount(typeof amount2 === "number" ? amount2.toFixed(2) : amount2), swift = String(bic ?? "").replace(/\s/g, "").toUpperCase();
  if (state !== "ok") throw new Error(IBAN_ERROR[state]);
  if (!who) throw new Error("Name of the receiver is missing");
  if (!open && !cent2) throw new Error("Amount must be between 0.01 and 999999999.99 euro");
  if (swift ? !isBic(swift) : needsBic(iban)) throw new Error(swift ? "This is not a BIC: it has 8 or 11 characters" : `Accounts in ${cleanIban(iban).slice(0, 2)} need the BIC of the bank in the code`);
  const b = { name: who, iban: cleanIban(iban), bic: swift, cent: cent2, ref: clip(reference, 140) };
  return { name: b.name, iban: b.iban, bic: swift, cent: cent2, reference: b.ref, payload: epc(b) };
}
var matrix = (text2) => {
  const q = qrcode_default(0, "M");
  q.addData(unescape(encodeURIComponent(text2)), "Byte");
  q.make();
  return q;
};
function qrPng(payload, scale = 8) {
  const q = matrix(payload), n = q.getModuleCount(), size = (n + 8) * scale, line = Math.ceil(size / 8), raw = Buffer.alloc((line + 1) * size, 255);
  for (let y = 0; y < size; y++) {
    raw[y * (line + 1)] = 0;
    for (let x2 = 0; x2 < size; x2++) {
      const r = Math.floor(y / scale) - 4, c = Math.floor(x2 / scale) - 4;
      if (r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c)) raw[y * (line + 1) + 1 + (x2 >> 3)] &= ~(128 >> (x2 & 7));
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size);
  head.writeUInt32BE(size, 4);
  head[8] = 1;
  return Buffer.concat([Buffer.from("PNG\r\n\n", "latin1"), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
function crc(b) {
  let c = ~0;
  for (const v of b) {
    c ^= v;
    for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 3988292384 : c >>> 1;
  }
  return ~c >>> 0;
}
var EXT = [".xml", ".csv", ".txt", ".sta", ".swi", ".940", ".gpc", ".abo", ".mt940", ".053", ".c53", ".tab"];
function parts(input) {
  if (typeof input === "string" || input[0] !== 80 || input[1] !== 75) return [input];
  let size = 0;
  return Object.values(unzipSync(input, { filter: (z) => {
    if (!EXT.some((e) => z.name.toLowerCase().endsWith(e)) || /(^|\/)(\._|__MACOSX|readme|leesmij|liesmich)/i.test(z.name)) return false;
    if ((size += z.originalSize) > 6e7) throw new Error("The files in this zip are larger than 60 MB together");
    return true;
  } }));
}
var formats = (all) => [...new Set(all.map((r) => r.format))].join(" + ");
function statementRows2(input) {
  const all = parts(input).map(statementRows);
  if (!all.length) throw new Error("format");
  return { format: formats(all), rows: all.flatMap((r) => r.rows), accounts: [...new Set(all.flatMap((r) => r.accounts))] };
}
function readBankFile2(input) {
  const all = parts(input).map(readBankFile);
  if (!all.length) throw new Error("columns");
  return { format: formats(all), count: all.reduce((n, r) => n + r.count, 0), credits: all.flatMap((r) => r.credits) };
}

// src/invoices.mjs
import { readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { inflateSync as inflateSync2 } from "node:zlib";

// src/sepa.mjs
function boom(xml) {
  const x2 = String(xml).replace(/^\uFEFF/, "");
  if (/<!DOCTYPE|<!ENTITY/i.test(x2)) throw new Error("xml");
  if ([["<!--", "-->"], ["<![CDATA[", "]]>"], ["<?", "?>"]].some(([a, b]) => x2.lastIndexOf(a) > x2.lastIndexOf(b))) throw new Error("xml");
  const top = { n: "", a: "", k: [], t: "" }, pad = [top];
  let na = 0, n1 = 0;
  for (const m of x2.matchAll(/<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<(\/?)([^\s/<>"']+)((?:\s(?:"[^"<]*"|'[^'<]*'|[^"'<>])*?)?)(\/?)>/g)) {
    if (++n1 > 5e5) throw new Error("xml");
    const nu = pad.at(-1);
    nu.t += ent2(x2.slice(na, m.index));
    na = m.index + m[0].length;
    if (m[1] !== void 0) nu.t += m[1];
    else if (m[3]) {
      const n = m[3].split(":").pop();
      if (m[2]) {
        if (pad.length < 2 || nu.n !== n) throw new Error("xml");
        pad.pop();
      } else {
        const e = { n, a: m[4], k: [], t: "" };
        nu.k.push(e);
        if (!m[5]) pad.push(e);
        if (pad.length > 60) throw new Error("xml");
      }
    }
  }
  if (pad.length !== 1 || top.k.length !== 1) throw new Error("xml");
  return top.k[0]?.n === "StandardBusinessDocument" ? top.k[0].k.find((y) => /^(Invoice|CreditNote|CrossIndustryInvoice)$/.test(y.n)) ?? top.k[0] : top.k[0];
}
var ent2 = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|quot|apos|amp));/gi, (_, h, d, w) => w ? { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" }[w.toLowerCase()] : String.fromCodePoint(h ? parseInt(h, 16) : +d));
var alle = (e, pad) => pad.split("/").reduce((l, n) => l.flatMap((y) => y.k.filter((k) => k.n === n)), e ? [e] : []);
var een = (e, pad) => alle(e, pad)[0];
var tekst = (e, pad, n = 300) => clip(een(e, pad)?.t, n);
var cent = (s) => /^\s*[+-]?(\d+\.?\d*|\.\d+)\s*$/.test(s) ? Math.round(Number(s) * 100) : NaN;
var munt = (e) => /\bcurrencyID\s*=\s*["']\s*([^"'\s]+)/.exec(e?.a ?? "")?.[1] ?? "";
var dag = (s) => /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : /^\d{4}-\d\d-\d\d/.test(s) ? s.slice(0, 10) : "";
var OVER = /* @__PURE__ */ new Set(["1", "30", "31", "42", "57", "58", "97", "ZZZ", ""]);
function eFactuur(xml, r = boom(xml)) {
  let f;
  if (r.n === "CrossIndustryInvoice") {
    const T = een(r, "SupplyChainTradeTransaction"), S = een(T, "ApplicableHeaderTradeSettlement"), M = alle(S, "SpecifiedTradeSettlementPaymentMeans"), V = een(T, "ApplicableHeaderTradeAgreement/SellerTradeParty");
    const over = (k) => M.find((y) => een(y, `PayeePartyCreditorFinancialAccount/${k}`) && OVER.has(tekst(y, "TypeCode"))), m = over("IBANID") ?? over("ProprietaryID") ?? M[0], som = een(S, "SpecifiedTradeSettlementHeaderMonetarySummation");
    f = {
      nr: tekst(r, "ExchangedDocument/ID"),
      type: tekst(r, "ExchangedDocument/TypeCode"),
      date: dag(tekst(r, "ExchangedDocument/IssueDateTime/DateTimeString")),
      seller: tekst(V, "Name"),
      payee: tekst(S, "PayeeTradeParty/Name"),
      acc: tekst(m, "PayeePartyCreditorFinancialAccount/AccountName"),
      iban: tekst(m, "PayeePartyCreditorFinancialAccount/IBANID") || tekst(m, "PayeePartyCreditorFinancialAccount/ProprietaryID"),
      bic: tekst(m, "PayeeSpecifiedCreditorFinancialInstitution/BICID"),
      code: tekst(m, "TypeCode"),
      ref: tekst(S, "PaymentReference"),
      ccy: tekst(S, "InvoiceCurrencyCode"),
      munt: munt(een(som, "DuePayableAmount")),
      codes: M.map((y) => tekst(y, "TypeCode")),
      rek: M.map((y) => tekst(y, "PayeePartyCreditorFinancialAccount/IBANID") || tekst(y, "PayeePartyCreditorFinancialAccount/ProprietaryID")),
      machtiging: tekst(S, "SpecifiedTradePaymentTerms/DirectDebitMandateID"),
      cent: cent(een(som, "DuePayableAmount")?.t ?? ""),
      total: cent(een(som, "GrandTotalAmount")?.t ?? ""),
      due: dag(alle(S, "SpecifiedTradePaymentTerms/DueDateDateTime/DateTimeString").map((y) => y.t.trim())[0] ?? "")
    };
  } else if (r.n === "Invoice" || r.n === "CreditNote") {
    const M = alle(r, "PaymentMeans"), m = M.find((y) => een(y, "PayeeFinancialAccount/ID") && OVER.has(tekst(y, "PaymentMeansCode"))) ?? M[0], V = een(r, "AccountingSupplierParty/Party"), som = een(r, "LegalMonetaryTotal");
    f = {
      nr: tekst(r, "ID"),
      type: r.n === "CreditNote" ? "381" : tekst(r, "InvoiceTypeCode"),
      date: dag(tekst(r, "IssueDate")),
      seller: tekst(V, "PartyLegalEntity/RegistrationName") || tekst(V, "PartyName/Name"),
      payee: tekst(r, "PayeeParty/PartyName/Name"),
      acc: tekst(m, "PayeeFinancialAccount/Name"),
      iban: tekst(m, "PayeeFinancialAccount/ID"),
      bic: tekst(m, "PayeeFinancialAccount/FinancialInstitutionBranch/ID"),
      code: tekst(m, "PaymentMeansCode"),
      ref: tekst(m, "PaymentID"),
      ccy: tekst(r, "DocumentCurrencyCode"),
      munt: munt(een(som, "PayableAmount")),
      codes: M.map((y) => tekst(y, "PaymentMeansCode")),
      rek: M.map((y) => tekst(y, "PayeeFinancialAccount/ID")),
      machtiging: M.map((y) => tekst(y, "PaymentMandate/ID")).find(Boolean),
      cent: cent(een(som, "PayableAmount")?.t ?? ""),
      total: cent(een(som, "TaxInclusiveAmount")?.t ?? ""),
      due: dag(tekst(r, "DueDate") || tekst(m, "PaymentDueDate"))
    };
  } else throw new Error("factuur");
  if (!Number.isFinite(f.cent) || !f.ccy) throw new Error("factuur");
  const incasso = f.machtiging || f.codes.some((c) => /^(49|59)$/.test(c));
  const soort = /^(81|83|261|262|296|308|381|396|420|458|502|503|532)$/.test(f.type) || f.cent < 0 ? "credit" : f.cent === 0 ? "nul" : incasso ? "incasso" : !OVER.has(f.code) ? "anders" : f.ccy !== "EUR" || f.munt && f.munt !== "EUR" ? "valuta" : "betaal";
  return { nr: f.nr, seller: f.seller, name: clip(f.acc || f.payee || f.seller, 70), iban: /^[A-Z]{2}\d{2}/.test(cleanIban(f.iban)) ? cleanIban(f.iban) : String(f.iban ?? "").trim(), bic: cleanIban(f.bic), cent: f.cent, ccy: f.munt || f.ccy, ref: clip(f.ref || f.nr, 140), due: f.due, date: f.date, code: f.code, total: f.total, soort, meer: new Set(f.rek.map(cleanIban).filter(Boolean)).size > 1 };
}
function keur(rijen, eigen = "") {
  const gezien = /* @__PURE__ */ new Map(), zelf = cleanIban(eigen);
  return rijen.map((r, i2) => {
    const mis = [!schoon(r.name).length && "naam", checkIban(r.iban) !== "ok" ? "iban" : cleanIban(r.iban) === zelf ? "eigen" : needsBic(r.iban) && !isBic(r.bic || "") && "bic", !(Number.isInteger(r.cent) && r.cent > 0 && r.cent <= 99999999999) && "bedrag"].filter(Boolean);
    const k = [cleanIban(r.iban), r.cent, schoon(r.ref).toUpperCase()].join("|"), eerder = gezien.get(k);
    if (eerder === void 0) gezien.set(k, i2);
    return { mis, dubbel: eerder ?? -1 };
  });
}
var NAAR = { ä: "ae", ö: "oe", ü: "ue", Ä: "Ae", Ö: "Oe", Ü: "Ue", ß: "ss", æ: "ae", Æ: "Ae", ø: "o", Ø: "O", å: "a", Å: "A", ł: "l", Ł: "L", đ: "d", Đ: "D", ð: "d", þ: "th", œ: "oe", Œ: "Oe", ı: "i", "&": "+", "’": "'", "‘": "'", "´": "'", "`": "'", "–": "-", "—": "-", _: "-", "€": "EUR" };
var schoon = (s, n = 70) => clip([...String(s ?? "").normalize("NFC")].map((c) => NAAR[c] ?? c).join("").normalize("NFD").replace(new RegExp("\\p{M}", "gu"), "").replace(/[^A-Za-z0-9/\-?:().,'+ ]/g, " ").replace(/\/{2,}/g, "/"), n).replace(/^[/ ]+|[/ ]+$/g, "");
var VORM = /^(gmbh|mbh|ohg|kg|ag|ug|se|eg|ev|co|ltd|llc|inc|bv|nv|vof|sa|sarl|sas|srl|spa|und|and|the|van|der|den|de|von|en|et)$/;
var andereNaam = (a, b) => {
  const w = (s) => (schoon(s, 300).toLowerCase().replace(/\./g, "").match(/[a-z0-9]{2,}/g) ?? []).filter((y) => !VORM.test(y)), [m, n] = [w(a), w(b)].sort((x2, y) => x2.length - y.length);
  return !!a && !!b && schoon(a).toLowerCase() !== schoon(b).toLowerCase() && (!m.length || !m.every((y) => n.includes(y)));
};
var verlies = (s) => [...String(s ?? "").normalize("NFD").replace(new RegExp("\\p{M}", "gu"), "")].some((c) => new RegExp("\\p{L}", "u").test(c) && !NAAR[c] && !/[A-Za-z]/.test(c));
var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var geld = (c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;
var ogm = (ref) => {
  const d = String(ref ?? "").replace(/[+*/\s]/g, "");
  return /^\d{12}$/.test(d) && (Number(d.slice(0, 10)) % 97 || 97) === Number(d.slice(10)) ? d : "";
};
var totaal = (rijen) => rijen.reduce((s, r) => s + r.cent, 0);
function werkdag(d) {
  const x2 = /* @__PURE__ */ new Date(`${d}T12:00:00Z`);
  while ([0, 6].includes(x2.getUTCDay())) x2.setUTCDate(x2.getUTCDate() + 1);
  return x2.toISOString().slice(0, 10);
}
function pain001({ van, rijen, dag: wanneer, id, nu = /* @__PURE__ */ new Date(), versie = "09" }) {
  if (!rijen.length) throw new Error("leeg");
  if (!schoon(van.name)) throw new Error("vanNaam");
  if (checkIban(van.iban) !== "ok") throw new Error("vanIban");
  if (keur(rijen, van.iban).some((k) => k.mis.length)) throw new Error("rij");
  if (!/^\d{4}-\d\d-\d\d$/.test(wanneer)) throw new Error("dag");
  const nieuw = versie === "09", BIC = nieuw ? "BICFI" : "BIC", ns = `urn:iso:std:iso:20022:tech:xsd:pain.001.001.${versie}`, n = rijen.length, som = geld(totaal(rijen));
  const mid = schoon(id ?? `BH-${nu.toISOString().replace(/\D/g, "").slice(0, 14)}`, 35);
  const bank = (bic) => `<FinInstnId>${isBic(bic || "") ? `<${BIC}>${bic}</${BIC}>` : "<Othr><Id>NOTPROVIDED</Id></Othr>"}</FinInstnId>`;
  const vast = (wie, ref) => `<RmtInf><Strd><CdtrRefInf><Tp><CdOrPrtry><Cd>SCOR</Cd></CdOrPrtry><Issr>${wie}</Issr></Tp><Ref>${ref}</Ref></CdtrRefInf></Strd></RmtInf>`;
  const kenmerk = ({ ref, iban }) => {
    const s = schoon(ref, 140), be = /^BE/i.test(cleanIban(iban)) && ogm(ref);
    return !s ? "" : be ? vast("BBA", be) : validRf(s) ? vast("ISO", cleanIban(s)) : `<RmtInf><Ustrd>${esc(s)}</Ustrd></RmtInf>`;
  };
  const post = (r, i2) => `<CdtTrfTxInf><PmtId><EndToEndId>${mid.slice(0, 30)}-${i2 + 1}</EndToEndId></PmtId><Amt><InstdAmt Ccy="EUR">${geld(r.cent)}</InstdAmt></Amt>${isBic(r.bic || "") ? `<CdtrAgt>${bank(r.bic)}</CdtrAgt>` : ""}<Cdtr><Nm>${esc(schoon(r.name))}</Nm></Cdtr><CdtrAcct><Id><IBAN>${cleanIban(r.iban)}</IBAN></Id></CdtrAcct>${kenmerk(r)}</CdtTrfTxInf>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="${ns}"><CstmrCdtTrfInitn><GrpHdr><MsgId>${mid}</MsgId><CreDtTm>${nu.toISOString().slice(0, 19)}</CreDtTm><NbOfTxs>${n}</NbOfTxs><CtrlSum>${som}</CtrlSum><InitgPty><Nm>${esc(schoon(van.name))}</Nm></InitgPty></GrpHdr>
<PmtInf><PmtInfId>${mid.slice(0, 33)}-1</PmtInfId><PmtMtd>TRF</PmtMtd><BtchBookg>true</BtchBookg><NbOfTxs>${n}</NbOfTxs><CtrlSum>${som}</CtrlSum><PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl></PmtTpInf><ReqdExctnDt>${nieuw ? `<Dt>${wanneer}</Dt>` : wanneer}</ReqdExctnDt><Dbtr><Nm>${esc(schoon(van.name))}</Nm></Dbtr><DbtrAcct><Id><IBAN>${cleanIban(van.iban)}</IBAN></Id></DbtrAcct><DbtrAgt>${bank(van.bic)}</DbtrAgt><ChrgBr>SLEV</ChrgBr>
${rijen.map(post).join("\n")}
</PmtInf></CstmrCdtTrfInitn></Document>
`;
}

// src/invoices.mjs
var path = (p) => resolve(String(p ?? "").replace(/^~(?=[\\/])/, homedir()));
var OK = [".xml", ".pdf"];
function pdfXml(bytes) {
  const s = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString("latin1"), out = [];
  let past = 0, n = 0, room = 6e7;
  for (const m of s.matchAll(/\/EmbeddedFile\b|\/Subtype\s*\/(?:text|application)#2[Ff]xml\b/g)) {
    if (m.index < past) continue;
    if (++n > 200 || out.length > 2 || room <= 0) break;
    const near = s.slice(m.index, m.index + 4e3), st = /\bstream\r?\n/.exec(near);
    if (!st || near.slice(0, st.index).includes("endobj")) continue;
    const head = s.slice(Math.max(0, m.index - 4e3), m.index), dict = head.slice(head.lastIndexOf(" obj") + 1) + near.slice(0, st.index);
    const from = m.index + st.index + st[0].length, end = s.indexOf("endstream", from);
    if (end < 0) break;
    past = end;
    let raw = Buffer.from(s.slice(from, end), "latin1");
    if (/\/FlateDecode\b/.test(dict)) try {
      raw = inflateSync2(raw, { maxOutputLength: 2e7 });
    } catch (e) {
      if (e.code === "ERR_BUFFER_TOO_LARGE") room -= 2e7;
      continue;
    }
    room -= raw.length;
    if (/<(?:[\w-]+:)?(CrossIndustryInvoice|Invoice|CreditNote)[\s>]/.test(raw.toString("latin1"))) out.push(new Uint8Array(raw));
  }
  return out;
}
function list(paths, skipped = []) {
  const all = paths.flatMap((x2) => {
    const p = realpathSync(path(x2));
    return statSync(p).isDirectory() ? readdirSync(p).sort().map((f) => join(p, f)).filter((f) => {
      const s = statSync(f, { throwIfNoEntry: false }), ok = s?.isFile() && OK.includes(extname(f).toLowerCase());
      if (!ok) skipped.push({ from: basename(f), why: s?.isDirectory() ? "folder, not opened" : "not an .xml or .pdf file" });
      return ok;
    }) : [p];
  });
  for (const p of all) if (!OK.includes(extname(p).toLowerCase())) throw new Error(`Not an invoice file: ${basename(p)}. Allowed: ${OK.join(" ")}`);
  return [...new Set(all)];
}
function readInvoice(p) {
  const file = basename(p);
  if (statSync(p).size > 2e7) return { file, problem: "larger than 20 MB" };
  const bytes = new Uint8Array(readFileSync(p)), pdf = bytes[0] === 37 && bytes[1] === 80;
  const all = (pdf ? pdfXml(bytes) : [bytes]).flatMap((x2) => {
    try {
      return [eFactuur(decode(x2))];
    } catch {
      return [];
    }
  });
  if (new Set(all.map((f) => [f.nr, f.cent, f.iban].join("|"))).size > 1) return { file, problem: "two different invoices inside this PDF: pay these by hand" };
  if (all.length) return { file, invoice: all[0] };
  return { file, problem: pdf ? "no readable e-invoice inside this PDF: read the page itself. For a payment file, give its details under payments" : "not a readable e-invoice" };
}

// src/mcp.mjs
var { version } = JSON.parse(readFileSync2(new URL("../package.json", import.meta.url), "utf8"));
var LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
var MODERN = "2026-07-28";
var VERSIONS = [MODERN, ...LEGACY];
var INFO = { name: "billhaven", title: "BillHaven", version };
var CAPS = { tools: {} };
var KEY = "io.modelcontextprotocol/";
var INSTRUCTIONS = "Euro bank payments in the SEPA area. Copy IBAN, name and amount from the bill itself and never guess an account number. These tools do not move money: the person pays in their own bank. To see which invoices were paid, use match_payments, which returns only the matches and keeps the rest of the bank statement out of the conversation. To pay many invoices at once, use make_payment_file: it reads the e-invoices itself, so no account number is retyped. Before a bank file goes into an accounting program, use check_bank_file: it finds missing and double bookings and returns no names.";
var euro = (cent2) => (cent2 / 100).toFixed(2);
var text = (data, extra = []) => ({ content: [...extra, { type: "text", text: JSON.stringify(data, null, 1) }], structuredContent: data });
var str = (description, more = {}) => ({ type: "string", description, ...more });
var FOUND = {
  cut: "the file stops halfway: bookings can be missing. Download it from the bank again",
  unread: "bookings with a date but no amount that can be read",
  twice: "the same statement is in here twice: import it once",
  balance: "the bookings do not add up to the closing balance: one is missing or there is one too many",
  gap: "a piece is missing: the balance jumps without a booking. Download the days in between as well",
  nodate: "bookings without a date: left out of the files this tool writes",
  column: "the balance column does not follow the bookings, so a missing booking cannot be seen: compare the last balance with the bank",
  overlap: "these files overlap: the same days are in more than one file. Import each day once. Are they two different accounts? Then check each file on its own",
  accounts: "more than one account or currency in here: many programs put everything on one account",
  double: "bookings that are exactly the same. That can be right, for example two equal card payments: ask the person",
  nodesc: "bookings without a description",
  chars: "bookings with broken characters: the file was saved with the wrong character set",
  pending: "rows that are not booked or were refused: left out of the totals",
  reversal: "corrections by the bank that cancel an earlier booking"
};
var WHYNOT = {
  format: "does not take this format",
  erp15: "reads MT940 from version 16. Version 15 needs the CSV",
  one: "puts one file on one account: make a file per account",
  ccy: "does not take a file with another currency than the euro",
  rabo: "takes only CAMT.053 from Rabobank",
  columns: "takes CSV, but only with columns it knows, and this tool cannot tell if it knows these. The file from save_in has the columns it asks for",
  only053: "names only CAMT.053, and this is another kind of CAMT file: download CAMT.053 at the bank",
  no054: "names CAMT.052 and CAMT.053, and this is another kind of CAMT file: download CAMT.053 at the bank",
  mt942: "names MT940, and this is an interim report (MT942) without an opening and closing balance: download MT940 or CAMT.053 at the bank",
  nlmaybe: "takes MT940 only from Dutch banks, and this file does not say from which country the bank is",
  nlbank: "takes MT940 only from Dutch banks: download CAMT.053 at the bank",
  empty: "skips bookings without a name or a description. The CSV fills those in",
  oldmanager: "stopped on empty details until version 26.4.13: update it first",
  rows: "takes a limited number of rows at a time: the CSV is split",
  long: "advises one month or one quarter at a time"
};
var EXT2 = [".zip", ...EXT];
function bankFile(path2) {
  const p = realpathSync2(resolve2(String(path2 ?? "").replace(/^~(?=\/)/, homedir2())));
  if (!EXT2.includes(extname2(p).toLowerCase())) throw new Error(`Not a bank file. Allowed: ${EXT2.join(" ")}`);
  if (statSync2(p).size > 5e7) throw new Error("File is larger than 50 MB");
  return new Uint8Array(readFileSync2(p));
}
var link = (path2, b) => `https://billhaven.app${path2}` + new URLSearchParams({ name: b.name, iban: b.iban, ...b.cent && { amount: euro(b.cent) }, ...b.reference && { ref: b.reference } }).toString().replace(/\+/g, "%20");
var PAY = /* @__PURE__ */ new Set(["betaal", "valuta"]);
var WHY = { incasso: "direct debit: the supplier collects the money", credit: "credit note", nul: "nothing left to pay", valuta: "not in euro", anders: "paid in cash, by card or through another service, not by transfer" };
var PARTNERS = "the invoice says it is settled between partners (code 97): ask before you pay";
var STOP = { twice: "one field is in the code twice, with two values", debit: "a direct debit mandate, not a payment", iban: "the account number is not valid", account: "the check digits inside the Czech account number do not match", amount: "the amount is not readable", zero: "the amount is 0.00: paid already or collected another way", ccy: "the currency does not exist", shape: "it does not follow the Swiss rules", country: "a Swiss QR-bill needs an account in Switzerland or Liechtenstein", pair: "the account number and the type of reference do not match", ref: "the check digit of the reference does not match" };
var LOOK = { abroad: "Czech code with an account in another country", bank: "bank number not in our copy of the official list", bic: "the BIC in the code does not belong to this bank; the BIC given here is from the official list", ccy: "the Czech rules allow only CZK in this code: check the currency on the bill", repeat: "a standing order, not a single payment", alt: "the code names other accounts too", symbol: "a payment number in the code (VS, SS, KS or RF) is not a valid number: copy it from the bill", old: "old address format, not allowed on new bills since 22 November 2025", euro: "euro bills with a QR-IBAN are being phased out by the end of November 2027" };
var QRIBAN = "QR-IBAN: made for payments within Switzerland and Liechtenstein. From another country, ask the company first for a normal IBAN with an RF reference.";
var landQr = (p) => ({ is_payment_code: true, kind: p.kind === "ch" ? "Swiss QR-bill" : "Czech QR platba", do_not_pay: p.stop.length > 0, ...p.stop.length && { why: p.stop.map((k) => STOP[k]) }, ...p.warn.length && { look_out_for: p.warn.map((k) => LOOK[k]) }, name: p.name || null, ...p.address && { address: p.address }, iban: prettyIban(p.iban), ...p.account && { czech_account: p.account }, bank: p.bank || null, bic: p.bic || null, amount: p.cent === null ? null : euro(p.cent), currency: p.ccy, ...p.ref && { reference: p.ref }, ...p.nr && { invoice: p.nr }, ...p.vs && { variable_symbol: p.vs }, ...p.ss && { specific_symbol: p.ss }, ...p.ks && { constant_symbol: p.ks }, ...p.msg && { message: p.msg }, ...p.other.length && { other_accounts: p.other.map(prettyIban) }, ...p.due && { due: p.due }, ...!p.stop.length && !p.qrIban && { message_when_paying_from_abroad: abroadMessage(p) }, ...p.qrIban && { note: QRIBAN } });
var TOOLS = [
  {
    name: "create_payment_qr",
    title: "Create a payment QR code",
    description: "Makes a SEPA payment QR code (EPC069-12, in Germany and Austria known as GiroCode) for an invoice, bill or donation in euro. Returns the image, the text inside the code and, when there is an amount, two links that open the same details in the browser. Checks the IBAN first.",
    inputSchema: { type: "object", additionalProperties: false, required: ["name", "iban"], properties: { name: str("Who receives the money, as on the bill"), iban: str("Account number of the receiver, copied from the bill"), amount: str('Amount in euro, for example "28.50"'), open_amount: { type: "boolean", description: "Set to true instead of giving an amount when the payer decides how much, as with a donation. Never for a bill" }, reference: str("Invoice number or payment reference, up to 140 characters"), bic: str("BIC of the bank. Only needed for accounts outside the EEA, such as Switzerland and the United Kingdom") } },
    run(a) {
      if (!a.amount && a.open_amount !== true) throw new Error("Amount is missing. Copy it from the bill, or set open_amount to true for a donation where the payer decides");
      const b = createPayment({ ...a, amount: a.amount || null });
      return text({ name: b.name, iban: prettyIban(b.iban), ...b.bic && { bic: b.bic }, amount: b.cent ? euro(b.cent) : null, currency: "EUR", reference: b.reference, qr_text: b.payload, ...b.cent && { print_or_download: link("/sepa-qr-code-generator/#", b), share_as_bill_link: link("/app/#pop?", b) }, note: (b.cent ? "" : "No amount in the code: the payer types it in, and not every banking app allows that. ") + "Compare name, IBAN and amount with the bill before anyone pays. Many Dutch banking apps do not read this code; share the bill link there." }, [{ type: "image", data: qrPng(b.payload).toString("base64"), mimeType: "image/png" }]);
    }
  },
  {
    name: "check_payment",
    title: "Check an IBAN, reference or QR text",
    description: "Checks payment details before someone pays: IBAN length and check digits, RF reference check digits, or the full text of a scanned payment QR code: the European code (EPC, GiroCode), a Swiss QR-bill or a Czech QR platba. For a Swiss or Czech code it also gives the BIC, and the message to type when you pay with a bank in another country. It cannot see who owns an account.",
    inputSchema: { type: "object", additionalProperties: false, properties: { iban: str("IBAN to check"), reference: str("RF creditor reference (ISO 11649) to check"), qr_text: str("Text read from a QR code, with its line breaks. Starts with BCD (Europe), SPC (Switzerland, Liechtenstein) or SPD (Czech Republic)") } },
    run({ iban, reference, qr_text: qr }) {
      if (!iban && !reference && !qr) throw new Error("Give an iban, a reference or a qr_text");
      const out = {}, look = (i2) => ({ iban: prettyIban(i2), result: checkIban(i2), country: cleanIban(i2).slice(0, 2), ...isQrIban(i2) && { note: QRIBAN } });
      if (iban) out.iban = look(iban);
      if (reference) out.reference = { reference, valid_rf: validRf(reference) };
      const land = qr && parseLandQr(qr);
      if (land) out.qr = landQr(land);
      else if (qr) {
        const e = parseEpc(qr);
        out.qr = e ? { is_payment_code: true, name: e.name, ...look(e.iban), ...e.bic && { bic: e.bic }, amount: e.cent === null ? null : euro(e.cent), reference: e.ref } : { is_payment_code: false, note: /^https?:/i.test(qr.trim()) ? "This code opens a website. It is not a bank payment." : "Not a SEPA payment code." };
      }
      return text(out);
    }
  },
  {
    name: "create_reference",
    title: "Create a payment reference",
    description: "Makes an RF creditor reference (ISO 11649) with check digits, from an invoice number or at random. A payer who mistypes it is noticed at once, so payments can be matched safely.",
    inputSchema: { type: "object", additionalProperties: false, properties: { invoice_number: str("Letters and digits of the invoice number, up to 21. Leave out for a random reference") } },
    run({ invoice_number: n }) {
      const k = String(n ?? "").replace(/[^0-9a-z]/gi, "");
      if (k.length > 21) throw new Error("At most 21 letters and digits");
      const r = k ? makeRf(k) : randomRf();
      return text({ reference: r, printed: prettyRf(r) });
    }
  },
  {
    name: "match_payments",
    title: "See which invoices were paid",
    description: 'Compares open invoices with a bank statement on this computer (CAMT.052/053/054, MT940, CSV or Czech GPC/ABO, also zipped) and says per invoice: paid, check or not found. Returns only the matches, not the statement. "paid" needs both the reference and the exact amount.',
    inputSchema: { type: "object", additionalProperties: false, required: ["file", "invoices"], properties: { file: str("Path of the bank file on this computer"), invoices: { type: "array", minItems: 1, maxItems: 1e3, items: { type: "object", additionalProperties: false, required: ["reference", "amount"], properties: { reference: str("Invoice number or RF reference the customer had to mention"), amount: str('Amount in euro, for example "28.50"') } } } } },
    run({ file, invoices }) {
      if (!Array.isArray(invoices) || !invoices.length || invoices.length > 1e3) throw new Error("Give 1 to 1000 invoices");
      const open = invoices.map((v, id) => {
        const cent2 = parseAmount(typeof v.amount === "number" ? v.amount.toFixed(2) : v.amount);
        if (!cent2) throw new Error(`Invoice ${v.reference}: amount is not readable`);
        return { id, ref: v.reference, cent: cent2 };
      });
      const { format, count, credits } = readBankFile2(bankFile(file)), hits = new Map(match(open, credits).map((m) => [m.id, m]));
      const SAY2 = { paid: "reference and amount match", check: "reference found, amount is different", shared: "one payment names more than one invoice and the money is not exactly what they come to together: ask the customer what it is for", maybe: "no reference, but one payment has the same amount" };
      const result = open.map((o) => {
        const m = hits.get(o.id);
        return { reference: o.ref, amount: euro(o.cent), status: !m ? "not_found" : m.status === "paid" ? "paid" : "check", ...m && { received: euro(m.got), ...m.date && { date: m.date }, why: SAY2[m.shared ? "shared" : m.status] } };
      });
      return text({ file_format: format, bookings_read: count, incoming_payments: credits.length, paid: result.filter((r) => r.status === "paid").length, check: result.filter((r) => r.status === "check").length, not_found: result.filter((r) => r.status === "not_found").length, invoices: result });
    }
  },
  {
    name: "make_payment_file",
    title: "Pay many invoices with one bank file",
    description: "Reads e-invoices on this computer (XRechnung, Peppol UBL, CII, and PDFs with ZUGFeRD or Factur-X inside) and writes one SEPA credit transfer file (pain.001) that the person uploads to their bank. Direct debits, credit notes, paid invoices, other currencies and duplicates stay out and are reported. For normal PDFs or a list, give the details under payments. It does not pay anything.",
    inputSchema: { type: "object", additionalProperties: false, required: ["payer_name", "payer_iban", "save_as"], properties: {
      payer_name: str("Holder of the account that pays"),
      payer_iban: str("Account that pays, given by the person. Never take it from an invoice"),
      save_as: str("Path of the new .xml file. An existing file is never replaced"),
      invoices: { type: "array", maxItems: 500, items: { type: "string" }, description: "Paths of .xml or .pdf invoices, or of a folder that holds them" },
      payments: { type: "array", maxItems: 500, description: "Payments that are not in an e-invoice, copied exactly from the bill", items: { type: "object", additionalProperties: false, required: ["name", "iban", "amount"], properties: { name: str("Account holder who receives the money"), iban: str("Account number of the receiver"), amount: str('Amount in euro, for example "28.50"'), reference: str("Invoice number or payment reference"), bic: str("Only for accounts outside the EEA") } } },
      date: str("Day to pay, YYYY-MM-DD. Default: the next working day"),
      format: str('"09" is the current version, "03" the older one for banks that still ask for it', { enum: ["09", "03"], default: "09" })
    } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run({ payer_name: name, payer_iban: iban, save_as: save, invoices = [], payments = [], date, format = "09" }) {
      const to = path(save), today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), out = [];
      if (!/\.xml$/i.test(to)) throw new Error("save_as must end in .xml");
      if (!schoon(name)) throw new Error("payer_name is missing");
      if (checkIban(iban) !== "ok") throw new Error("payer_iban is not a valid IBAN");
      if (date && (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date)) || (/* @__PURE__ */ new Date(`${date}T00:00:00Z`)).toISOString().slice(0, 10) !== date || date < today)) throw new Error("date must be today or later, as YYYY-MM-DD");
      const rows = payments.map((p, i2) => ({ from: `payments[${i2}]`, name: p.name, iban: cleanIban(p.iban), bic: cleanIban(p.bic ?? ""), cent: parseAmount(typeof p.amount === "number" ? p.amount.toFixed(2) : p.amount) || 0, ref: p.reference ?? "" }));
      for (const f of list(invoices, out).map(readInvoice)) {
        if (f.problem) out.push({ from: f.file, why: f.problem });
        else if (f.invoice.soort !== "betaal") out.push({ from: f.file, supplier: f.invoice.seller, invoice: f.invoice.nr, why: WHY[f.invoice.soort] });
        else rows.push({ from: f.file, ...f.invoice });
      }
      const NOK = { naam: "name is missing", iban: "IBAN is not valid", eigen: "this is the account that pays: probably an invoice the person sent", bic: "BIC needed: account outside the EEA", bedrag: "amount is missing or not readable" };
      const good = [];
      keur(rows, iban).forEach((k, i2) => {
        const why = k.mis.length ? k.mis.map((m) => NOK[m]).join("; ") : k.dubbel >= 0 ? `same payment as ${rows[k.dubbel].from}` : "";
        if (why) out.push({ from: rows[i2].from, name: rows[i2].name, why });
        else good.push(rows[i2]);
      });
      if (!good.length) return { ...text({ file: null, payments: 0, left_out: out }), isError: true };
      if (good.length > 500) throw new Error("At most 500 payments in one file");
      const day2 = date ?? werkdag(today), xml = pain001({ van: { name, iban }, rijen: good, dag: day2, versie: format });
      try {
        writeFileSync(to, xml, { flag: "wx", mode: 384 });
      } catch (e) {
        throw new Error(e.code === "EEXIST" ? "save_as already exists. Choose another name" : `Cannot write save_as (${e.code})`);
      }
      return text({ file: to, format: `pain.001.001.${format}`, pay_on: day2, payments: good.length, total: euro(totaal(good)), currency: "EUR", list: good.map((r) => ({ from: r.from, name: schoon(r.name), iban: prettyIban(r.iban), amount: euro(r.cent), reference: schoon(r.ref, 140), ...r.due && { due: r.due }, ...andereNaam(r.seller ?? "", r.name) && { supplier: r.seller }, ...((c) => c.length && { check: c.join("; ") })([andereNaam(r.seller ?? "", r.name) && "the account is not in the name of this supplier", r.meer && "this invoice names more than one account", r.code === "97" && PARTNERS, (verlies(r.ref) || verlies(r.name)) && "banks do not accept some letters: name or reference is shortened"].filter(Boolean)) })), left_out: out, note: "Nothing has been paid. Show this list to the person and let them compare the account numbers with the invoices, above all for a new supplier and where the list says check. They upload the file to their online bank (batch payment or file upload) and approve it there." });
    }
  },
  {
    name: "check_bank_file",
    title: "Check a bank file before bookkeeping",
    description: "Checks bank files on this computer (CAMT.052/053/054, MT940, CSV or Czech GPC/ABO, also zipped) before they go into an accounting program. Do the balances add up, is a piece missing, is a booking or a whole statement in there twice, is the file cut off? With program it also says if Odoo, ERPNext, Manager, Moneybird, SnelStart, QuickBooks, Xero or Lexware takes the file, and with save_in it writes files that fit. Returns account numbers, counts, totals, dates, amounts and the file names you gave, but no names or descriptions from the file.",
    inputSchema: { type: "object", additionalProperties: false, required: ["files"], properties: {
      files: { type: "array", minItems: 1, maxItems: 60, items: { type: "string" }, description: "Paths of the bank files. Give files of the same account together, so that missing days between them are found" },
      program: str("Accounting program the file is for", { enum: Object.keys(PROGRAMS) }),
      save_in: str("Existing folder for the new files. Only together with program. Existing files are never replaced")
    } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run({ files, program, save_in: folder }) {
      if (!Array.isArray(files) || !files.length || files.length > 60) throw new Error("Give 1 to 60 bank files");
      if (program !== void 0 && !Object.hasOwn(PROGRAMS, program)) throw new Error(`program must be one of: ${Object.keys(PROGRAMS).join(", ")}`);
      if (folder !== void 0 && !program) throw new Error("save_in needs program");
      const input = files.flatMap((f) => {
        const l = parts(bankFile(f)), n = basename2(String(f));
        if (!l.length) throw new Error(`${n}: no bank file in this zip`);
        return l.map((b, i2) => [l.length > 1 ? `${n} #${i2 + 1}` : n, b]);
      });
      let r;
      try {
        r = checkBankFiles(input);
      } catch (e) {
        throw e.file && e.message === "columns" ? new Error(`${e.file}: ${SAY.columns}`) : e;
      }
      const all = new Map([...new Set(r.accounts.map((a) => a.account))].map((a, i2) => [a, i2 + 1])), acct = (a) => isAccount(a) ? /^[A-Z]{2}\d{2}/.test(a) ? prettyIban(a) : a : !a ? "not in the file" : `account ${all.get(a)}`, day2 = (b) => [b.date, b.value].find((d) => /^\d{4}-\d\d-\d\d$/.test(d)) || "no valid date";
      const spot = (b) => ({ ...input.length > 1 && { file: b.file }, booking: b.nr, ...b.line && { line: b.line }, date: day2(b), amount: euro(b.cent), currency: b.ccy }), some = (x2) => x2 === null ? null : euro(x2);
      const problems = r.findings.map((f) => ({
        problem: FOUND[f.code],
        level: { bad: "fix first", look: "check", info: "good to know" }[f.level],
        count: f.n,
        ...f.files && { files: f.files },
        ...f.lines && { file: f.file, lines: f.lines.slice(0, 10) },
        ...f.code === "balance" && { statements: f.statements.slice(0, 10).map((s) => ({ account: acct(s.account), from: s.from, to: s.to, opening: some(s.open), closing: some(s.close), difference: euro(s.diff) })) },
        ...f.code === "twice" && { statements: f.statements.slice(0, 10).map((s) => ({ account: acct(s.account), from: s.from, to: s.to, times: s.again })) },
        ...f.gaps?.length && { [f.code === "gap" ? "gaps" : "days_in_both"]: f.gaps.slice(0, 10).map((g) => f.code === "overlap" ? { account: acct(g.account), from: g.to, to: g.from } : { account: acct(g.account), from: g.from, to: g.to, amount: euro(g.cent) }) },
        ...f.rows.length && f.code !== "gap" && { examples: f.rows.slice(0, 5).map(spot) }
      }));
      const out = {
        file_format: r.versions.join(", ") || r.formats.join(", "),
        bookings: r.count,
        from: r.from,
        to: r.to,
        verdict: r.findings.some((f) => f.level === "bad") ? "fix first" : !r.count ? "no bookings in this file" : r.accounts.every((a) => a.balance === "ok") ? "balances add up" : r.findings.some((f) => f.code === "column") ? "the balance column does not follow the bookings, so a missing booking cannot be seen" : r.accounts.some((a) => a.balance === "ok") ? "balances add up where the file has them; some accounts have none" : "no balances in this file, so a missing booking cannot be seen",
        ...r.accounts.length > 100 && { number_of_accounts: r.accounts.length },
        accounts: r.accounts.slice(0, 100).map((a) => ({ account: acct(a.account), currency: a.ccy, bookings: a.count, in: euro(a.in), out: euro(a.out), opening: some(a.open), closing: some(a.close), balance: { ok: "adds up", off: "does not add up", none: "not in the file" }[a.balance] })),
        problems
      };
      if (!program) return text(out);
      const p = PROGRAMS[program], fit = checkFor(r, program);
      out.program = { name: p.name, takes_this_file: fit.ok === null ? "cannot tell" : fit.ok, ...fit.reasons.length ? { why: fit.reasons.map((c) => `${p.name} ${WHYNOT[c]}`) } : !fit.ok && { why: ["first solve the problems in the file"] }, can_write: fit.make === "csv" ? "CSV in its own columns" : fit.make === "split" ? "one file per account" : fit.ok ? "nothing needed: use the file from the bank" : "nothing yet: see why", rules_read_on: "2026-12-29", source: p.src };
      if (folder === void 0) return text(out);
      if (!fit.make) throw new Error(`There is nothing to write for ${p.name}: ${fit.ok ? "it takes this file as it is" : ["cut", "twice", "overlap"].some((c) => r.findings.some((f) => f.code === c)) ? "first solve the points marked fix first, otherwise bookings go in twice or are missing" : fit.reasons.map((c) => WHYNOT[c]).join("; ") || "first solve the problems in the file"}`);
      const dir = resolve2(String(folder).replace(/^~(?=\/)/, homedir2()));
      if (!existsSync(dir) || !statSync2(dir).isDirectory()) throw new Error("save_in is not an existing folder");
      const make = fit.make === "csv" ? makeCsv(r, program) : unique(input.flatMap(([, b]) => splitByAccount(b))), there = make.find((x2) => existsSync(join2(dir, x2.name)));
      if (!make.length) throw new Error("There is no booking to write");
      if (there) throw new Error(`${there.name} already exists in that folder. Choose another folder`);
      if (make.some((x2) => basename2(x2.name) !== x2.name)) throw new Error("A file name from this bank file is not safe to write");
      const saved = [];
      for (const x2 of make) try {
        writeFileSync(join2(dir, x2.name), x2.text, { flag: "wx", mode: 384 });
        saved.push(x2.name);
      } catch (e) {
        throw new Error(`Cannot write ${x2.name} (${e.code})${saved.length ? `. Already written: ${saved.join(", ")}` : ""}`);
      }
      const out0 = r.findings.reduce((n, f) => n + (f.code === "unread" ? f.n : 0), 0) + r.rows.filter((x2) => !x2.isFee).length - make.reduce((n, x2) => n + (x2.rows || 0), 0) + r.rows.filter((x2) => x2.isFee && x2.cent).length;
      return text({ ...out, written: make.map((x2) => ({ file: join2(dir, x2.name), ...x2.rows && { rows: x2.rows }, ...fit.make === "split" && { fits: !fit.not.includes(x2.account === "bank" ? "" : x2.account) } })), ...fit.make === "csv" && { left_out: out0, ...out0 > 0 && { left_out_why: "no date, not booked yet, an amount of 0.00 or an amount that cannot be read" }, ...["xero", "quickbooks"].includes(program) && { dates: "day/month/year: choose that in the program when it asks" } } });
    }
  },
  {
    name: "read_invoice",
    title: "Read an e-invoice",
    description: "Reads e-invoices on this computer (XRechnung, ZUGFeRD from version 2, Factur-X, Peppol BIS; XML or a PDF with the XML inside) and says for each one whether the person has to pay it, how much, to which account and by when. It reads the data in the file, not the page of a PDF: compare the account with an earlier invoice from the same company. It is not an official validation.",
    inputSchema: { type: "object", additionalProperties: false, required: ["files"], properties: { files: { type: "array", minItems: 1, maxItems: 500, items: { type: "string" }, description: "Paths of invoice files (.xml, .pdf) or folders with them" } } },
    run({ files }) {
      if (!Array.isArray(files) || !files.length) throw new Error("Give at least one file");
      const skipped = [];
      const found = list(files, skipped);
      if (found.length > 500) throw new Error(`${found.length} files. At most 500 at a time`);
      const all = found.map(readInvoice).map(({ file, problem, invoice: f }) => problem ? { file, problem } : { file, pay: PAY.has(f.soort), ...!PAY.has(f.soort) && { why_not: WHY[f.soort] }, supplier: f.seller, ...f.name !== f.seller && { account_holder: f.name }, invoice: f.nr, date: f.date, amount: f.cent === null ? null : euro(f.cent), currency: f.ccy, iban: f.iban ? /^[A-Z]{2}\d{2}/.test(f.iban) ? prettyIban(f.iban) : f.iban : null, ...f.iban && { iban_check: checkIban(f.iban) }, ...f.bic && { bic: f.bic }, reference: f.ref, due: f.due, ...(f.meer || f.soort === "valuta" || f.code === "97") && { look_out_for: [f.code === "97" && PARTNERS, f.soort === "valuta" && "not in euro: pay it at the bank as a foreign payment, not with a SEPA payment", f.meer && "the invoice names more than one account"].filter(Boolean) } });
      return text({ invoices: all, ...skipped.length && { skipped } });
    }
  },
  {
    name: "read_bank_statement",
    title: "Read a bank statement",
    description: "Reads a bank file on this computer (CAMT.052/053/054, MT940, CSV or Czech GPC/ABO, also zipped) and returns totals and bookings with date, amount, name, IBAN, description and reference. This puts names and account numbers in the conversation; use match_payments when you only need to know who paid.",
    inputSchema: { type: "object", additionalProperties: false, required: ["file"], properties: { file: str("Path of the bank file on this computer"), direction: str("Which bookings to return", { enum: ["all", "in", "out"], default: "all" }), offset: { type: "integer", minimum: 0, default: 0, description: "Skip this many bookings" }, limit: { type: "integer", minimum: 0, maximum: 500, default: 50, description: "How many bookings to return; 0 for totals only" } } },
    run({ file, direction = "all", offset = 0, limit = 50 }) {
      const bytes = bankFile(file), from = Math.max(0, Math.trunc(offset) || 0), many = Math.min(500, Math.max(0, Math.trunc(limit) || 0));
      let s;
      const loose = parts(bytes);
      if (!loose.length) throw new Error("No bank file in this zip");
      const each = loose.map((b) => {
        try {
          return statementRows2(b);
        } catch {
          const rows2 = csvTable(decode(b)).rows.filter((r) => r.cent).map((r) => ({ ...r, text: r.text || r.all }));
          return { format: "csv", accounts: rows2.map((r) => r.account).filter(Boolean), rows: rows2 };
        }
      });
      s = { format: [...new Set(each.map((e) => e.format))].join(" + "), accounts: [...new Set(each.flatMap((e) => e.accounts))], rows: each.flatMap((e) => e.rows) };
      const booked = s.rows.filter((r) => r.status !== "pending"), sum = {};
      for (const r of booked) {
        const t = sum[r.ccy] ??= { in: 0, out: 0 };
        t[r.cent > 0 ? "in" : "out"] += r.cent;
      }
      const rows = s.rows.filter((r) => direction === "all" || direction === "in" === r.cent > 0);
      return text({
        file_format: s.format,
        accounts: s.accounts,
        bookings: s.rows.length,
        totals: Object.fromEntries(Object.entries(sum).map(([c, t]) => [c, { in: euro(t.in), out: euro(t.out) }])),
        selected: rows.length,
        offset: from,
        rows: rows.slice(from, from + many).map(({ cent: cent2, ccy, isFee, ...r }) => ({ amount: euro(cent2), currency: ccy, ...isFee && { bank_fee: true }, ...Object.fromEntries(Object.entries(r).filter(([k, v]) => v && !["account", "all", "nr", "line", "empty", "fee"].includes(k)).map(([k, v]) => [k, k === "balance" ? euro(v) : v])) }))
      });
    }
  }
];
var LIST = TOOLS.map(({ run, ...t }) => ({ annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }, ...t }));
var SAY = { rows: "More than 1,000,000 rows. Split the file first.", columns: "No column with amounts recognised. Ask for the CAMT.053 or MT940 file from the same bank.", format: "This is not a CAMT, MT940 or GPC file.", too_long: "Name and reference together are too long for a QR code." };
function handle(m) {
  if (m?.id === void 0 || m.id === null) return null;
  const ok = (result) => ({ jsonrpc: "2.0", id: m.id, result }), fail = (code, message, data) => ({ jsonrpc: "2.0", id: m.id, error: { code, message, ...data && { data } } });
  if (m.jsonrpc !== "2.0" || typeof m.method !== "string") return fail(-32600, "Invalid Request");
  const asked = m.params?._meta?.[KEY + "protocolVersion"], modern = asked === MODERN;
  if (asked && !VERSIONS.includes(asked)) return fail(-32022, "Unsupported protocol version", { supported: VERSIONS, requested: String(asked) });
  const done = (r) => ok(modern ? { resultType: "complete", ...r, _meta: { [KEY + "serverInfo"]: INFO } } : r), cache = modern ? { ttlMs: 36e5, cacheScope: "public" } : {};
  switch (m.method) {
    case "initialize":
      return ok({ protocolVersion: LEGACY.includes(m.params?.protocolVersion) ? m.params.protocolVersion : LEGACY[0], capabilities: CAPS, serverInfo: INFO, instructions: INSTRUCTIONS });
    case "server/discover":
      return ok({ resultType: "complete", supportedVersions: VERSIONS, capabilities: CAPS, instructions: INSTRUCTIONS, ttlMs: 36e5, cacheScope: "public", _meta: { [KEY + "serverInfo"]: INFO } });
    case "ping":
      return ok({});
    case "tools/list":
      return done({ tools: LIST, ...cache });
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === m.params?.name);
      if (!tool) return fail(-32602, `Unknown tool: ${m.params?.name}`);
      try {
        return done(tool.run(m.params.arguments ?? {}));
      } catch (e) {
        return done({ content: [{ type: "text", text: SAY[e.message] || (e.code === "ENOENT" ? "File not found" : e.message) }], isError: true });
      }
    }
    default:
      return fail(-32601, `Method not found: ${m.method}`);
  }
}
if (process.argv[1] && realpathSync2(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.stdin.isTTY) {
    console.log(`billhaven ${version}: MCP server on stdio. Add it to your AI app with the command "npx -y billhaven". See https://billhaven.app/for-ai-agents/`);
    process.exit(0);
  }
  createInterface({ input: process.stdin }).on("line", (line) => {
    if (!line.trim()) return;
    let a;
    try {
      const m = JSON.parse(line);
      a = Array.isArray(m) ? m.map(handle).filter(Boolean) : handle(m);
    } catch {
      a = { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } };
    }
    if (a && (!Array.isArray(a) || a.length)) process.stdout.write(JSON.stringify(a) + "\n");
  });
}
export {
  handle
};
