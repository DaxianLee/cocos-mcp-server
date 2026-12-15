/**
 * PNG Encoder — dependency-free RGBA8 → PNG.
 *
 * The scene process returns a raw RGBA buffer (no PNG encoder lives there), so we
 * encode here in the plugin (Node) process using only Node's built-in `zlib`.
 * No pngjs/upng dependency is required.
 *
 * Used by capture-handler's content-only mode to turn the offscreen RenderTexture
 * pixels into a PNG base64 string.
 */

import * as zlib from 'zlib';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** CRC-32 table (lazily built once). */
let _crcTable: number[] | null = null;
function crcTable(): number[] {
    if (_crcTable) return _crcTable;
    const table: number[] = new Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[n] = c >>> 0;
    }
    _crcTable = table;
    return table;
}

function crc32(buf: Buffer): number {
    const table = crcTable();
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

/** Assemble one PNG chunk: length + type + data + CRC(type+data). */
function chunk(type: string, data: Buffer): Buffer {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

export interface EncodePngOptions {
    /** Source RGBA8 buffer, width*height*4 bytes. */
    rgba: Buffer | Uint8Array;
    width: number;
    height: number;
    /**
     * If true, the source rows run bottom-to-top (OpenGL/RenderTexture origin at
     * lower-left). PNG stores rows top-to-bottom, so rows are flipped during
     * encoding. Default false.
     */
    flipY?: boolean;
}

/**
 * Encode an RGBA8 buffer into a PNG Buffer (8-bit, color type 6 = RGBA).
 * Uses filter type 0 (None) per scanline and zlib deflate.
 */
export function encodePng(opts: EncodePngOptions): Buffer {
    const { width, height, flipY } = opts;
    const src = Buffer.isBuffer(opts.rgba) ? opts.rgba : Buffer.from(opts.rgba.buffer, opts.rgba.byteOffset, opts.rgba.byteLength);
    const rowBytes = width * 4;

    // Build raw image data: each scanline prefixed with a filter-type byte (0).
    const raw = Buffer.alloc((rowBytes + 1) * height);
    for (let y = 0; y < height; y++) {
        const srcRow = flipY ? (height - 1 - y) : y;
        const srcStart = srcRow * rowBytes;
        const dstStart = y * (rowBytes + 1);
        raw[dstStart] = 0; // filter: None
        src.copy(raw, dstStart + 1, srcStart, srcStart + rowBytes);
    }

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr.writeUInt8(8, 8);  // bit depth
    ihdr.writeUInt8(6, 9);  // color type: RGBA
    ihdr.writeUInt8(0, 10); // compression
    ihdr.writeUInt8(0, 11); // filter
    ihdr.writeUInt8(0, 12); // interlace

    const idatData = zlib.deflateSync(raw);

    return Buffer.concat([
        PNG_SIGNATURE,
        chunk('IHDR', ihdr),
        chunk('IDAT', idatData),
        chunk('IEND', Buffer.alloc(0)),
    ]);
}
