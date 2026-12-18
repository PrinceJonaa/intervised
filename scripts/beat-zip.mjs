import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { crc32 } from "node:zlib";
import { join } from "node:path";

// MP3 is already compressed. Store files unchanged in the public ZIP.
export function buildBeatZip(directory) {
  const entries = readdirSync(directory)
    .filter((file) => /^[a-z-]+\.mp3$/.test(file))
    .sort();
  if (entries.length !== 5)
    throw new Error("The Step Dad pack needs five MP3 masters.");
  const local = [];
  const central = [];
  let offset = 0;
  let centralBytes = 0;
  for (const file of entries) {
    const data = readFileSync(join(directory, file));
    const name = Buffer.from("Step Dad/" + file);
    const crc = crc32(data);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(33, 12);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(name.length, 26);
    local.push(header, name, data);
    const listing = Buffer.alloc(46);
    listing.writeUInt32LE(0x02014b50, 0);
    listing.writeUInt16LE(20, 4);
    listing.writeUInt16LE(20, 6);
    listing.writeUInt16LE(33, 14);
    listing.writeUInt32LE(crc, 16);
    listing.writeUInt32LE(data.length, 20);
    listing.writeUInt32LE(data.length, 24);
    listing.writeUInt16LE(name.length, 28);
    listing.writeUInt32LE(offset, 42);
    central.push(listing, name);
    centralBytes += listing.length + name.length;
    offset += header.length + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBytes, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(
    join(directory, "step-dad-mp3-pack.zip"),
    Buffer.concat([...local, ...central, end]),
  );
}

buildBeatZip("dist/beats");
