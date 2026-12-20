import { Buffer } from "node:buffer";
import { pathToFileURL } from "node:url";
import { argv } from "node:process";
import { readFileSync, writeFileSync } from "node:fs";
import { crc32 } from "node:zlib";
import { packs } from "../src/beat-pack.ts";
import { join } from "node:path";

// MP3 is already compressed. Store files unchanged in the public ZIP.
export function buildBeatZip(directory, pack) {
  const entries = pack.tracks.map((t) => t.slug + ".mp3");
  if (
    !entries.length ||
    entries.length > 65535 ||
    new Set(entries).size !== entries.length ||
    entries.some((e) => !/^[a-z0-9-]+\.mp3$/.test(e)) ||
    !/^\/beats\/[a-z0-9-]+\.zip$/.test(pack.zip) ||
    !pack.name.trim() ||
    /[\\/]/.test(pack.name)
  )
    throw new Error("Invalid beat pack " + pack.slug);
  const local = [];
  const central = [];
  let offset = 0;
  let centralBytes = 0;
  for (const file of entries) {
    const data = readFileSync(join(directory, file));
    const name = Buffer.from(pack.name + "/" + file);
    const crc = crc32(data);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x800, 6);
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
    listing.writeUInt16LE(0x800, 8);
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
    join(directory, pack.zip.slice(7)),
    Buffer.concat([...local, ...central, end]),
  );
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  for (const prop of ["slug", "zip"])
    if (new Set(packs.map((p) => p[prop])).size !== packs.length)
      throw new Error("Duplicate " + prop);
  for (const pack of packs) buildBeatZip("dist/beats", pack);
}
